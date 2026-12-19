import { beforeEach, expect, test, vi } from 'vitest';
import { getWebsiteSessions } from './getWebsiteSessions';

const { paged, raw, backend } = vi.hoisted(() => ({
  paged: vi.fn(),
  raw: vi.fn(),
  backend: { value: 'prisma' },
}));
vi.mock('@/lib/db', () => ({
  PRISMA: 'prisma',
  CLICKHOUSE: 'clickhouse',
  runQuery: queries => queries[backend.value](),
}));
vi.mock('@/lib/prisma', () => ({
  default: {
    pagedRawQuery: paged,
    rawQuery: raw,
    parseFilters: filters => ({
      filterQuery: '',
      dateQuery: '',
      cohortQuery: '',
      queryParams: { search: filters.search },
    }),
  },
}));
vi.mock('@/lib/clickhouse', () => ({
  default: {
    pagedRawQuery: paged,
    rawQuery: raw,
    parseFilters: filters => ({
      filterQuery: '',
      dateQuery: '',
      cohortQuery: '',
      queryParams: { search: filters.search },
    }),
    getDateStringSQL: value => value,
  },
}));

beforeEach(() => {
  backend.value = 'prisma';
  paged.mockReset();
  raw.mockReset();
});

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

test.each(['prisma', 'clickhouse'])('searches session IDs with %s', async engine => {
  backend.value = engine;
  paged.mockResolvedValue({ data: [], count: 0, page: 1, pageSize: 20 });
  await getWebsiteSessions('website', { search: 'a123' } as any);
  const [query, params] = paged.mock.calls[0];
  expect(query).toContain(
    engine === 'prisma' ? 'session.session_id::text ilike' : 'toString(website_event.session_id)',
  );
  expect(params.search).toBe(engine === 'prisma' ? '%a123%' : 'a123');
});

test('includes session ID search in ClickHouse event-filter queries', async () => {
  backend.value = 'clickhouse';
  paged.mockResolvedValue({ data: [], count: 0, page: 1, pageSize: 20 });
  const { EVENT_COLUMNS } = await import('@/lib/constants');
  await getWebsiteSessions('website', { search: 'a123', [EVENT_COLUMNS[0]]: 'value' } as any);
  expect(paged.mock.calls[0][0]).toContain('toString(website_event.session_id)');
});
