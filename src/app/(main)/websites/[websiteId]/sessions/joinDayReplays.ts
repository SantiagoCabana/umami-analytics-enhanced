import { canReplayEvents } from '@/lib/replay';

export async function joinDayReplays(ids: string[], load: (id: string) => Promise<any>) {
  const all: any[] = [];
  let lastTimestamp = 0;
  for (const [index, id] of ids.entries()) {
    const { events } = await load(id);
    if (!canReplayEvents(events)) throw new Error('One recording cannot be played.');
    const first = Number(events[0].timestamp);
    if (!Number.isFinite(first)) throw new Error('Recording has an invalid timestamp.');
    const offset = all.length ? lastTimestamp + 1 - first : 0;
    if (all.length) {
      all.push({
        type: 5,
        timestamp: lastTimestamp + 1,
        data: { tag: `↳ ${index + 1}`, payload: {} },
      });
    }
    for (const event of events) {
      const timestamp = Number(event.timestamp);
      if (!Number.isFinite(timestamp) || timestamp + offset < lastTimestamp)
        throw new Error('Recording events are out of order.');
      lastTimestamp = timestamp + offset;
      all.push({ ...event, timestamp: lastTimestamp });
    }
  }
  return all;
}
