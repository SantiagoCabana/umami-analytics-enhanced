import { expect, test, vi } from 'vitest';
import { getLinkVariablesByNames } from '@/queries/prisma/linkVariable';
import { isValidWhatsAppDestination } from './whatsapp-link-server';

vi.mock('@/queries/prisma/linkVariable', () => ({ getLinkVariablesByNames: vi.fn() }));

test('validates the resolved destination without changing its secret parameters', async () => {
  vi.mocked(getLinkVariablesByNames).mockResolvedValueOnce([
    { name: 'contacto', value: 'https://api.whatsapp.com/send?phone=51987654321&token=signature' },
  ] as never);
  expect(await isValidWhatsAppDestination('whatsapp-chat', '${contacto}&text=Hola')).toBe(true);
});

test('rejects variables pointing outside WhatsApp or without a valid number', async () => {
  for (const value of [
    'https://evil.example/send?phone=51987654321',
    'https://api.whatsapp.com/send?phone=invalid',
  ]) {
    vi.mocked(getLinkVariablesByNames).mockResolvedValueOnce([
      { name: 'contacto', value },
    ] as never);
    expect(await isValidWhatsAppDestination('whatsapp-chat', '${contacto}&text=Hola')).toBe(false);
  }
});
