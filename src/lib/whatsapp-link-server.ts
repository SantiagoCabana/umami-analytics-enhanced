import { getLinkVariablesByNames } from '@/queries/prisma/linkVariable';
import { getLinkVariableNames, resolveLinkVariables } from './link-variables';
import { isValidWhatsAppUrl, unwrapWhatsAppChatUrl, type WhatsAppLinkType } from './whatsapp-link';

export async function isValidWhatsAppDestination(type: WhatsAppLinkType, url: string) {
  if (!isValidWhatsAppUrl(type, url, true)) return false;
  const variables = await getLinkVariablesByNames(getLinkVariableNames(url));
  const resolved = resolveLinkVariables(
    url,
    Object.fromEntries(variables.map(v => [v.name, v.value])),
  );
  const destination = type === 'whatsapp-chat' ? unwrapWhatsAppChatUrl(resolved) : resolved;
  return !!destination && isValidWhatsAppUrl(type, destination, false, type === 'whatsapp-chat');
}
