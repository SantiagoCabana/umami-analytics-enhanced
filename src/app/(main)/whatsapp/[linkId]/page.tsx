import type { Metadata } from 'next';
import { LinkPage } from '@/app/(main)/links/[linkId]/LinkPage';
import { isWhatsAppLink } from '@/lib/whatsapp-link';
import { getLink } from '@/queries/prisma';

export default async function WhatsAppLinkPage({
  params,
}: {
  params: Promise<{ linkId: string }>;
}) {
  const { linkId } = await params;
  const link = await getLink(linkId);

  if (!link || link.deletedAt || !isWhatsAppLink(link.type)) return null;

  return <LinkPage linkId={linkId} whatsapp />;
}

export const metadata: Metadata = { title: 'WhatsApp' };
