import { expect, test, vi } from 'vitest';
import { render, screen } from '@/test/render';
import { LinkEditButton } from './LinkEditButton';

vi.mock('@/components/hooks', async () => ({
  useMessages: (await import('@/components/hooks/useMessages')).useMessages,
  useNavigation: () => ({ renderUrl: (url: string) => url }),
}));
vi.mock('@/components/input/DialogButton', () => ({
  DialogButton: ({ children }: any) => <div>{children({ close: () => {} })}</div>,
}));
vi.mock('./LinkEditForm', () => ({
  LinkEditForm: ({ linkId, whatsapp, onClose }: any) => (
    <div>{`${linkId}:${whatsapp}:${typeof onClose}`}</div>
  ),
}));

test('edits WhatsApp in a dialog instead of navigating away', () => {
  render(<LinkEditButton linkId="link-1" whatsapp />);
  expect(screen.getByText('link-1:true:function')).toBeInTheDocument();
  expect(screen.queryByRole('link')).not.toBeInTheDocument();
});
