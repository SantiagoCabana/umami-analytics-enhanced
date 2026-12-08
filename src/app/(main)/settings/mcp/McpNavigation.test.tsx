import { expect, test, vi } from 'vitest';
import { render, screen } from '@/test/render';
import { SettingsNav } from '../SettingsNav';

const state = vi.hoisted(() => ({ enabled: true }));
vi.mock('@/components/hooks', async importOriginal => ({
  ...(await importOriginal<typeof import('@/components/hooks')>()),
  useConfig: () => ({ cloudMode: false, mcpEnabled: state.enabled }),
  useNavigation: () => ({ pathname: '/settings/mcp', renderUrl: (url: string) => url }),
}));

test('settings navigation links to MCP', () => {
  render(<SettingsNav />);
  expect(screen.getByRole('button', { name: 'MCP' })).toHaveAttribute('href', '/settings/mcp');
});

test('settings navigation hides MCP when disabled', () => {
  state.enabled = false;
  render(<SettingsNav />);
  expect(screen.queryByRole('button', { name: 'MCP' })).not.toBeInTheDocument();
  state.enabled = true;
});
