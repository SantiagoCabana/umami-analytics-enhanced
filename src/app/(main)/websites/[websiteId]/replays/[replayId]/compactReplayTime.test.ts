import { expect, test } from 'vitest';
import { compactReplayTime } from './compactReplayTime';

test('compresses inactivity while retaining mutations and chronological order', () => {
  const events = [
    { type: 2, timestamp: 1000 },
    { type: 3, timestamp: 6000, data: { source: 0 } },
    { type: 3, timestamp: 21000, data: { source: 2 } },
    { type: 3, timestamp: 22000, data: { source: 2 } },
  ];
  const compacted = compactReplayTime(events);
  expect(compacted.map(event => event.timestamp)).toEqual([1000, 1250, 2000, 3000]);
  expect(compacted.map(event => event.type)).toEqual([2, 3, 3, 3]);
  expect(events[2].timestamp).toBe(21000);
});

test('keeps short gaps and recordings with no interaction unchanged', () => {
  const events = [
    { type: 2, timestamp: 1 },
    { type: 3, timestamp: 50000, data: { source: 0 } },
  ];
  expect(compactReplayTime(events)).toEqual(events);
});
