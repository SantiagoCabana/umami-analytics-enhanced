import { afterEach, expect, test, vi } from 'vitest';
import { checkApiKeyAuth } from '@/lib/auth';
import { POST } from './route';

vi.mock('@/lib/auth', () => ({
  getBearerToken: (request: Request) => request.headers.get('authorization')?.split(' ')[1],
  checkApiKeyAuth: vi.fn(),
}));
vi.mock('@/queries/prisma/apiKey', () => ({
  getApiKeyByHash: vi.fn().mockResolvedValue({ isMcp: true }),
}));

const key = `umami_${'a'.repeat(32)}`;
const context = { params: Promise.resolve({ apiKey: key }) };
const request = () =>
  new Request(`https://example.test/mcp/${key}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: {
        protocolVersion: '2026-07-28',
        capabilities: {},
        clientInfo: { name: 'test', version: '1' },
      },
    }),
  });

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

test('initializes MCP with a valid URL key and rejects a revoked key', async () => {
  vi.stubEnv('MCP_ENABLED', '1');
  vi.stubEnv('CLOUD_MODE', '');
  vi.mocked(checkApiKeyAuth).mockResolvedValue({
    user: { id: 'user-1' },
    apiKey: { id: 'key-1' },
  } as never);
  const response = await POST(request(), context);
  expect(response.status).toBe(200);
  expect(await response.text()).toContain('protocolVersion');
  vi.mocked(checkApiKeyAuth).mockResolvedValue(null);
  expect((await POST(request(), context)).status).toBe(401);
});
