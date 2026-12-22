import { expect, test } from 'vitest';
import { allowsFrameOrigin, isFramePeer, parseFrameOrigins } from './frame-peer';

test('only accepts explicit valid origins and removes duplicates', () => {
  expect(
    parseFrameOrigins(
      'https://example.test, https://example.test/,*,https://bad.test/path,javascript:alert(1),https://a:b@example.test',
    ),
  ).toEqual(['https://example.test']);
});

test('wildcards match the base and subdomains with the same scheme and port', () => {
  const allowed = parseFrameOrigins('https://*.example.test,https://*.example.test:8443');
  expect(allowsFrameOrigin(allowed, 'https://app.example.test')).toBe(true);
  expect(allowsFrameOrigin(allowed, 'https://app.example.test:8443')).toBe(true);
  expect(allowsFrameOrigin(allowed, 'https://example.test')).toBe(true);
  expect(allowsFrameOrigin(allowed, 'https://example.test:8443')).toBe(true);
  expect(allowsFrameOrigin(allowed, 'https://evil-example.test')).toBe(false);
  expect(allowsFrameOrigin(allowed, 'http://app.example.test')).toBe(false);
  expect(allowsFrameOrigin(allowed, 'https://app.example.test:9000')).toBe(false);
  expect(allowsFrameOrigin(allowed, 'null')).toBe(false);
});

test('requires the expected window, authorized origin and message type', () => {
  const peer = {};
  const event = { source: peer, origin: 'https://frame.test', data: { type: 'ready' } };
  expect(isFramePeer(event, peer, ['https://frame.test'], 'ready')).toBe(true);
  expect(isFramePeer(event, {}, ['https://frame.test'], 'ready')).toBe(false);
  expect(isFramePeer(event, peer, ['https://other.test'], 'ready')).toBe(false);
  expect(isFramePeer({ ...event, data: null }, peer, ['https://frame.test'], 'ready')).toBe(false);
  expect(isFramePeer(event, peer, ['https://frame.test'], 'snapshot')).toBe(false);
});
