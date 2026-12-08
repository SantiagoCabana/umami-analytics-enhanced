import { z } from 'zod';
import { uuid } from '@/lib/crypto';
import { isEntityIdInUse } from '@/lib/entity';
import { isValidLinkSlug, normalizeAssignedLinkDomains } from '@/lib/link-domains';
import { isValidLinkDestinationUrl } from '@/lib/link-variables';
import { fetchAccount, fetchTeam } from '@/lib/load';
import { getQueryFilters, parseRequest } from '@/lib/request';
import { badRequest, forbidden, json, serverError, unauthorized } from '@/lib/response';
import { pagingParams, searchParams, sortingParams } from '@/lib/schema';
import { canCreateCloudLinks } from '@/lib/subscription';
import { isWhatsAppLink } from '@/lib/whatsapp-link';
import { isValidWhatsAppDestination } from '@/lib/whatsapp-link-server';
import { canCreateTeamWebsite, canCreateWebsite } from '@/permissions';
import { createLink, getShortDomainIds, getUserLinks } from '@/queries/prisma';

export async function GET(request: Request) {
  const schema = z.object({
    ...pagingParams,
    ...searchParams,
    ...sortingParams,
    type: z.enum(['link', 'whatsapp', 'whatsapp-chat', 'whatsapp-group']).optional(),
  });

  const { auth, query, error } = await parseRequest(request, schema);

  if (error) {
    return error();
  }

  const filters = await getQueryFilters(query);

  const links = await getUserLinks(auth.user.id, filters, query.type);

  return json(links);
}

export async function POST(request: Request) {
  const schema = z.object({
    name: z.string().max(100),
    type: z.enum(['link', 'whatsapp-chat', 'whatsapp-group']).default('link'),
    url: z
      .string()
      .trim()
      .max(2000)
      .refine(url => isValidLinkDestinationUrl(url, !!process.env.CLOUD_MODE), {
        message: 'Invalid URL.',
      }),
    slug: z.string().refine(isValidLinkSlug),
    isDefaultDomainEnabled: z.boolean().optional(),
    domains: z.array(z.string()).max(20).optional(),
    teamId: z.string().nullable().optional(),
    id: z.uuid().nullable().optional(),
  });

  const { auth, body, error } = await parseRequest(request, schema);

  if (error) {
    return error();
  }

  const { id, name, url, slug, teamId, domains, type, isDefaultDomainEnabled = true } = body;
  if (isWhatsAppLink(type) && !(await isValidWhatsAppDestination(type, url))) {
    return badRequest({ message: 'Invalid WhatsApp destination.' });
  }
  const assignedDomains = normalizeAssignedLinkDomains(domains || []);
  const assignedDomainIds = assignedDomains ? await getShortDomainIds(assignedDomains) : null;

  if (!assignedDomainIds) {
    return badRequest({ message: 'One or more selected domains are not available.' });
  }

  const canCreate = teamId
    ? await canCreateTeamWebsite(auth, teamId)
    : await canCreateWebsite(auth);

  if (!canCreate) {
    return unauthorized();
  }

  // Only creating needs a paid plan; existing links keep redirecting and stay editable. Checked
  // after access, so a caller outside a team cannot learn the team's plan.
  if (process.env.CLOUD_MODE) {
    const account = teamId ? await fetchTeam(teamId) : await fetchAccount(auth.user.id);

    if (!canCreateCloudLinks(account)) {
      return forbidden({ message: 'Pro subscription required.' });
    }
  }

  // Ids share one namespace with every entity and user; see isEntityIdInUse.
  if (id && (await isEntityIdInUse(id))) {
    return badRequest({ message: 'ID already in use.' });
  }

  const data: any = {
    id: id ?? uuid(),
    name,
    url,
    type,
    slug,
    isDefaultDomainEnabled,
    teamId,
  };

  if (!teamId) {
    data.userId = auth.user.id;
  }

  try {
    const result = await createLink({ ...data, domains: assignedDomainIds });

    return json(result);
  } catch (e: any) {
    if (e.message?.toLowerCase().includes('unique constraint') && e.message.includes('slug')) {
      return badRequest({ message: 'That slug is already taken.' });
    }

    return serverError(e);
  }
}
