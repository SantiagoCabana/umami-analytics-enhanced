import { expect, test, vi } from 'vitest';
import { joinDayReplays } from './joinDayReplays';

test('combines recordings in order without gaps and without changing source events', async () => {
  const first = [
    { type: 2, timestamp: 1000, data: { node: { type: 0, id: 1, childNodes: [] } } },
    { type: 3, timestamp: 2000 },
  ];
  const second = [
    { type: 2, timestamp: 10000, data: { node: { type: 0, id: 2, childNodes: [] } } },
    { type: 3, timestamp: 12000 },
  ];
  const load = vi
    .fn()
    .mockResolvedValueOnce({ events: first })
    .mockResolvedValueOnce({ events: second });
  const events = await joinDayReplays(['first', 'second'], load);
  expect(events.map(event => event.timestamp)).toEqual([1000, 2000, 2001, 2001, 4001]);
  expect(events[2].data.tag).toBe('↳ 2');
  expect(second[0].timestamp).toBe(10000);
  expect(load.mock.calls).toEqual([['first'], ['second']]);
});

test('rejects an unplayable recording instead of silently skipping it', async () => {
  await expect(joinDayReplays(['x'], async () => ({ events: [] }))).rejects.toThrow();
});
