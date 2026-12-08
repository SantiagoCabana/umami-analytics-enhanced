import { beforeEach, expect, test, vi } from 'vitest';
import { POST } from '@/app/api/send/route';
import { getLinkDomainVerificationHostname } from '@/lib/link-domain-verification';
import redis from '@/lib/redis';
import {
  findLinkByDefaultDomain,
  findLinkByDomain,
  findShortDomainByHostname,
  getLinkVariablesByNames,
} from '@/queries/prisma';
import { GET } from './route';

vi.mock('@/app/api/send/route', () => ({
  POST: vi.fn(),
}));

vi.mock('@/lib/link-domain-verification', () => ({
  getLinkDomainVerificationHostname: vi.fn(),
}));

vi.mock('@/lib/redis', () => ({
  default: {
    enabled: false,
    client: { fetch: vi.fn() },
  },
}));

vi.mock('@/queries/prisma', () => ({
  findLinkByDefaultDomain: vi.fn(),
  findLinkByDomain: vi.fn(),
  findShortDomainByHostname: vi.fn(),
  getLinkVariablesByNames: vi.fn(),
}));

const findLinkByDefaultDomainMock = vi.mocked(findLinkByDefaultDomain);
const findLinkByDomainMock = vi.mocked(findLinkByDomain);
const findShortDomainByHostnameMock = vi.mocked(findShortDomainByHostname);
const getLinkVariablesByNamesMock = vi.mocked(getLinkVariablesByNames);
const postMock = vi.mocked(POST);
const getLinkDomainVerificationHostnameMock = vi.mocked(getLinkDomainVerificationHostname);

const params = { params: Promise.resolve({ slug: 'abcdefgh' }) };
const verificationParams = { params: Promise.resolve({ slug: '_umami-domain-verification' }) };
const request = (hostname = 'url.practis.pe') =>
  new Request(`https://${hostname}/q/abcdefgh`, { headers: { host: hostname } });
const link = { id: 'link-1', url: 'https://destination.example.com' } as any;
const variable = (name: string) => `\${${name}}`;

beforeEach(() => {
  findLinkByDefaultDomainMock.mockReset();
  findLinkByDomainMock.mockReset();
  findShortDomainByHostnameMock.mockReset();
  getLinkVariablesByNamesMock.mockReset();
  getLinkVariablesByNamesMock.mockResolvedValue([]);
  postMock.mockReset();
  getLinkDomainVerificationHostnameMock.mockReset();
  redis.enabled = false;
  vi.stubEnv('BASE_DOMAIN', 'url.practis.pe');
});

test('redirects a default-domain link from a registered additional domain', async () => {
  findShortDomainByHostnameMock.mockResolvedValue({
    id: 'domain-1',
    hostname: 'go.example.com',
  } as any);
  findLinkByDefaultDomainMock.mockResolvedValue(link);

  const response = await GET(request('go.example.com'), params);

  expect(findLinkByDefaultDomainMock).toHaveBeenCalledWith('abcdefgh');
  expect(findLinkByDomainMock).not.toHaveBeenCalled();
  expect(response.headers.get('location')).toBe('https://destination.example.com/');
});

test('falls back to an explicitly assigned domain-only link', async () => {
  findShortDomainByHostnameMock.mockResolvedValue({
    id: 'domain-1',
    hostname: 'go.example.com',
  } as any);
  findLinkByDefaultDomainMock.mockResolvedValue(null);
  findLinkByDomainMock.mockResolvedValue(link);

  const response = await GET(request('go.example.com'), params);

  expect(findLinkByDefaultDomainMock).toHaveBeenCalledWith('abcdefgh');
  expect(findLinkByDomainMock).toHaveBeenCalledWith('abcdefgh', 'domain-1');
  expect(response.headers.get('location')).toBe('https://destination.example.com/');
});

test('resolves destination variables on each redirect', async () => {
  findShortDomainByHostnameMock.mockResolvedValue(null);
  findLinkByDefaultDomainMock.mockResolvedValue({
    ...link,
    url: `https://destination.example.com/?token=${variable('TOKEN')}`,
  });
  getLinkVariablesByNamesMock.mockResolvedValue([{ name: 'token', value: 'a&b c' }] as any);

  const response = await GET(request(), params);

  expect(getLinkVariablesByNamesMock).toHaveBeenCalledWith(['token']);
  expect(response.headers.get('location')).toBe('https://destination.example.com/?token=a%26b%20c');
});

test.each([
  ['whatsapp-chat', 'https://api.whatsapp.com/send?phone=51987654321&text=Hola'],
  ['whatsapp-group', 'https://chat.whatsapp.com/example123'],
])('WhatsApp %s redirects directly and records one click', async (type, url) => {
  findLinkByDefaultDomainMock.mockResolvedValue({ ...link, type, url });
  const response = await GET(request(), params);
  expect(response.status).toBe(307);
  expect(response.headers.get('location')).toBe(url);
  expect(postMock).toHaveBeenCalledOnce();
  expect(response.headers.get('cache-control')).toBe('no-store');
});

test.each([
  [
    'whatsapp-chat',
    'https://api.whatsapp.com/send?phone=51987654321&text=Hola',
    'whatsapp://send?phone=51987654321&text=Hola',
  ],
  ['whatsapp-group', 'https://chat.whatsapp.com/example123', 'whatsapp://chat?code=example123'],
])('mobile %s redirects directly to the app', async (type, url, appUrl) => {
  findLinkByDefaultDomainMock.mockResolvedValue({ ...link, type, url });
  const mobile = new Request('https://url.practis.pe/q/abcdefgh', {
    headers: { host: 'url.practis.pe', 'user-agent': 'Mozilla/5.0 (Linux; Android 14)' },
  });
  const response = await GET(mobile, params);
  expect(response.status).toBe(307);
  expect(response.headers.get('location')).toBe(appUrl);
  expect(response.headers.get('cache-control')).toBe('no-store');
  expect(postMock).toHaveBeenCalledOnce();
});

test('retains signed WhatsApp URL parameters on mobile', async () => {
  findLinkByDefaultDomainMock.mockResolvedValue({
    ...link,
    type: 'whatsapp-chat',
    url: 'https://api.whatsapp.com/send?phone=51987654321&token=signed.token&fbclid=abc',
  });
  const mobile = new Request('https://url.practis.pe/q/abcdefgh', {
    headers: { host: 'url.practis.pe', 'user-agent': 'Android' },
  });
  const response = await GET(mobile, params);
  expect(response.headers.get('location')).toBe(
    'whatsapp://send?phone=51987654321&token=signed.token&fbclid=abc',
  );
});

test('does not redirect a WhatsApp link to an unrelated host', async () => {
  findLinkByDefaultDomainMock.mockResolvedValue({ ...link, type: 'whatsapp-chat' });
  const response = await GET(request(), params);
  expect(response.status).toBe(404);
  expect(postMock).not.toHaveBeenCalled();
});

test('retains a WhatsApp URL from a variable and appends the message once', async () => {
  const base = 'https://api.whatsapp.com/send?phone=%2B51987654321&token=signed.token&fbclid=abc';
  findLinkByDefaultDomainMock.mockResolvedValue({
    ...link,
    type: 'whatsapp-chat',
    url: `https://api.whatsapp.com/send?phone=${variable('telefono')}&text=Hola`,
  });
  getLinkVariablesByNamesMock.mockResolvedValue([{ name: 'telefono', value: base }] as any);
  const response = await GET(request(), params);
  expect(response.status).toBe(307);
  expect(response.headers.get('location')).toBe(`${base}&text=Hola`);
});

test('preserves the original HTTPS redirect on mobile for a full URL variable', async () => {
  const base = 'https://api.whatsapp.com/send?phone=%2B51987654321&token=signed.token&fbclid=abc';
  findLinkByDefaultDomainMock.mockResolvedValue({
    ...link,
    type: 'whatsapp-chat',
    url: `${variable('telefono')}&text=Hola`,
  });
  getLinkVariablesByNamesMock.mockResolvedValue([{ name: 'telefono', value: base }] as any);
  const response = await GET(
    new Request('https://url.practis.pe/q/abcdefgh', {
      headers: { host: 'url.practis.pe', 'user-agent': 'Android' },
    }),
    params,
  );
  expect(response.headers.get('location')).toBe(`${base}&text=Hola`);
});

test.each([
  ['+51987654321', 307],
  ['51987654321', 307],
  ['evil.test', 404],
  ['', 404],
])('resolves and validates a WhatsApp phone variable: %s', async (phone, status) => {
  findLinkByDefaultDomainMock.mockResolvedValue({
    ...link,
    type: 'whatsapp-chat',
    url: `https://api.whatsapp.com/send?phone=${variable('telefono')}`,
  });
  getLinkVariablesByNamesMock.mockResolvedValue([{ name: 'telefono', value: phone }] as any);
  const response = await GET(request(), params);
  expect(response.status).toBe(status);
  if (status === 307) expect(response.headers.get('location')).toContain('phone=51987654321');
  else expect(postMock).not.toHaveBeenCalled();
});

test('keeps undefined destination variables literal', async () => {
  findShortDomainByHostnameMock.mockResolvedValue(null);
  findLinkByDefaultDomainMock.mockResolvedValue({
    ...link,
    url: `https://destination.example.com/?token=${variable('missing')}`,
  });

  const response = await GET(request(), params);

  expect(response.headers.get('location')).toBe(
    `https://destination.example.com/?token=${variable('missing')}`,
  );
});

test('returns the signed domain verification document before the domain is registered', async () => {
  getLinkDomainVerificationHostnameMock.mockReturnValue('go.example.com');

  const response = await GET(
    new Request('https://go.example.com/q/_umami-domain-verification?challenge=challenge-1', {
      headers: { host: 'go.example.com' },
    }),
    verificationParams,
  );

  await expect(response.json()).resolves.toEqual({
    hostname: 'go.example.com',
    challenge: 'challenge-1',
  });
  expect(findShortDomainByHostnameMock).not.toHaveBeenCalled();
  expect(findLinkByDomainMock).not.toHaveBeenCalled();
  expect(postMock).not.toHaveBeenCalled();
});

test('rejects an invalid domain verification challenge', async () => {
  getLinkDomainVerificationHostnameMock.mockReturnValue(null);

  const response = await GET(
    new Request('https://go.example.com/q/_umami-domain-verification', {
      headers: { host: 'go.example.com' },
    }),
    verificationParams,
  );

  expect(response.status).toBe(404);
});

test('redirects a link without custom domains from the default domain', async () => {
  findShortDomainByHostnameMock.mockResolvedValue(null);
  findLinkByDefaultDomainMock.mockResolvedValue(link);

  const response = await GET(request(), params);

  expect(findLinkByDefaultDomainMock).toHaveBeenCalledWith('abcdefgh');
  expect(findLinkByDomainMock).not.toHaveBeenCalled();
  expect(response.headers.get('location')).toBe('https://destination.example.com/');
});

test('does not resolve a default-domain link from an unregistered host', async () => {
  findShortDomainByHostnameMock.mockResolvedValue(null);
  findLinkByDefaultDomainMock.mockResolvedValue(link);

  const response = await GET(request('unknown.example.com'), params);

  expect(response.status).toBe(404);
  expect(findLinkByDefaultDomainMock).not.toHaveBeenCalled();
  expect(postMock).not.toHaveBeenCalled();
});

test('does not redirect a link disabled on the default domain', async () => {
  findShortDomainByHostnameMock.mockResolvedValue(null);
  findLinkByDefaultDomainMock.mockResolvedValue(null);

  const response = await GET(request(), params);

  expect(findLinkByDefaultDomainMock).toHaveBeenCalledWith('abcdefgh');
  expect(response.status).toBe(404);
  expect(postMock).not.toHaveBeenCalled();
});

test('does not redirect a link with no enabled domain', async () => {
  findShortDomainByHostnameMock.mockResolvedValue(null);
  findLinkByDefaultDomainMock.mockResolvedValue(null);

  const response = await GET(request(), params);

  expect(response.status).toBe(404);
  expect(postMock).not.toHaveBeenCalled();
});

test.each(['foo', 'javascript:alert(1)', variable('missing')])(
  'rejects invalid resolved destination %s without a click',
  async url => {
    findLinkByDefaultDomainMock.mockResolvedValue({ ...link, url });

    const response = await GET(request(), params);

    expect(response.status).toBe(404);
    expect(postMock).not.toHaveBeenCalled();
  },
);

test('validates an initial variable after resolving it and records the click', async () => {
  findLinkByDefaultDomainMock.mockResolvedValue({
    ...link,
    url: `${variable('destination')}/path`,
  });
  getLinkVariablesByNamesMock.mockResolvedValue([
    { name: 'destination', value: 'https://example.com' },
  ] as any);

  const response = await GET(request(), params);

  expect(response.headers.get('location')).toBe('https://example.com/path');
  expect(postMock).toHaveBeenCalledTimes(1);
});
