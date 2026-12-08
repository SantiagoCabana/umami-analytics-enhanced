import { expect, test, vi } from 'vitest';
import { getLink } from '@/queries/prisma';
import WhatsAppLinkPage from './page';

vi.mock('@/queries/prisma', () => ({ getLink: vi.fn() }));

test.each(['whatsapp-chat', 'whatsapp-group'])('shows %s details in WhatsApp', async type => {
  vi.mocked(getLink).mockResolvedValue({ type, deletedAt: null } as any);
  const page = await WhatsAppLinkPage({ params: Promise.resolve({ linkId: 'link-1' }) });
  expect(page?.props).toEqual({ linkId: 'link-1', whatsapp: true });
});

test.each([
  null,
  { type: 'link', deletedAt: null },
  { type: 'whatsapp-chat', deletedAt: new Date() },
])('does not show non-WhatsApp or deleted links', async link => {
  vi.mocked(getLink).mockResolvedValue(link as any);
  expect(await WhatsAppLinkPage({ params: Promise.resolve({ linkId: 'link-1' }) })).toBeNull();
});
