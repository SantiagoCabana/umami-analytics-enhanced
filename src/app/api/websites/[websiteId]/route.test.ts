import { beforeEach, expect, test, vi } from 'vitest';
import { parseRequest } from '@/lib/request';
import { canUpdateWebsite } from '@/permissions';
import { getShareByEntityId, getWebsite, updateWebsite } from '@/queries/prisma';
import { POST } from './route';

vi.mock('@/lib/request', () => ({ parseRequest: vi.fn() }));
vi.mock('@/permissions', () => ({ canUpdateWebsite: vi.fn() }));
vi.mock('@/queries/prisma', () => ({
  getWebsite: vi.fn(),
  updateWebsite: vi.fn(),
  getShareByEntityId: vi.fn(),
}));

const params = { params: Promise.resolve({ websiteId: 'site' }) };

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(canUpdateWebsite).mockResolvedValue(true);
  vi.mocked(updateWebsite).mockResolvedValue({ id: 'site' } as any);
  vi.mocked(getShareByEntityId).mockResolvedValue(null);
});

test.each([true, false])('persists automatic activity %s in the existing config', async value => {
  vi.mocked(parseRequest).mockResolvedValue({
    auth: {},
    body: { replayConfig: { autoActivity: value } },
  } as any);
  vi.mocked(getWebsite).mockResolvedValue({
    replayConfig: { replayEnabled: true, autoActivity: !value, sampleRate: 0.5 },
  } as any);

  const response = await POST(new Request('http://localhost', { method: 'POST' }), params);

  expect(response.status).toBe(200);
  expect(updateWebsite).toHaveBeenCalledWith(
    'site',
    expect.objectContaining({
      replayConfig: { replayEnabled: true, sampleRate: 0.5, ...(value && { autoActivity: true }) },
    }),
  );
});

test.each([
  [{ maxDuration: 1800000 }, { autoActivity: true }, 1200000],
  [{ autoActivity: true, maxDuration: 600000 }, { maxDuration: 1800000 }, 1200000],
  [{ autoActivity: true, maxDuration: 1800000 }, { autoActivity: false }, 1800000],
  [{ maxDuration: 1800000 }, { sampleRate: 0.5 }, 1800000],
])(
  'merges partial recorder updates before applying the automatic limit',
  async (current, update, duration) => {
    vi.mocked(parseRequest).mockResolvedValue({ auth: {}, body: { replayConfig: update } } as any);
    vi.mocked(getWebsite).mockResolvedValue({ replayConfig: current } as any);
    const response = await POST(new Request('http://localhost', { method: 'POST' }), params);
    expect(response.status).toBe(200);
    expect(updateWebsite).toHaveBeenCalledWith(
      'site',
      expect.objectContaining({
        replayConfig: expect.objectContaining({ maxDuration: duration }),
      }),
    );
  },
);
