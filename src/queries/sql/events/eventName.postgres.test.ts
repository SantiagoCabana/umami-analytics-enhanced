import { expect, test, vi } from 'vitest';
import { saveEvent } from './saveEvent';

const { eventCreate, revenueCreate, saveEventData } = vi.hoisted(() => ({
  eventCreate: vi.fn(),
  revenueCreate: vi.fn(),
  saveEventData: vi.fn(),
}));

vi.mock('@/lib/db', () => ({
  CLICKHOUSE: 'clickhouse',
  PRISMA: 'prisma',
  runQuery: (queries: Record<string, () => Promise<void>>) => queries.prisma(),
}));
vi.mock('@/lib/crypto', () => ({ uuid: () => 'event-1' }));
vi.mock('@/lib/clickhouse', () => ({ default: {} }));
vi.mock('@/lib/kafka', () => ({ default: { enabled: false } }));
vi.mock('@/lib/prisma', () => ({
  default: {
    client: { websiteEvent: { create: eventCreate }, revenue: { create: revenueCreate } },
  },
}));
vi.mock('./saveEventData', () => ({ saveEventData }));

test.each([50, 51, 255, 256])('PostgreSQL event and revenue names: %i characters', async length => {
  const name = 'a'.repeat(length);
  const expected = name.slice(0, 255);
  await saveEvent({
    websiteId: 'website-1',
    sessionId: 'session-1',
    visitId: 'visit-1',
    eventType: 2,
    eventName: name,
    urlPath: '/',
    eventData: { revenue: 1, currency: 'USD' },
  });
  expect(eventCreate).toHaveBeenLastCalledWith({
    data: expect.objectContaining({ eventName: expected }),
  });
  expect(saveEventData).toHaveBeenLastCalledWith(expect.objectContaining({ eventName: expected }));
  expect(revenueCreate).toHaveBeenLastCalledWith({
    data: expect.objectContaining({ eventName: expected }),
  });
});
