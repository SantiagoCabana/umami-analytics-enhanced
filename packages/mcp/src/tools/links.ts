import { z } from 'zod';
import { defineTool } from '../lib/tool';

const type = z.enum(['link', 'whatsapp-chat', 'whatsapp-group']);
const write = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: false,
  openWorldHint: false,
};

export const listLinks = defineTool({
  name: 'list_links',
  title: 'List links',
  description:
    'List personal links or links belonging to an accessible team, optionally filtering WhatsApp chats or groups.',
  inputSchema: z.object({
    teamId: z.string().uuid().optional(),
    type: z.enum(['link', 'whatsapp', 'whatsapp-chat', 'whatsapp-group']).optional(),
    page: z.number().int().positive().optional(),
    pageSize: z.number().int().min(1).max(100).optional(),
  }),
  async handler({ teamId, ...filters }, { client }) {
    const result = teamId
      ? await client.getTeamLinks({ teamId, ...filters })
      : await client.getLinks(filters);
    return { result };
  },
});

export const createLink = defineTool({
  name: 'create_link',
  title: 'Create link',
  description:
    'Create a short link or WhatsApp chat or group link for the current user or an authorized team.',
  annotations: write,
  inputSchema: z.object({
    name: z.string().max(100),
    slug: z.string(),
    url: z.string().max(2000),
    type: type.optional(),
    teamId: z.string().uuid().optional(),
    isDefaultDomainEnabled: z.boolean().optional(),
    domains: z.array(z.string()).max(20).optional(),
  }),
  async handler(input, { client }) {
    const result = await client.createLink(input);
    return { result };
  },
});

export const updateLink = defineTool({
  name: 'update_link',
  title: 'Update link',
  description:
    'Edit an existing authorized short link or WhatsApp link without changing unspecified fields.',
  annotations: write,
  inputSchema: z.object({
    linkId: z.string().uuid(),
    name: z.string().max(100).optional(),
    slug: z.string().optional(),
    url: z.string().max(2000).optional(),
    isDefaultDomainEnabled: z.boolean().optional(),
    domains: z.array(z.string()).max(20).optional(),
  }),
  async handler(input, { client }) {
    const result = await client.updateLink(input);
    return { result };
  },
});
