import { expect, test, vi } from 'vitest';
import { getReplayChunks } from './getReplayChunks';

const { rawQuery } = vi.hoisted(() => ({ rawQuery: vi.fn().mockResolvedValue([]) }));
vi.mock('@/lib/prisma', () => ({ default: { rawQuery } }));
vi.mock('@/lib/clickhouse', () => ({ default: {} }));
vi.mock('@/lib/db', () => ({
  PRISMA: 'prisma',
  CLICKHOUSE: 'clickhouse',
  runQuery: (queries: any) => queries.prisma(),
}));

test('loads existing recordings without requiring a segment column', async () => {
  await getReplayChunks('website', 'abc');
  expect(rawQuery.mock.calls[0][0]).toContain('and visit_id = {{visitId::uuid}}');
  expect(rawQuery.mock.calls[0][0]).not.toContain('segment_id');
  expect(rawQuery.mock.calls[0][1]).toMatchObject({ websiteId: 'website', visitId: 'abc' });
});
