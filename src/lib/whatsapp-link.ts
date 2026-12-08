export type WhatsAppLinkType = 'whatsapp-chat' | 'whatsapp-group';

export function isWhatsAppLink(type?: string): type is WhatsAppLinkType {
  return type === 'whatsapp-chat' || type === 'whatsapp-group';
}

export function unwrapWhatsAppChatUrl(value: string): string | null {
  try {
    const outer = new URL(value);
    const phone = outer.searchParams.get('phone');
    if (!phone || !/^https:\/\//i.test(phone)) return value;
    if (!isValidWhatsAppUrl('whatsapp-chat', phone, false, true)) return null;
    const inner = new URL(phone);
    const message = outer.searchParams.get('text');
    if (message && !inner.searchParams.has('text')) {
      return `${phone}${inner.search ? '&' : '?'}text=${encodeURIComponent(message)}`;
    }
    return phone;
  } catch {
    return null;
  }
}

export function buildWhatsAppChatUrl(phone: string, message: string, variableValue?: string) {
  phone = phone.replace(/^\+/, '');
  if (!/^[1-9]\d{6,14}$/.test(phone) && !/^\$\{[a-z][a-z0-9_]{0,63}\}$/i.test(phone)) return null;
  const text = message.replace(/\$\{[a-z][a-z0-9_]*\}|[^$]+|\$/gi, part =>
    /^\$\{[a-z][a-z0-9_]*\}$/i.test(part) ? part : encodeURIComponent(part),
  );
  if (variableValue && isValidWhatsAppUrl('whatsapp-chat', variableValue, false, true)) {
    return `${phone}${text ? `&text=${text}` : ''}`;
  }
  return `https://api.whatsapp.com/send?phone=${phone}${text ? `&text=${text}` : ''}`;
}

export function parseWhatsAppVariableUrl(value: string) {
  const match = value.match(/^(\$\{[a-z][a-z0-9_]{0,63}\})(?:&text=([^&]*))?$/i);
  if (!match) return null;
  try {
    return { phone: match[1], message: decodeURIComponent((match[2] || '').replace(/\+/g, ' ')) };
  } catch {
    return null;
  }
}

export function isValidWhatsAppUrl(
  type: WhatsAppLinkType,
  value: string,
  allowTemplate = false,
  allowExtra = false,
) {
  if (allowTemplate && type === 'whatsapp-chat' && parseWhatsAppVariableUrl(value)) return true;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password || url.port || url.hash)
      return false;
    if (type === 'whatsapp-group') {
      return (
        url.hostname === 'chat.whatsapp.com' &&
        /^\/[A-Za-z0-9]+\/?$/.test(url.pathname) &&
        !url.search
      );
    }
    return (
      url.hostname === 'api.whatsapp.com' &&
      url.pathname === '/send' &&
      (/^\+?[1-9]\d{6,14}$/.test(url.searchParams.get('phone') || '') ||
        (allowTemplate &&
          /^\$\{[a-z][a-z0-9_]{0,63}\}$/i.test(url.searchParams.get('phone') || ''))) &&
      (allowExtra ||
        [...url.searchParams.keys()].every(key => key === 'phone' || key === 'text')) &&
      url.searchParams.getAll('phone').length === 1 &&
      url.searchParams.getAll('text').length <= 1
    );
  } catch {
    return false;
  }
}
