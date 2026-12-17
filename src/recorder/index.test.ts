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
  delete (window as any).umamiRecorder;
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.resetModules();
  vi.clearAllMocks();
});

async function setup(config: Record<string, unknown>) {
  const fetchMock = vi.fn().mockImplementation((_url, options) =>
    options?.method === 'POST'
      ? Promise.resolve({ ok: true, status: 200, json: async () => ({ ok: true }) })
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

test('manual capture waits for start and stop prevents activity and bfcache restart', async () => {
  (window as any).umamiConfig.recordingMode = 'manual';
  const fetchMock = vi.fn().mockImplementation((_url, options) =>
    Promise.resolve(
      options?.method === 'POST'
        ? { ok: true, status: 200, json: async () => ({ ok: true }) }
        : {
            ok: true,
            json: async () => ({
              enabled: true,
              replayEnabled: true,
              heatmapEnabled: true,
              sampleRate: 1,
              heatmapSampleRate: 1,
              autoActivity: true,
            }),
          },
    ),
  );
  vi.stubGlobal('fetch', fetchMock);
  await import('./index.js');
  await vi.advanceTimersByTimeAsync(10000);
  expect(record).not.toHaveBeenCalled();
  expect(fetchMock.mock.calls.filter(([, options]) => options?.method === 'POST')).toHaveLength(0);
  const recorder = (window as any).umamiRecorder;
  recorder.start();
  recorder.start();
  expect(record).toHaveBeenCalledTimes(1);
  recorder.stop();
  recorder.stop();
  expect(stop).toHaveBeenCalledTimes(1);
  const posts = fetchMock.mock.calls.filter(([, options]) => options?.method === 'POST').length;
  window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
  window.dispatchEvent(new Event('scroll'));
  await vi.advanceTimersByTimeAsync(300000);
  expect(record).toHaveBeenCalledTimes(1);
  expect(fetchMock.mock.calls.filter(([, options]) => options?.method === 'POST')).toHaveLength(
    posts,
  );
  recorder.start();
  expect(record).toHaveBeenCalledTimes(2);
  recorder.stop();
});

test('early stop cancels a pending start while configuration loads', async () => {
  (window as any).umamiConfig.recordingMode = 'manual';
  let resolveConfig!: (value: unknown) => void;
  vi.stubGlobal(
    'fetch',
    vi.fn(
      () =>
        new Promise(resolve => {
          resolveConfig = resolve;
        }),
    ),
  );
  await import('./index.js');
  const recorder = (window as any).umamiRecorder;
  recorder.start();
  recorder.stop();
  resolveConfig({
    ok: true,
    json: async () => ({ enabled: true, replayEnabled: true, sampleRate: 1 }),
  });
  await vi.advanceTimersByTimeAsync(0);
  expect(record).not.toHaveBeenCalled();
  recorder.start();
  expect(record).toHaveBeenCalledTimes(1);
  recorder.stop();
});

test('stop cancels a start waiting for the tracker session', async () => {
  (window as any).umamiConfig.recordingMode = 'manual';
  let cache = '';
  (window as any).umami.getSession = () => ({ cache });
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ enabled: true, replayEnabled: true, sampleRate: 1 }),
    }),
  );
  await import('./index.js');
  const recorder = (window as any).umamiRecorder;
  recorder.start();
  await vi.advanceTimersByTimeAsync(200);
  recorder.stop();
  cache = 'cache';
  await vi.advanceTimersByTimeAsync(200);
  expect(record).not.toHaveBeenCalled();
  recorder.start();
  expect(record).toHaveBeenCalledTimes(1);
  recorder.stop();
});

test('manual mode uses activity rotation and idle pause even when autoActivity is false', async () => {
  (window as any).umamiConfig.recordingMode = 'manual';
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        enabled: true,
        replayEnabled: true,
        sampleRate: 1,
        autoActivity: false,
        maxDuration: 300000,
      }),
    }),
  );
  await import('./index.js');
  await vi.advanceTimersByTimeAsync(0);
  const recorder = (window as any).umamiRecorder;
  recorder.start();
  await vi.advanceTimersByTimeAsync(180000);
  activity();
  await vi.advanceTimersByTimeAsync(120000);
  expect(stop).toHaveBeenCalledTimes(1);
  expect(record).toHaveBeenCalledTimes(2);
  await vi.advanceTimersByTimeAsync(120000);
  expect(stop).toHaveBeenCalledTimes(2);
  activity();
  expect(record).toHaveBeenCalledTimes(3);
  recorder.stop();
});

test('manual mode caps a 30 minute duration at 20 minutes without changing automatic legacy mode', async () => {
  (window as any).umamiConfig.recordingMode = 'manual';
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        enabled: true,
        replayEnabled: true,
        sampleRate: 1,
        autoActivity: false,
        maxDuration: 1800000,
      }),
    }),
  );
  await import('./index.js');
  await vi.advanceTimersByTimeAsync(0);
  const recorder = (window as any).umamiRecorder;
  recorder.start();
  for (let i = 0; i < 19; i++) {
    await vi.advanceTimersByTimeAsync(60000);
    activity();
  }
  await vi.advanceTimersByTimeAsync(59999);
  expect(record).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(1);
  expect(stop).toHaveBeenCalledTimes(1);
  expect(record).toHaveBeenCalledTimes(2);
  recorder.stop();
});

test('automatic legacy mode honors a 30 minute configured duration', async () => {
  await setup({ autoActivity: false, maxDuration: 1800000 });
  await vi.advanceTimersByTimeAsync(1200001);
  record.mock.calls[0][0].emit({ type: 3, timestamp: Date.now(), data: 'after 20 minutes' });
  expect(stop).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(600000);
  record.mock.calls[0][0].emit({ type: 3, timestamp: Date.now(), data: 'after 30 minutes' });
  expect(stop).toHaveBeenCalledTimes(1);
});

test('manual start retries session after an earlier bounded wait expires', async () => {
  (window as any).umamiConfig.recordingMode = 'manual';
  let cache = '';
  (window as any).umami.getSession = () => ({ cache });
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ enabled: true, replayEnabled: true, sampleRate: 1 }),
    }),
  );
  await import('./index.js');
  await vi.advanceTimersByTimeAsync(10000);
  expect(vi.getTimerCount()).toBe(0);
  const recorder = (window as any).umamiRecorder;
  recorder.start();
  await vi.advanceTimersByTimeAsync(6000);
  expect(record).not.toHaveBeenCalled();
  expect(vi.getTimerCount()).toBe(0);
  cache = 'cache';
  recorder.start();
  expect(record).toHaveBeenCalledTimes(1);
  recorder.stop();
});
