import { fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, expect, test, vi } from 'vitest';
import { render, screen } from '@/test/render';
import { LinkEditForm } from './LinkEditForm';

const { mutateAsync, state } = vi.hoisted(() => ({
  mutateAsync: vi.fn().mockResolvedValue({}),
  state: { link: null as any, variableValue: '51987654321' },
}));
vi.mock('@/components/hooks', async () => ({
  useMessages: (await import('@/components/hooks/useMessages')).useMessages,
  useApi: () => ({
    get: vi.fn(),
    useQuery: () => ({ data: { linkDomains: ['uno.example', 'dos.example'] } }),
  }),
  useConfig: () => ({}),
  useLinkQuery: () => ({ data: state.link }),
  useLinkVariablesQuery: () => ({
    data: [{ id: 'v1', name: 'telefono', value: state.variableValue }],
  }),
}));
vi.mock('@/components/hooks/queries/useUpdateQuery', () => ({
  useUpdateQuery: () => ({ mutateAsync, touch: vi.fn(), toast: vi.fn() }),
}));

beforeAll(() => {
  if (!Element.prototype.getAnimations) Element.prototype.getAnimations = () => [];
});

test('does not offer a variable containing only a phone number', async () => {
  render(<LinkEditForm whatsapp />);
  await userEvent.click(screen.getByRole('button', { name: 'Variables' }));
  await userEvent.click(screen.getByRole('combobox', { name: 'Variable de número' }));
  expect(screen.queryByRole('option', { name: 'telefono' })).not.toBeInTheDocument();
});

test.each([
  'https://evil.example/send?phone=51987654321',
  'https://api.whatsapp.com/send?phone=invalid',
  'https://api.whatsapp.com/send?phone=51987654321&phone=51912345678',
])('does not offer an invalid WhatsApp URL variable', async value => {
  state.variableValue = value;
  const { unmount } = render(<LinkEditForm whatsapp />);
  await userEvent.click(screen.getByRole('button', { name: 'Variables' }));
  await userEvent.click(screen.getByRole('combobox', { name: 'Variable de número' }));
  expect(screen.queryByRole('option', { name: 'telefono' })).not.toBeInTheDocument();
  unmount();
  state.variableValue = '51987654321';
});

test('creates a chat using a full URL variable directly', async () => {
  state.variableValue = 'https://api.whatsapp.com/send?phone=51987654321&token=signed&fbclid=abc';
  mutateAsync.mockClear();
  const { unmount } = render(<LinkEditForm whatsapp />);
  await userEvent.click(screen.getByRole('button', { name: 'Variables' }));
  await userEvent.click(screen.getByRole('combobox', { name: 'Variable de número' }));
  await userEvent.click(await screen.findByRole('option', { name: 'telefono' }));
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Chat' } });
  fireEvent.change(screen.getByLabelText('Mensaje Personalizado'), {
    target: { value: 'Hola mundo' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() =>
    expect(mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({ url: '${telefono}&text=Hola%20mundo' }),
      expect.anything(),
    ),
  );
  unmount();
  state.variableValue = '51987654321';
});

test('edits a legacy variable URL and preserves its exact template', async () => {
  state.variableValue = 'https://api.whatsapp.com/send?phone=51987654321&token=signed';
  state.link = {
    type: 'whatsapp-chat',
    name: 'Chat',
    slug: 'abcdefgh',
    url: '${telefono}&text=Hola+amigo',
    isDefaultDomainEnabled: true,
    domains: [],
  };
  mutateAsync.mockClear();
  const { unmount } = render(<LinkEditForm linkId="id-1" whatsapp />);
  expect(screen.getByLabelText('Mensaje Personalizado')).toHaveValue('Hola amigo');
  expect(screen.getByRole('combobox', { name: 'Variable de número' })).toHaveTextContent(
    'telefono',
  );
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() =>
    expect(mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({ url: '${telefono}&text=Hola+amigo' }),
      expect.anything(),
    ),
  );
  unmount();
  state.variableValue = '51987654321';
  state.link = null;
});

test.each(['+51', '51'])('detects a typed prefix %s without displaying validation early', value => {
  render(<LinkEditForm whatsapp />);
  fireEvent.change(screen.getByLabelText('Nro. de WhatsApp'), { target: { value } });
  expect(screen.getByRole('combobox', { name: 'Prefijo de país' })).toHaveTextContent('🇵🇪');
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

test('creates a group link without exposing the destination in the form output', async () => {
  render(<LinkEditForm whatsapp />);
  await userEvent.click(screen.getByRole('combobox', { name: 'Tipo de enlace' }));
  await userEvent.click(await screen.findByRole('option', { name: 'Grupo de WhatsApp' }));
  expect(screen.queryByLabelText('Nro. de WhatsApp')).not.toBeInTheDocument();
  expect(screen.queryByLabelText('Mensaje Personalizado')).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Grupo' } });
  fireEvent.change(screen.getByLabelText('Invitación del grupo'), {
    target: { value: 'https://chat.whatsapp.com/abc123' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() =>
    expect(mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'whatsapp-group',
        url: 'https://chat.whatsapp.com/abc123',
      }),
      expect.anything(),
    ),
  );
});

test('creates a chat with optional variables safely encoded', async () => {
  mutateAsync.mockClear();
  render(<LinkEditForm whatsapp />);
  const domainButton = screen.getByRole('button', { name: 'https://localhost' });
  expect(domainButton).toHaveClass('min-w-0');
  expect(domainButton.firstElementChild).toHaveStyle({ minWidth: '0', overflow: 'hidden' });
  expect(screen.queryByLabelText('Invitación del grupo')).not.toBeInTheDocument();
  expect(screen.queryByDisplayValue(/uno\.example\/q\//)).not.toBeInTheDocument();
  expect(screen.queryByDisplayValue(/dos\.example\/q\//)).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Chat' } });
  fireEvent.change(screen.getByLabelText('Nro. de WhatsApp'), {
    target: { value: '51987654321' },
  });
  expect(screen.getByLabelText('Mensaje Personalizado').tagName).toBe('TEXTAREA');
  expect(screen.getByLabelText('Mensaje Personalizado')).toHaveStyle({
    height: '120px',
    maxHeight: '120px',
    lineHeight: '24px',
    overflowY: 'auto',
  });
  expect(screen.getByLabelText('Mensaje Personalizado')).toHaveAttribute('rows', '4');
  fireEvent.change(screen.getByLabelText('Mensaje Personalizado'), {
    target: { value: `Hola \${nombre}\n& amigos` },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() =>
    expect(mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'whatsapp-chat',
        url: `https://api.whatsapp.com/send?phone=51987654321&text=Hola%20\${nombre}%0A%26%20amigos`,
      }),
      expect.anything(),
    ),
  );
});

test('inserts and replaces the selected country prefix without losing the number', async () => {
  render(<LinkEditForm whatsapp />);
  await userEvent.click(screen.getByRole('combobox', { name: 'Prefijo de país' }));
  await userEvent.click(await screen.findByRole('option', { name: /Perú \+51/ }));
  expect(screen.getByRole('combobox', { name: 'Prefijo de país' })).toHaveTextContent('🇵🇪');
  expect(screen.getByRole('combobox', { name: 'Prefijo de país' })).not.toHaveTextContent('+51');
  expect(screen.queryByRole('option', { name: /Perú \+51/ })).not.toBeInTheDocument();
  const phone = screen.getByLabelText('Nro. de WhatsApp');
  expect(phone).toHaveValue('51');
  fireEvent.change(phone, { target: { value: '51987654321' } });
  await userEvent.click(screen.getByRole('combobox', { name: 'Prefijo de país' }));
  await userEvent.click(await screen.findByRole('option', { name: /Colombia \+57/ }));
  expect(phone).toHaveValue('57987654321');
});

test('does not duplicate the prefix when a complete number was entered first', async () => {
  render(<LinkEditForm whatsapp />);
  const phone = screen.getByLabelText('Nro. de WhatsApp');
  fireEvent.change(phone, { target: { value: '51987654321' } });
  await userEvent.click(screen.getByRole('combobox', { name: 'Prefijo de país' }));
  await userEvent.click(await screen.findByRole('option', { name: /Perú \+51/ }));
  expect(phone).toHaveValue('51987654321');
});

test.each(['+51987654321', '51987654321'])(
  'detects the country and stores %s without a plus',
  async value => {
    mutateAsync.mockClear();
    render(<LinkEditForm whatsapp />);
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Chat' } });
    fireEvent.change(screen.getByLabelText('Nro. de WhatsApp'), { target: { value } });
    expect(screen.getByRole('combobox', { name: 'Prefijo de país' })).toHaveTextContent('🇵🇪');
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(mutateAsync).toHaveBeenCalledWith(
        expect.objectContaining({ url: 'https://api.whatsapp.com/send?phone=51987654321' }),
        expect.anything(),
      ),
    );
  },
);
