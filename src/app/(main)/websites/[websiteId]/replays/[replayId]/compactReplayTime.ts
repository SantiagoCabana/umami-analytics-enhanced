// Compress long gaps between rrweb user interactions without discarding DOM events.
export function compactReplayTime(events: any[]) {
  if (!events.length) return events;
  const intervals: [number, number][] = [];
  let lastActive = events[0].timestamp;
  for (const event of events) {
    if (event.type !== 3 || !(event.data?.source > 0 && event.data?.source <= 5)) continue;
    if (event.timestamp - lastActive > 10000) intervals.push([lastActive, event.timestamp]);
    lastActive = event.timestamp;
  }
  let interval = 0;
  let removed = 0;
  return events.map(event => {
    const time = event.timestamp;
    while (interval < intervals.length && time >= intervals[interval][1]) {
      const [start, end] = intervals[interval++];
      removed += end - start - 1000;
    }
    const current = intervals[interval];
    const inside =
      current && time > current[0] && time < current[1]
        ? (time - current[0]) * (1 - 1000 / (current[1] - current[0]))
        : 0;
    return { ...event, timestamp: Math.round(time - removed - inside) };
  });
}
