import { generateApiKey, getApiKeyPrefix, hashApiKey, isApiKeyEnabled } from '@/lib/api-key';
import { getAppSecret } from '@/lib/app-secret';
import { decrypt, encrypt, uuid } from '@/lib/crypto';
import prisma from '@/lib/prisma';
import { parseRequest } from '@/lib/request';
import { notFound, serverError } from '@/lib/response';

export async function GET(request: Request) {
  const { auth, error } = await parseRequest(request);
  if (error) return error();
  if (!isApiKeyEnabled() || process.env.MCP_ENABLED !== '1') return notFound();
  try {
    const existing = await prisma.client.apiKey.findFirst({
      where: { userId: auth.user.id, isMcp: true },
    });
    return Response.json(
      { key: existing?.mcpSecret ? decrypt(existing.mcpSecret, getAppSecret()) : null },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch {
    return serverError('No se pudo recuperar la clave MCP.');
  }
}

export async function POST(request: Request) {
  const { auth, error } = await parseRequest(request);
  if (error) return error();
  if (!isApiKeyEnabled() || process.env.MCP_ENABLED !== '1') return notFound();
  try {
    const key = generateApiKey();
    const data = {
      keyHash: hashApiKey(key),
      keyPrefix: getApiKeyPrefix(key),
      mcpSecret: encrypt(key, getAppSecret()),
    };
    try {
      const client = (
        '$primary' in prisma.client ? prisma.client.$primary() : prisma.client
      ) as PrismaClient;
      await client.$transaction(async tx => {
        await tx.$queryRaw`SELECT user_id FROM "user" WHERE user_id = ${auth.user.id}::uuid FOR UPDATE`;
        await tx.apiKey.create({
          data: { id: uuid(), userId: auth.user.id, name: 'MCP', isMcp: true, ...data },
        });
      });
    } catch (error: any) {
      if (error?.code !== 'P2002') throw error;
      const existing = await prisma.client.apiKey.findFirst({
        where: { userId: auth.user.id, isMcp: true },
      });
      if (!existing?.mcpSecret) throw error;
      return Response.json(
        { key: decrypt(existing.mcpSecret, getAppSecret()) },
        { headers: { 'Cache-Control': 'no-store' } },
      );
    }
    return Response.json({ key }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return serverError('No se pudo generar la clave MCP.');
  }
}

export async function PUT(request: Request) {
  const { auth, error } = await parseRequest(request);
  if (error) return error();
  if (!isApiKeyEnabled() || process.env.MCP_ENABLED !== '1') return notFound();
  try {
    const key = generateApiKey();
    const { count } = await prisma.client.apiKey.updateMany({
      where: { userId: auth.user.id, isMcp: true },
      data: {
        keyHash: hashApiKey(key),
        keyPrefix: getApiKeyPrefix(key),
        mcpSecret: encrypt(key, getAppSecret()),
      },
    });
    if (!count) return notFound();
    return Response.json({ key }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return serverError('No se pudo regenerar la clave MCP.');
  }
}
import type { PrismaClient } from '@/generated/prisma/client';
