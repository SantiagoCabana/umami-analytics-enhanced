import { beforeEach, expect, test, vi } from 'vitest';
import { decrypt, encrypt } from '@/lib/crypto';
import { GET, POST, PUT } from './route';

const { findFirst, create, updateMany } = vi.hoisted(() => ({
  findFirst: vi.fn(),
  create: vi.fn(),
  updateMany: vi.fn(),
}));
vi.mock('@/lib/request', () => ({
  parseRequest: vi.fn().mockResolvedValue({ auth: { user: { id: 'user-1' } } }),
}));
vi.mock('@/lib/prisma', () => ({
  default: {
    client: {
      apiKey: { findFirst, create, updateMany },
      $transaction: (fn: (tx: any) => unknown) => fn({ $queryRaw: vi.fn(), apiKey: { create } }),
    },
  },
}));

beforeEach(() => {
  vi.clearAllMocks();
  findFirst.mockReset();
  create.mockReset();
  updateMany.mockReset();
  vi.stubEnv('CLOUD_MODE', '');
  vi.stubEnv('MCP_ENABLED', '1');
  vi.stubEnv('APP_SECRET', 'test-secret');
});

test('does not expose or create MCP keys when disabled', async () => {
  vi.stubEnv('MCP_ENABLED', '0');
  expect((await GET(new Request('https://example.test/api/me/mcp-key'))).status).toBe(404);
  expect(
    (await POST(new Request('https://example.test/api/me/mcp-key', { method: 'POST' }))).status,
  ).toBe(404);
  expect(
    (await PUT(new Request('https://example.test/api/me/mcp-key', { method: 'PUT' }))).status,
  ).toBe(404);
  expect(findFirst).not.toHaveBeenCalled();
});

test('stores an encrypted key and returns it on later visits', async () => {
  const response = await POST(
    new Request('https://example.test/api/me/mcp-key', { method: 'POST' }),
  );
  const { key } = await response.json();
  expect(key).toMatch(/^umami_[A-Za-z0-9]{32}$/);
  const stored = create.mock.calls[0][0].data;
  expect(stored.keyHash).not.toContain(key);
  expect(stored.mcpSecret).not.toContain(key);
  expect(decrypt(stored.mcpSecret, 'test-secret')).toBe(key);
  findFirst.mockResolvedValue(stored);
  const result = await GET(new Request('https://example.test/api/me/mcp-key'));
  expect(result.headers.get('cache-control')).toBe('no-store');
  expect(await result.json()).toEqual({ key });
});

test('concurrent initial creation returns the existing key', async () => {
  const key = `umami_${'a'.repeat(32)}`;
  create.mockRejectedValue({ code: 'P2002' });
  findFirst.mockResolvedValue({ mcpSecret: encrypt(key, 'test-secret') });
  const response = await POST(
    new Request('https://example.test/api/me/mcp-key', { method: 'POST' }),
  );
  expect(await response.json()).toEqual({ key });
});

test('regenerates only the current user key', async () => {
  updateMany.mockResolvedValue({ count: 1 });
  const response = await PUT(new Request('https://example.test/api/me/mcp-key', { method: 'PUT' }));
  const { key } = await response.json();
  expect(updateMany).toHaveBeenCalledWith(
    expect.objectContaining({ where: { userId: 'user-1', isMcp: true } }),
  );
  expect(decrypt(updateMany.mock.calls[0][0].data.mcpSecret, 'test-secret')).toBe(key);
});
