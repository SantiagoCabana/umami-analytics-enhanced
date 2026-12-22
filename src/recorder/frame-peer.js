// A configured origin pattern authorizes its base domain and subdomains.
export function parseFrameOrigins(value) {
  if (typeof value !== 'string') return [];
  const origins = new Set();
  for (const entry of value.split(',')) {
    try {
      const text = entry.trim();
      const wildcard = /^(https?):\/\/\*\.([^/:?#]+)(:\d+)?\/?$/i.exec(text);
      if (wildcard) {
        const url = new URL(`${wildcard[1]}://${wildcard[2]}${wildcard[3] || ''}`);
        if (url.hostname.includes('.') && !url.hostname.endsWith('.')) {
          origins.add(`${url.protocol}//*.${url.host}`);
        }
        continue;
      }
      const url = new URL(text);
      if (
        (url.protocol === 'https:' || url.protocol === 'http:') &&
        !url.username &&
        !url.password &&
        url.pathname === '/' &&
        !url.search &&
        !url.hash
      ) {
        origins.add(url.origin);
      }
    } catch {
      // Invalid origins cannot grant access.
    }
  }
  return [...origins];
}

export function allowsFrameOrigin(allowedOrigins, origin) {
  if (allowedOrigins.includes(origin)) return true;
  let url;
  try {
    url = new URL(origin);
    if (url.origin !== origin) return false;
  } catch {
    return false;
  }
  return allowedOrigins.some(pattern => {
    const match = /^(https?):\/\/\*\.([^/:]+)(:\d+)?$/.exec(pattern);
    return (
      !!match &&
      url.protocol === `${match[1]}:` &&
      url.port === (match[3]?.slice(1) || '') &&
      (url.hostname === match[2] || url.hostname.endsWith(`.${match[2]}`))
    );
  });
}

export function isFramePeer(event, peer, allowedOrigins, type) {
  return (
    !!peer &&
    event.source === peer &&
    allowsFrameOrigin(allowedOrigins, event.origin) &&
    event.data !== null &&
    typeof event.data === 'object' &&
    event.data.type === type
  );
}
