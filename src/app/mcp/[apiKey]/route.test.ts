import { afterEach, expect, test, vi } from 'vitest';
import { getApiKeyByHash } from '@/queries/prisma/apiKey';
import { DELETE, GET, POST } from './route';

const { calls } = vi.hoisted(() => ({
  calls: vi.fn(async (request: Request) => new Response(await request.text())),
}));
vi.mock('../route', () => ({
  GET: calls,
  POST: calls,
  DELETE: calls,
  OPTIONS: () => new Response(null, { status: 204 }),
}));
vi.mock('@/queries/prisma/apiKey', () => ({
  getApiKeyByHash: vi.fn().mockResolvedValue({ isMcp: true }),
}));
const key = `umami_${'a'.repeat(32)}`;
const context = (apiKey: string) => ({ params: Promise.resolve({ apiKey }) });
afterEach(() => {
  vi.unstubAllEnvs();
  calls.mockClear();
});

test.each(['GET', 'POST', 'DELETE'] as const)(
  'forwards %s without leaking the key in the internal URL',
  async method => {
    vi.stubEnv('MCP_ENABLED', '1');
    const handler = { GET, POST, DELETE }[method];
    const body = method === 'POST' ? '{"jsonrpc":"2.0"}' : undefined;
    const response = await handler(
      new Request(`https://example.test/mcp/${key}`, { method, body }),
      context(key),
    );
    expect(response.status).toBe(200);
    expect(await response.text()).toBe(body || '');
    const forwarded = calls.mock.calls[0][0];
    expect(forwarded.url).toBe('https://example.test/mcp');
    expect(forwarded.headers.get('authorization')).toBe(`Bearer ${key}`);
  },
);

test('rejects conflicting headers, malformed keys and a disabled endpoint', async () => {
  vi.stubEnv('MCP_ENABLED', '1');
  expect(
    (
      await GET(
        new Request('https://example.test/mcp/key', { headers: { authorization: 'Bearer other' } }),
        context(key),
      )
    ).status,
  ).toBe(401);
  expect((await GET(new Request('https://example.test/mcp/key'), context('bad'))).status).toBe(401);
  vi.stubEnv('MCP_ENABLED', '0');
  expect((await GET(new Request('https://example.test/mcp/key'), context(key))).status).toBe(404);
  expect(calls).not.toHaveBeenCalled();
});

test('rejects a normal API key in the URL', async () => {
  vi.stubEnv('MCP_ENABLED', '1');
  vi.mocked(getApiKeyByHash).mockResolvedValueOnce({ isMcp: false } as never);
  expect((await GET(new Request(`https://example.test/mcp/${key}`), context(key))).status).toBe(
    401,
  );
  expect(calls).not.toHaveBeenCalled();
});
