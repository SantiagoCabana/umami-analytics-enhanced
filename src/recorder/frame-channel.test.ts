import { expect, test, vi } from 'vitest';
import { createFrameChannel } from './frame-channel';

test('limits messages to the explicit peer, allowed origin, action and lifetime', () => {
  const listeners = new Set<(event: any) => void>();
  const win = {
    addEventListener: (_type: string, listener: (event: any) => void) => listeners.add(listener),
    removeEventListener: (_type: string, listener: (event: any) => void) =>
      listeners.delete(listener),
  };
  const peer = { postMessage: vi.fn() };
  const onMessage = vi.fn();
  const channel = createFrameChannel({
    window: win,
    peer,
    allowedOrigins: ['https://parent.test'],
    onMessage,
  });
  expect(channel.send('ready', 'https://parent.test')).toBe(false);
  channel.start();
  channel.start();
  const event = {
    source: peer,
    origin: 'https://parent.test',
    data: { type: 'umami:recorder-frame', action: 'start' },
  };
  for (const listener of listeners) {
    listener({ ...event, origin: 'https://other.test' });
    listener({ ...event, source: {} });
    listener({ ...event, data: { ...event.data, action: 'other' } });
    listener(event);
  }
  expect(onMessage).toHaveBeenCalledOnce();
  expect(onMessage).toHaveBeenCalledWith('start', 'https://parent.test');
  expect(channel.send('ready', 'https://other.test')).toBe(false);
  expect(channel.send('ready', 'https://parent.test')).toBe(true);
  expect(peer.postMessage).toHaveBeenCalledWith(
    { type: 'umami:recorder-frame', action: 'ready' },
    'https://parent.test',
  );
  channel.stop();
  expect(listeners.size).toBe(0);
  expect(channel.send('ready', 'https://parent.test')).toBe(false);
});
