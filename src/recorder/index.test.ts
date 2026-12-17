// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

const { record, stop } = vi.hoisted(() => ({ record: vi.fn(), stop: vi.fn() }));
vi.mock('rrweb', () => ({ record, addCustomEvent: vi.fn() }));

const listeners: Array<[EventTarget, string, EventListenerOrEventListenerObject, any]> = [];
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(1000000);
  for (const target of [window, document]) {
    const add = target.addEventListener.bind(target);
    vi.spyOn(target, 'addEventListener').mockImplementation((type, listener, options) => {
      listeners.push([target, type, listener, options]);
      add(type, listener, options);
    });
  }
  Object.defineProperty(document, 'readyState', { configurable: true, value: 'complete' });
  (window as any).umamiConfig = { websiteId: 'site', hostUrl: 'https://example.test' };
  (window as any).umami = { getSession: () => ({ cache: 'cache' }) };
  record.mockImplementation(({ emit }) => {
    emit({ type: 2, timestamp: Date.now(), data: {} });
    return stop;
  });
});

afterEach(() => {
  for (const [target, type, listener, options] of listeners.splice(0)) {
    target.removeEventListener(type, listener, options);
  }
  delete (window as any).umamiConfig;
  delete (window as any).umami;
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.resetModules();
  vi.clearAllMocks();
});

async function setup(config: Record<string, unknown>) {
  const fetchMock = vi.fn().mockImplementation((_url, options) =>
    options?.method === 'POST'
      ? Promise.resolve({ ok: true })
      : Promise.resolve({
          ok: true,
          json: async () => ({ enabled: true, replayEnabled: true, sampleRate: 1, ...config }),
        }),
  );
  vi.stubGlobal('fetch', fetchMock);
  await import('./index.js');
  await vi.advanceTimersByTimeAsync(0);
  expect(record).toHaveBeenCalledTimes(1);
  const batches = () =>
    fetchMock.mock.calls
      .filter(([, options]) => options?.method === 'POST')
      .map(([, options]) => JSON.parse(options.body).payload);
  return { fetchMock, batches };
}

function activity(type = 'keydown') {
  const listener = listeners.find(([target, event]) => target === document && event === type)?.[2];
  if (typeof listener !== 'function') throw new Error('Activity listener not found');
  listener({ type, isTrusted: true, movementX: 1, movementY: 0 } as unknown as Event);
}

test('rotates immediately through 40 minutes of activity with ordered legacy events', async () => {
  const { batches } = await setup({ autoActivity: true, maxDuration: 300000 });
  record.mock.calls[0][0].emit({ type: 3, timestamp: Date.now(), data: 'before' });
  for (let minute = 0; minute < 40; minute++) {
    await vi.advanceTimersByTimeAsync(60000);
    activity();
  }
  expect(record).toHaveBeenCalledTimes(9);
  expect(stop).toHaveBeenCalledTimes(8);
  record.mock.calls[8][0].emit({ type: 3, timestamp: Date.now(), data: 'after' });
  await vi.advanceTimersByTimeAsync(2000);
  const payloads = batches();
  const events = payloads.flatMap(p => p.events);
  expect(events.filter(e => e.type === 2)).toHaveLength(9);
  expect(events.at(-1).data).toBe('after');
  expect(payloads.every(p => Object.keys(p).sort().join(',') === 'events,timestamp,website')).toBe(
    true,
  );
  expect(payloads.map(p => p.timestamp)).toEqual(
    [...payloads.map(p => p.timestamp)].sort((a, b) => a - b),
  );
});

test('activity at 3:59 extends the deadline; at 4:00 it resumes with a snapshot', async () => {
  const { batches } = await setup({ autoActivity: true, maxDuration: 1200000 });
  await vi.advanceTimersByTimeAsync(239000);
  activity();
  await vi.advanceTimersByTimeAsync(239999);
  expect(stop).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);
  expect(stop).toHaveBeenCalledTimes(1);
  activity();
  expect(record).toHaveBeenCalledTimes(2);
  record.mock.calls[1][0].emit({ type: 3, timestamp: Date.now(), data: 'resumed' });
  await vi.advanceTimersByTimeAsync(2000);
  expect(
    batches()
      .flatMap(p => p.events)
      .map(e => e.data),
  ).toEqual([{}, {}, 'resumed']);
});

test('pagehide flushes and bfcache restores recording with a new snapshot', async () => {
  const { batches, fetchMock } = await setup({ autoActivity: true, maxDuration: 300000 });
  record.mock.calls[0][0].emit({ type: 3, timestamp: Date.now(), data: 'pending' });
  window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true }));
  expect(stop).toHaveBeenCalledTimes(1);
  expect(fetchMock.mock.calls.at(-1)[1].keepalive).toBe(true);
  await vi.advanceTimersByTimeAsync(300000);
  expect(record).toHaveBeenCalledTimes(1);
  window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
  expect(record).toHaveBeenCalledTimes(2);
  expect(
    batches()
      .flatMap(p => p.events)
      .map(e => e.type),
  ).toEqual([2, 3, 2]);
});

test('bfcache while idle stays paused until activity resumes capture', async () => {
  const { batches } = await setup({ autoActivity: true, maxDuration: 1200000 });
  await vi.advanceTimersByTimeAsync(240000);
  expect(stop).toHaveBeenCalledTimes(1);
  window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true }));
  await vi.advanceTimersByTimeAsync(300000);
  window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
  expect(record).toHaveBeenCalledTimes(1);
  activity();
  expect(record).toHaveBeenCalledTimes(2);
  record.mock.calls[1][0].emit({ type: 3, timestamp: Date.now(), data: 'restored' });
  await vi.advanceTimersByTimeAsync(2000);
  expect(
    batches()
      .flatMap(p => p.events)
      .at(-1).data,
  ).toBe('restored');
});

test('large events retain legacy fragment ordering across a restart', async () => {
  const { batches } = await setup({ autoActivity: true, maxDuration: 10000 });
  const event = { type: 3, timestamp: Date.now(), data: 'x'.repeat(600000) };
  record.mock.calls[0][0].emit(event);
  await vi.advanceTimersByTimeAsync(10000);
  const payloads = batches();
  const fragments = payloads
    .flatMap(p => p.events)
    .filter(e => e.type === 'umami:rrweb-event-fragment');
  expect(fragments.length).toBeGreaterThan(1);
  expect(JSON.parse(fragments.map(f => f.data.value).join(''))).toEqual(event);
  expect(payloads.at(-1).events[0].type).toBe(2);
  expect(payloads.every(p => Object.keys(p).sort().join(',') === 'events,timestamp,website')).toBe(
    true,
  );
});

test('legacy mode retains event-driven maximum duration and never resumes', async () => {
  const { batches } = await setup({ maxDuration: 10000 });
  await vi.advanceTimersByTimeAsync(11000);
  expect(stop).not.toHaveBeenCalled();
  record.mock.calls[0][0].emit({ type: 3, timestamp: Date.now(), data: 'late' });
  expect(stop).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(300000);
  expect(record).toHaveBeenCalledTimes(1);
  expect(
    batches()
      .flatMap(p => p.events)
      .map(e => e.type),
  ).toEqual([2]);
});
