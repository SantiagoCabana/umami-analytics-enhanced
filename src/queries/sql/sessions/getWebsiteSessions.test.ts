import { expect, test, vi } from 'vitest';
import { getWebsiteSessions } from './getWebsiteSessions';

const { paged, raw } = vi.hoisted(() => ({ paged: vi.fn(), raw: vi.fn() }));
vi.mock('@/lib/db', () => ({
  PRISMA: 'prisma',
  CLICKHOUSE: 'clickhouse',
  runQuery: queries => queries.prisma(),
}));
vi.mock('@/lib/prisma', () => ({
  default: {
    pagedRawQuery: paged,
    rawQuery: raw,
    parseFilters: () => ({ filterQuery: '', dateQuery: '', cohortQuery: '', queryParams: {} }),
  },
}));
vi.mock('@/lib/clickhouse', () => ({ default: {} }));

test('adds names only to matching sessions without changing pagination', async () => {
  paged.mockResolvedValue({
    data: [{ id: 'one' }, { id: 'two' }],
    count: 2,
    page: 1,
    pageSize: 20,
  });
  raw.mockResolvedValue([{ id: 'one', name: ' Ana ' }]);
  const result = await getWebsiteSessions('website', {} as any);
  expect(result.data).toEqual([
    { id: 'one', name: 'Ana' },
    { id: 'two', name: undefined },
  ]);
  expect(result.count).toBe(2);
  expect(raw.mock.calls[0][1]).toEqual({ websiteId: 'website', sessionIds: ['one', 'two'] });
});
