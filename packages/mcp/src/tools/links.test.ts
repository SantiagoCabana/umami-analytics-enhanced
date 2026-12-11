import { expect, test, vi } from 'vitest';
import { createLink, listLinks, updateLink } from './links';

test('forwards WhatsApp type and team without changing the destination', async () => {
  const create = vi.fn().mockResolvedValue({ id: 'link-1' });
  const input = {
    name: 'Chat',
    slug: 'chat',
    url: '${contacto}&text=Hola',
    type: 'whatsapp-chat' as const,
    teamId: '3ba48f46-d24c-44d0-9276-79539c5f58a1',
  };
  await createLink.handler(input, { client: { createLink: create } as any, logger: {} as any });
  expect(create).toHaveBeenCalledWith(input);
  expect(createLink.annotations?.readOnlyHint).toBe(false);
});

test('uses the team listing and does not suppress authorization errors', async () => {
  const getTeamLinks = vi.fn().mockRejectedValue(new Error('Unauthorized'));
  await expect(
    listLinks.handler(
      { teamId: '3ba48f46-d24c-44d0-9276-79539c5f58a1', type: 'whatsapp' },
      { client: { getTeamLinks } as any, logger: {} as any },
    ),
  ).rejects.toThrow('Unauthorized');
});

test('updates only supplied fields and propagates permission failures', async () => {
  const update = vi.fn().mockRejectedValue(new Error('Unauthorized'));
  const input = { linkId: '3ba48f46-d24c-44d0-9276-79539c5f58a1', name: 'Updated' };
  await expect(
    updateLink.handler(input, { client: { updateLink: update } as any, logger: {} as any }),
  ).rejects.toThrow('Unauthorized');
  expect(update).toHaveBeenCalledWith(input);
});
