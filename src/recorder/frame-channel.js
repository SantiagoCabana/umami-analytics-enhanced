import { allowsFrameOrigin, isFramePeer } from './frame-peer';

// Each side explicitly selects its peer and permitted origins before opening the channel.
export function createFrameChannel({ window, peer, allowedOrigins, onMessage }) {
  let active = false;
  const listener = event => {
    if (
      active &&
      isFramePeer(event, peer, allowedOrigins, 'umami:recorder-frame') &&
      ['ready', 'start', 'stop', 'snapshot', 'activity'].includes(event.data.action)
    ) {
      onMessage(event.data.action, event.origin);
    }
  };
  return {
    start() {
      if (active) return;
      active = true;
      window.addEventListener('message', listener);
    },
    send(action, origin) {
      if (!active || !allowsFrameOrigin(allowedOrigins, origin)) return false;
      if (!['ready', 'start', 'stop', 'snapshot', 'activity'].includes(action)) return false;
      peer.postMessage({ type: 'umami:recorder-frame', action }, origin);
      return true;
    },
    stop() {
      if (!active) return;
      active = false;
      window.removeEventListener('message', listener);
    },
  };
}
