import { hashApiKey } from '@/lib/api-key';
import { getApiKeyByHash } from '@/queries/prisma/apiKey';
import {
  DELETE as handleDelete,
  GET as handleGet,
  OPTIONS as handleOptions,
  POST as handlePost,
} from '../route';

export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ apiKey: string }> };

async function forward(
  request: Request,
  context: Context,
  handler: (request: Request) => Promise<Response>,
) {
  const { apiKey } = await context.params;
  if (process.env.MCP_ENABLED !== '1') return new Response(null, { status: 404 });
  if (!/^umami_[A-Za-z0-9]{32}$/.test(apiKey) || request.headers.has('authorization')) {
    return new Response(null, { status: 401, headers: { 'Cache-Control': 'no-store' } });
  }
  const key = await getApiKeyByHash(hashApiKey(apiKey));
  if (!key?.isMcp)
    return new Response(null, { status: 401, headers: { 'Cache-Control': 'no-store' } });

  const url = new URL(request.url);
  url.pathname = url.pathname.replace(/\/[^/]+\/?$/, '');
  url.search = '';
  const headers = new Headers(request.headers);
  headers.set('authorization', `Bearer ${apiKey}`);
  return handler(
    new Request(url, {
      method: request.method,
      headers,
      body: request.body,
      ...(request.body ? { duplex: 'half' } : {}),
    } as RequestInit),
  );
}

export const OPTIONS = handleOptions;
export const GET = (request: Request, context: Context) => forward(request, context, handleGet);
export const POST = (request: Request, context: Context) => forward(request, context, handlePost);
export const DELETE = (request: Request, context: Context) =>
  forward(request, context, handleDelete);
