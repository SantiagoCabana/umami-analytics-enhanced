import { expect, test } from 'vitest';
import { resolveLinkVariables } from './link-variables';
import {
  buildWhatsAppChatUrl,
  isValidWhatsAppUrl,
  parseWhatsAppVariableUrl,
  unwrapWhatsAppChatUrl,
} from './whatsapp-link';

test('builds a chat URL with correctly encoded static text and variables', () => {
  const url = buildWhatsAppChatUrl('51987654321', `Hola & \${nombre} #1`);
  expect(url).toBe(
    `https://api.whatsapp.com/send?phone=51987654321&text=Hola%20%26%20\${nombre}%20%231`,
  );
  if (!url) throw new Error('Missing URL');
  const resolved = resolveLinkVariables(url, { nombre: 'Ana & José' });
  expect(new URL(resolved).searchParams.get('text')).toBe('Hola & Ana & José #1');
  expect(isValidWhatsAppUrl('whatsapp-chat', resolved)).toBe(true);
});

test('validates telephone and group destinations without accepting fake hosts', () => {
  expect(buildWhatsAppChatUrl('+51 987654321', '')).toBeNull();
  expect(isValidWhatsAppUrl('whatsapp-group', 'https://chat.whatsapp.com/abc123')).toBe(true);
  expect(isValidWhatsAppUrl('whatsapp-group', 'https://chat.whatsapp.com.evil.test/abc123')).toBe(
    false,
  );
  expect(isValidWhatsAppUrl('whatsapp-group', `https://chat.whatsapp.com/\${grupo}`)).toBe(false);
  expect(
    isValidWhatsAppUrl(
      'whatsapp-chat',
      'https://api.whatsapp.com/send?phone=51987654321&phone=51912345678',
    ),
  ).toBe(false);
});

test('accepts an optional leading plus for chat numbers', () => {
  expect(buildWhatsAppChatUrl('+51987654321', '')).toBe(
    'https://api.whatsapp.com/send?phone=51987654321',
  );
});

test('accepts a phone template only before resolution', () => {
  const url = buildWhatsAppChatUrl(`\${telefono}`, '')!;
  expect(isValidWhatsAppUrl('whatsapp-chat', url, true)).toBe(true);
  expect(isValidWhatsAppUrl('whatsapp-chat', url)).toBe(false);
  expect(
    isValidWhatsAppUrl('whatsapp-chat', resolveLinkVariables(url, { telefono: '51987654321' })),
  ).toBe(true);
  expect(
    isValidWhatsAppUrl('whatsapp-chat', resolveLinkVariables(url, { telefono: 'evil.test' })),
  ).toBe(false);
});

test('uses a full WhatsApp URL from a variable without modifying its signed parameters', () => {
  const base =
    'https://api.whatsapp.com/send?phone=%2B51987654321&token=example.signature&fbclid=abc';
  const template = buildWhatsAppChatUrl(`\${telefono}`, 'Hola & mundo')!;
  const resolved = resolveLinkVariables(template, { telefono: base });
  expect(unwrapWhatsAppChatUrl(resolved)).toBe(`${base}&text=Hola%20%26%20mundo`);
  expect(
    unwrapWhatsAppChatUrl(resolveLinkVariables(template, { telefono: `${base}&text=Original` })),
  ).toBe(`${base}&text=Original`);
  expect(
    unwrapWhatsAppChatUrl(
      resolveLinkVariables(template, { telefono: 'https://evil.example/send?phone=51987654321' }),
    ),
  ).toBeNull();
});

test('stores a complete URL variable directly and parses existing messages', () => {
  const base = 'https://api.whatsapp.com/send?phone=51987654321&token=signature&fbclid=abc';
  const template = buildWhatsAppChatUrl(`\${telefono}`, 'Hola & José', base)!;
  expect(template).toBe(`\${telefono}&text=Hola%20%26%20Jos%C3%A9`);
  expect(parseWhatsAppVariableUrl(template)).toEqual({
    phone: `\${telefono}`,
    message: 'Hola & José',
  });
  expect(resolveLinkVariables(template, { telefono: base })).toBe(
    `${base}&text=Hola%20%26%20Jos%C3%A9`,
  );
  expect(isValidWhatsAppUrl('whatsapp-chat', template, true)).toBe(true);
});
