import { beforeEach, expect, test, vi } from 'vitest';
import { parseRequest } from '@/lib/request';
import { canUpdateWebsite, canViewAuthenticatedWebsite } from '@/permissions';
import {
  createReplaySaved,
  deleteReplaySaved,
  getReplaySaved,
} from '@/queries/prisma/sessionReplay';
import { GET, POST } from './route';

vi.mock('@/lib/request', () => ({ parseRequest: vi.fn() }));
vi.mock('@/permissions', () => ({
  canViewAuthenticatedWebsite: vi.fn(),
  canUpdateWebsite: vi.fn(),
}));
vi.mock('@/queries/prisma/sessionReplay', () => ({
  createReplaySaved: vi.fn(),
  deleteReplaySaved: vi.fn(),
  getReplaySaved: vi.fn(),
}));
const websiteId = '11111111-1111-4111-8111-111111111111';
const id = '22222222-2222-4222-8222-222222222222';
const request = new Request('http://localhost/api/replay');
const params = (replayId: string) => ({ params: Promise.resolve({ websiteId, replayId }) });

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(parseRequest).mockResolvedValue({ auth: {}, body: { isSaved: true } } as any);
  vi.mocked(canViewAuthenticatedWebsite).mockResolvedValue(true);
  vi.mocked(canUpdateWebsite).mockResolvedValue(true);
});

test('preserves the visit identifier for saved lookup', async () => {
  vi.mocked(getReplaySaved).mockResolvedValue(true);
  expect(await (await GET(request, params(id))).json()).toEqual({ isSaved: true });
  expect(getReplaySaved).toHaveBeenCalledWith(websiteId, id);
});

test('rejects invalid and unsupported segment identifiers', async () => {
  expect((await GET(request, params('s:bad'))).status).toBe(400);
  expect((await GET(request, params(`s:${id}`))).status).toBe(400);
  expect((await POST(request, params('bad'))).status).toBe(400);
});

test('requires update permission to save or remove a segment', async () => {
  vi.mocked(canUpdateWebsite).mockResolvedValue(false);
  expect((await POST(request, params(id))).status).toBe(401);
  expect(createReplaySaved).not.toHaveBeenCalled();
  expect(deleteReplaySaved).not.toHaveBeenCalled();
});
