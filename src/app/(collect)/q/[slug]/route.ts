export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { POST } from '@/app/api/send/route';
import { getLinkDomainVerificationHostname } from '@/lib/link-domain-verification';
import {
  getBaseDomain,
  getLinkCacheKey,
  getRequestLinkDomain,
  isValidLinkUrl,
} from '@/lib/link-domains';
import { getLinkVariableNames, resolveLinkVariables } from '@/lib/link-variables';
import redis from '@/lib/redis';
import { notFound } from '@/lib/response';
import { isValidWhatsAppUrl, isWhatsAppLink, unwrapWhatsAppChatUrl } from '@/lib/whatsapp-link';
import {
  findLinkByDefaultDomain,
  findLinkByDomain,
  findShortDomainByHostname,
  getLinkVariablesByNames,
} from '@/queries/prisma';

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const hostname = getRequestLinkDomain(request);

  if (slug === '_umami-domain-verification') {
    const verifiedHostname = getLinkDomainVerificationHostname(request);

    return verifiedHostname
      ? NextResponse.json({
          hostname: verifiedHostname,
          challenge: new URL(request.url).searchParams.get('challenge'),
        })
      : notFound();
  }

  const domain = hostname ? await findShortDomainByHostname(hostname) : null;
  const baseDomain = getBaseDomain();

  if (baseDomain && hostname && hostname !== baseDomain && !domain) {
    return notFound();
  }

  // Links enabled on the default domain are published on every registered
  // additional host as well. Domain-specific assignments remain available for
  // legacy links that are intentionally disabled on the default domain.
  const getDefaultLink = () => findLinkByDefaultDomain(slug);
  const defaultCacheKey = `link:${slug}`;
  let link = redis.enabled
    ? await redis.client.fetch(defaultCacheKey, getDefaultLink, 86400)
    : await getDefaultLink();

  if (!link && domain) {
    const getDomainLink = () => findLinkByDomain(slug, domain.id);
    const domainCacheKey = getLinkCacheKey(domain.hostname, slug);

    link = redis.enabled
      ? await redis.client.fetch(domainCacheKey, getDomainLink, 86400)
      : await getDomainLink();
  }

  if (!link) {
    return notFound();
  }

  const variables = await getLinkVariablesByNames(getLinkVariableNames(link.url));
  let destination = resolveLinkVariables(
    link.url,
    Object.fromEntries(variables.map(variable => [variable.name, variable.value])),
  );

  if (link.type === 'whatsapp-chat') {
    try {
      const unwrapped = unwrapWhatsAppChatUrl(destination);
      if (!unwrapped) return notFound();
      const wasUnwrapped = unwrapped !== destination;
      destination = unwrapped;
      const url = new URL(destination);
      const phone = url.searchParams.get('phone');
      if (phone?.startsWith('+') && !wasUnwrapped && !url.searchParams.has('token')) {
        url.searchParams.set('phone', phone.slice(1));
        destination = url.toString();
      }
    } catch {
      return notFound();
    }
  }

  // Validate the resolved destination before recording a click or redirecting.
  if (
    !isValidLinkUrl(destination, !!process.env.CLOUD_MODE) ||
    (isWhatsAppLink(link.type) &&
      !isValidWhatsAppUrl(link.type, destination, false, link.type === 'whatsapp-chat'))
  ) {
    return notFound();
  }

  const payload = {
    type: 'event',
    payload: {
      link: link.id,
      url: request.url,
      referrer: request.headers.get('referer') || undefined,
    },
  };

  const req = new Request(request.url, {
    method: 'POST',
    headers: request.headers,
    body: JSON.stringify(payload),
  });

  await POST(req);

  if (
    isWhatsAppLink(link.type) &&
    /Android|iPhone|iPad|iPod/i.test(request.headers.get('user-agent') || '')
  ) {
    const url = new URL(destination);
    const appUrl =
      link.type === 'whatsapp-group'
        ? `whatsapp://chat?code=${url.pathname.replaceAll('/', '')}`
        : `whatsapp://send${url.search}`;
    const escape = (value: string) =>
      value.replace(
        /[&<>"']/g,
        char =>
          ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;',
          })[char]!,
      );
    const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Abrir WhatsApp</title></head><body><main><p>Abriendo WhatsApp…</p><p><a id="app" href="${escape(appUrl)}">Abrir WhatsApp</a></p><p><a id="fallback" href="${escape(destination)}" rel="noreferrer">Continuar en WhatsApp</a></p></main><script>
      const app = document.getElementById('app');
      const fallback = document.getElementById('fallback');
      const timer = setTimeout(() => { if (!document.hidden && document.hasFocus()) location.href = fallback.href; }, 1800);
      document.addEventListener('visibilitychange', () => { if (document.hidden) clearTimeout(timer); });
      window.addEventListener('blur', () => clearTimeout(timer));
      location.href = app.href;
    </script></body></html>`;
    return new Response(html, {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        'Referrer-Policy': 'no-referrer',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy':
          "default-src 'none'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'",
      },
    });
  }

  const response = NextResponse.redirect(destination);
  if (isWhatsAppLink(link.type)) {
    response.headers.set('Cache-Control', 'no-store');
    response.headers.set('Referrer-Policy', 'no-referrer');
  }
  return response;
}
