import { beforeEach, expect, test, vi } from 'vitest';
import { getWebsiteSession } from './getWebsiteSession';

const { rawQuery } = vi.hoisted(() => ({ rawQuery: vi.fn() }));
vi.mock('@/lib/db', () => ({
  PRISMA: 'prisma',
  CLICKHOUSE: 'clickhouse',
  runQuery: queries => queries.prisma(),
}));
vi.mock('@/lib/prisma', () => ({
  default: { rawQuery, getTimestampDiffSQL: () => '0' },
}));
vi.mock('@/lib/clickhouse', () => ({ default: {} }));

beforeEach(() => rawQuery.mockReset());

test('preserves existing event-based session results', async () => {
  const session = { id: 'session', visits: 2 };
  rawQuery.mockResolvedValueOnce([session]);
  expect(await getWebsiteSession('website', 'session')).toEqual(session);
  expect(rawQuery).toHaveBeenCalledTimes(1);
});

test('returns an existing session even without analytics events', async () => {
  const session = { id: 'session', visits: null, firstAt: null };
  rawQuery.mockResolvedValueOnce([]).mockResolvedValueOnce([session]);
  expect(await getWebsiteSession('website', 'session')).toEqual(session);
  expect(rawQuery.mock.calls[1][0]).toContain('website_id = {{websiteId::uuid}}');
  expect(rawQuery.mock.calls[1][1]).toEqual({ websiteId: 'website', sessionId: 'session' });
});

test('returns nothing when the session does not exist', async () => {
  rawQuery.mockResolvedValue([]);
  expect(await getWebsiteSession('website', 'missing')).toBeUndefined();
});
