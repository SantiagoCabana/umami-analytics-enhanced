// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

const { record, stop } = vi.hoisted(() => ({
  record: Object.assign(vi.fn(), { takeFullSnapshot: vi.fn() }),
  stop: vi.fn(),
}));
vi.mock('rrweb', () => ({ record, addCustomEvent: vi.fn() }));

let added: Array<[EventTarget, string, EventListenerOrEventListenerObject, any]> = [];
let parentDescriptor: PropertyDescriptor | undefined;
let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.useFakeTimers();
  parentDescriptor = Object.getOwnPropertyDescriptor(window, 'parent');
  added = [];
  for (const target of [window, document]) {
    const add = target.addEventListener.bind(target);
    vi.spyOn(target, 'addEventListener').mockImplementation((type, listener, options) => {
      added.push([target, type, listener, options]);
      add(type, listener, options);
    });
  }
  Object.defineProperty(document, 'readyState', { configurable: true, value: 'complete' });
  (window as any).umamiConfig = {
    websiteId: 'site',
    hostUrl: 'https://analytics.test',
    frameOrigins: 'https://*.example.test',
  };
  (window as any).umami = { getSession: () => ({ cache: 'secret' }) };
  fetchMock = vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({ enabled: true, replayEnabled: true, sampleRate: 1 }),
  });
  vi.stubGlobal('fetch', fetchMock);
  record.mockImplementation(() => stop);
});

afterEach(() => {
  for (const [target, type, listener, options] of added)
    target.removeEventListener(type, listener, options);
  if (parentDescriptor) Object.defineProperty(window, 'parent', parentDescriptor);
  delete (window as any).umamiConfig;
  delete (window as any).umami;
  delete (window as any).umamiRecorder;
  document.body.innerHTML = '';
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.resetModules();
  vi.clearAllMocks();
});

test('parent authorizes a real iframe and coordinates capture without disclosing the cache', async () => {
  const iframe = document.createElement('iframe');
  document.body.append(iframe);
  const peer = iframe.contentWindow;
  if (!peer) throw new Error('iframe window unavailable');
  const send = vi.spyOn(peer, 'postMessage').mockImplementation(() => {});
  await import('./index.js');
  await vi.advanceTimersByTimeAsync(0);
  expect(record.mock.calls[0][0].recordCrossOriginIframes).toBe(true);
  const message = (origin: string, source: Window = peer) =>
    window.dispatchEvent(
      new MessageEvent('message', {
        source,
        origin,
        data: { type: 'umami:recorder-frame', action: 'ready' },
      }),
    );
  message('https://evil.test');
  message('https://app.example.test', window);
  expect(send).not.toHaveBeenCalled();
  message('https://app.example.test');
  expect(send).toHaveBeenLastCalledWith(
    { type: 'umami:recorder-frame', action: 'start' },
    'https://app.example.test',
  );
  const observe = vi.fn();
  window.addEventListener('message', observe);
  window.dispatchEvent(
    new MessageEvent('message', {
      source: peer,
      origin: 'https://evil.test',
      data: { type: 'rrweb' },
    }),
  );
  expect(observe).not.toHaveBeenCalled();
  window.dispatchEvent(
    new MessageEvent('message', {
      source: peer,
      origin: 'https://app.example.test',
      data: { type: 'rrweb' },
    }),
  );
  expect(observe).toHaveBeenCalledOnce();
  record.mock.calls[0][0].emit({ type: 2, timestamp: 1, data: {} });
  expect(send).toHaveBeenLastCalledWith(
    { type: 'umami:recorder-frame', action: 'snapshot' },
    'https://app.example.test',
  );
  (window as any).umamiRecorder.stop();
  expect(send).toHaveBeenLastCalledWith(
    { type: 'umami:recorder-frame', action: 'stop' },
    'https://app.example.test',
  );
  expect(JSON.stringify(send.mock.calls)).not.toContain('secret');
});

test('without frame origins the legacy recorder does not enable cross-origin capture', async () => {
  delete (window as any).umamiConfig.frameOrigins;
  await import('./index.js');
  await vi.advanceTimersByTimeAsync(0);
  expect(record.mock.calls[0][0].recordCrossOriginIframes).toBe(false);
});

test('dynamic authorization is limited to the registered iframe and is revoked on cleanup', async () => {
  delete (window as any).umamiConfig.frameOrigins;
  (window as any).umamiConfig.frameDynamic = true;
  const frame = document.createElement('iframe');
  const other = document.createElement('iframe');
  document.body.append(frame, other);
  const peer = frame.contentWindow!;
  const send = vi.spyOn(peer, 'postMessage').mockImplementation(() => {});
  await import('./index.js');
  await vi.advanceTimersByTimeAsync(0);
  const message = (source: Window, origin: string) =>
    window.dispatchEvent(
      new MessageEvent('message', {
        source,
        origin,
        data: { type: 'umami:recorder-frame', action: 'ready' },
      }),
    );
  message(peer, 'https://app.example.test');
  expect(send).not.toHaveBeenCalled();
  const release = (window as any).umamiRecorder.authorizeFrame(frame, 'https://app.example.test');
  message(other.contentWindow!, 'https://app.example.test');
  message(peer, 'https://evil.test');
  expect(send).not.toHaveBeenCalled();
  message(peer, 'https://app.example.test');
  expect(send).toHaveBeenCalledWith(
    { type: 'umami:recorder-frame', action: 'start' },
    'https://app.example.test',
  );
  release();
  expect(send).toHaveBeenLastCalledWith(
    { type: 'umami:recorder-frame', action: 'stop' },
    'https://app.example.test',
  );
  send.mockClear();
  message(peer, 'https://app.example.test');
  expect(send).not.toHaveBeenCalled();
});

test('child waits for consent and an authorized parent, never posts replay independently', async () => {
  const parent = { postMessage: vi.fn() };
  Object.defineProperty(window, 'parent', { configurable: true, value: parent });
  Object.assign((window as any).umamiConfig, { frameMode: 'child', recordingMode: 'manual' });
  await import('./index.js');
  await vi.advanceTimersByTimeAsync(0);
  const message = (action: string, origin = 'https://example.test', source: any = parent) =>
    window.dispatchEvent(
      new MessageEvent('message', {
        source,
        origin,
        data: { type: 'umami:recorder-frame', action },
      }),
    );
  message('start');
  expect(record).not.toHaveBeenCalled();
  (window as any).umamiRecorder.start();
  message('start', 'https://evil.test');
  message('start', 'https://example.test', window);
  expect(record).not.toHaveBeenCalled();
  message('start');
  expect(record).toHaveBeenCalledOnce();
  expect(record.mock.calls[0][0].recordCrossOriginIframes).toBe(false);
  record.mock.calls[0][0].emit({ type: 2, data: {} }, false);
  expect(parent.postMessage).toHaveBeenCalledWith(
    expect.objectContaining({ type: 'rrweb' }),
    'https://example.test',
  );
  message('snapshot');
  expect(record.takeFullSnapshot).toHaveBeenCalledOnce();
  message('stop');
  expect(stop).toHaveBeenCalledOnce();
  message('start');
  expect(record).toHaveBeenCalledTimes(2);
  (window as any).umamiRecorder.stop();
  message('start');
  expect(record).toHaveBeenCalledTimes(2);
  expect(fetchMock.mock.calls.every(([, options]) => options?.method !== 'POST')).toBe(true);
});
