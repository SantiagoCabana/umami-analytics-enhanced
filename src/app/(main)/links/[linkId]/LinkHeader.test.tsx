import { expect, test, vi } from 'vitest';
import { render, screen } from '@/test/render';
import { LinkHeader } from './LinkHeader';

vi.mock('@/components/hooks', async () => ({
  useMessages: (await import('@/components/hooks/useMessages')).useMessages,
  useNavigation: () => ({ renderUrl: (url: string) => url }),
  useLocale: () => ({ dir: 'ltr' }),
  useSlug: () => ({ getSlugUrl: (slug: string) => `/q/${slug}` }),
  useLink: () => ({
    id: 'link-1',
    name: 'WhatsApp',
    type: 'whatsapp-chat',
    domains: [],
    slug: 'example',
    isDefaultDomainEnabled: true,
  }),
}));
vi.mock('@/components/input/DialogButton', () => ({
  DialogButton: ({ children }: any) => <div>{children({ close: () => {} })}</div>,
}));
vi.mock('../LinkEditForm', () => ({
  LinkEditForm: ({ linkId, whatsapp }: any) => <div>{`edit:${linkId}:${whatsapp}`}</div>,
}));

test('edits WhatsApp details without navigating to the links section', () => {
  render(<LinkHeader whatsapp />);
  expect(screen.getByText('edit:link-1:true')).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: /edit/i })).not.toBeInTheDocument();
});
