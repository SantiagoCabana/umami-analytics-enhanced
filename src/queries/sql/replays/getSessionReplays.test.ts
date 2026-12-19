import { expect, test, vi } from 'vitest';
import { getSessionReplays } from './getSessionReplays';

const { pagedRawQuery, rawQuery } = vi.hoisted(() => ({
  pagedRawQuery: vi.fn(),
  rawQuery: vi.fn(),
}));
vi.mock('@/lib/prisma', () => ({
  default: { pagedRawQuery, rawQuery, parseFilters: () => ({ queryParams: {} }) },
}));
vi.mock('@/lib/clickhouse', () => ({ default: {} }));
vi.mock('@/lib/db', () => ({
  PRISMA: 'prisma',
  CLICKHOUSE: 'clickhouse',
  runQuery: (queries: any) => queries.prisma(),
}));

test('lists existing replay visits without requiring segment columns', async () => {
  pagedRawQuery.mockResolvedValueOnce({ data: [] });
  await getSessionReplays('website', {} as any);
  const query = pagedRawQuery.mock.calls[0][0];
  expect(query).toContain('sr.visit_id as "id"');
  expect(query).toContain('sr.created_at between {{startDate}} and {{endDate}}');
  expect(query).not.toContain('segment_id');
});

test('adds session names without changing replay pagination', async () => {
  pagedRawQuery.mockResolvedValueOnce({
    data: [
      { id: 'a', sessionId: 'one' },
      { id: 'b', sessionId: 'two' },
      { id: 'c', sessionId: 'one' },
    ],
    count: 3,
  });
  rawQuery.mockResolvedValueOnce([{ id: 'one', name: ' Ana ' }]);
  const result = await getSessionReplays('website', {} as any);
  expect(result.data.map(row => row.name)).toEqual(['Ana', undefined, 'Ana']);
  expect(result.count).toBe(3);
  expect(rawQuery.mock.calls[0][1]).toEqual({ websiteId: 'website', sessionIds: ['one', 'two'] });
});
