import { z } from 'zod';
import { replayIdSchema } from '@/lib/replay-id';
import { parseRequest } from '@/lib/request';
import { badRequest, json, notFound, unauthorized } from '@/lib/response';
import { canUpdateWebsite, canViewAuthenticatedWebsite } from '@/permissions';
import {
  createReplaySaved,
  deleteReplaySaved,
  getReplaySaved,
} from '@/queries/prisma/sessionReplay';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ websiteId: string; replayId: string }> },
) {
  const { auth, error } = await parseRequest(request);

  if (error) {
    return error();
  }

  const { websiteId, replayId } = await params;

  if (!(await canViewAuthenticatedWebsite(auth, websiteId))) {
    return unauthorized();
  }

  if (!z.uuid().safeParse(websiteId).success || !replayIdSchema.safeParse(replayId).success) {
    return badRequest();
  }

  const isSaved = await getReplaySaved(websiteId, replayId);

  return json({ isSaved });
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ websiteId: string; replayId: string }> },
) {
  const schema = z.object({
    isSaved: z.boolean(),
    name: z.string().max(100).optional(),
  });

  const { auth, body, error } = await parseRequest(request, schema);

  if (error) {
    return error();
  }

  const { websiteId, replayId } = await params;

  if (!(await canUpdateWebsite(auth, websiteId))) {
    return unauthorized();
  }

  if (!z.uuid().safeParse(websiteId).success || !replayIdSchema.safeParse(replayId).success) {
    return badRequest();
  }

  if (body.isSaved) {
    if (!(await createReplaySaved(websiteId, replayId, body.name ?? ''))) return notFound();
  } else {
    await deleteReplaySaved(websiteId, replayId);
  }

  return json({ ok: true });
}
