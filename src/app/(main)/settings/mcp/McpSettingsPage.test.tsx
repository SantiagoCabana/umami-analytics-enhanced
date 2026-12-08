import { fireEvent, waitFor } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { render, screen } from '@/test/render';
import { McpSettingsPage } from './McpSettingsPage';

const state = vi.hoisted(() => ({
  enabled: true,
  queryEnabled: false,
  hasError: false,
  regenerate: vi.fn(),
  refetch: vi.fn(),
}));
vi.mock('@/store/app', () => ({ useApp: (selector: any) => selector({ user: { id: 'user-1' } }) }));
vi.mock('@/components/hooks', async importOriginal => ({
  ...(await importOriginal<typeof import('@/components/hooks')>()),
  useConfig: () => ({ cloudMode: false, mcpEnabled: state.enabled }),
  useApi: () => ({
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    useQuery: ({ enabled }: { enabled: boolean }) => {
      state.queryEnabled = enabled;
      return {
        data: { key: `umami_${'a'.repeat(32)}` },
        isError: state.hasError,
        refetch: state.refetch,
      };
    },
    useMutation: () => ({ mutateAsync: state.regenerate, isPending: false, isError: false }),
  }),
}));

test('displays the private URL and explains its security', async () => {
  render(<McpSettingsPage />);
  await waitFor(() =>
    expect(screen.getByLabelText('URL del servidor MCP')).toHaveValue(
      `http://localhost:3000/mcp/umami_${'a'.repeat(32)}`,
    ),
  );
  expect(screen.getByText(/contiene una clave secreta/)).toBeInTheDocument();
  expect(screen.getByText(/cambia tu rol/)).toBeInTheDocument();
});

test('regenerates only after confirmation', async () => {
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  state.regenerate.mockResolvedValue({});
  render(<McpSettingsPage />);
  fireEvent.click(await screen.findByRole('button', { name: 'Regenerar enlace' }));
  await waitFor(() => expect(state.refetch).toHaveBeenCalled());
  expect(state.regenerate).toHaveBeenCalledOnce();
  vi.restoreAllMocks();
});

test('does not show the page or query the key if MCP is disabled', () => {
  state.enabled = false;
  const { unmount } = render(<McpSettingsPage />);
  expect(screen.queryByLabelText('URL del servidor MCP')).not.toBeInTheDocument();
  expect(state.queryEnabled).toBe(false);
  unmount();
  state.enabled = true;
});

test('reports key lookup errors with retry', () => {
  state.hasError = true;
  const { unmount } = render(<McpSettingsPage />);
  expect(screen.getByText(/No se pudo obtener tu enlace MCP/)).toHaveAttribute('role', 'alert');
  expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
  unmount();
  state.hasError = false;
});
