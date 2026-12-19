import { beforeEach, expect, test, vi } from 'vitest';
import { parseRequest } from '@/lib/request';
import { canViewAuthenticatedWebsite } from '@/permissions';
import { getReplayChunks } from '@/queries/sql';
import { GET } from './route';

vi.mock('@/lib/request', () => ({ parseRequest: vi.fn() }));
vi.mock('@/permissions', () => ({ canViewAuthenticatedWebsite: vi.fn() }));
vi.mock('@/queries/sql', () => ({ getReplayChunks: vi.fn() }));
const websiteId = '11111111-1111-4111-8111-111111111111';
const uuid = '22222222-2222-4222-8222-222222222222';
const request = new Request('http://localhost/api/replay');
const params = (replayId: string) => ({ params: Promise.resolve({ websiteId, replayId }) });

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(parseRequest).mockResolvedValue({ auth: {} } as any);
  vi.mocked(canViewAuthenticatedWebsite).mockResolvedValue(true);
  vi.mocked(getReplayChunks).mockResolvedValue([]);
});

test.each([uuid])('accepts replay identifier %s', async id => {
  expect((await GET(request, params(id))).status).toBe(200);
  expect(getReplayChunks).toHaveBeenCalledWith(websiteId, id, expect.any(Object));
});

test.each(['s:', 's:not-a-uuid', 'not-a-uuid', `s:${uuid}`, `s:s:${uuid}`])(
  'rejects invalid identifier %s',
  async id => {
    expect((await GET(request, params(id))).status).toBe(400);
    expect(getReplayChunks).not.toHaveBeenCalled();
  },
);

test('does not query a replay without website permission', async () => {
  vi.mocked(canViewAuthenticatedWebsite).mockResolvedValue(false);
  expect((await GET(request, params(`s:${uuid}`))).status).toBe(401);
  expect(getReplayChunks).not.toHaveBeenCalled();
});

test.each(['until=9000000000000000', 'until=oops', 'chunkIndex=2147483648', 'eventIndex=-1'])(
  'rejects invalid playback boundaries %s',
  async query => {
    const response = await GET(new Request(`http://localhost/api/replay?${query}`), params(uuid));
    expect(response.status).toBe(400);
    expect(getReplayChunks).not.toHaveBeenCalled();
  },
);
