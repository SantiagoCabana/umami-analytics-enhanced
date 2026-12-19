import { expect, test, vi } from 'vitest';
import { render, screen } from '@/test/render';
import { SessionProfile } from './SessionProfile';

const mockUseConfig = vi.fn();
const mockUseWebsiteSessionQuery = vi.fn();
const mockUseSessionDataQuery = vi.fn((_websiteId: string, _sessionId: string) => ({
  data: [] as any[],
}));

vi.mock('@/components/hooks', async () => {
  const actual = await vi.importActual<typeof import('@/components/hooks')>('@/components/hooks');

  return {
    ...actual,
    useConfig: () => mockUseConfig(),
    useMessages: () => ({
      t: (value: string) => value,
      labels: {
        activity: 'Activity',
        properties: 'Properties',
        replays: 'Replays',
        name: 'Nombre',
        copy: 'Copiar',
        replaysByDay: 'Por día',
        replaysByRecording: 'Por repetición',
      },
    }),
    useMobile: () => ({ isMobile: false }),
    useSessionDataQuery: (...args: [string, string]) => mockUseSessionDataQuery(...args),
    useWebsiteSessionQuery: () => mockUseWebsiteSessionQuery(),
  };
});

test('shows copyable name and session ID', async () => {
  mockUseWebsiteSessionQuery.mockReturnValue(createSessionQueryResult(false));
  mockUseSessionDataQuery.mockReturnValue({
    data: [
      { dataKey: 'roles', dataType: 1, stringValue: 'Administrador' },
      { dataKey: 'name', dataType: 1, stringValue: 'Ana Pérez' },
    ],
  });
  const { user } = render(<SessionProfile websiteId="website-1" sessionId="session-1" />);
  expect(screen.getByText('Ana Pérez')).toBeInTheDocument();
  expect(screen.getByText('session-1')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Copiar Nombre' }));
  expect(await navigator.clipboard.readText()).toBe('Ana Pérez');
  await user.click(screen.getByRole('button', { name: 'Copiar ID' }));
  expect(await navigator.clipboard.readText()).toBe('session-1');
  expect(screen.queryByText('Administrador')).not.toBeInTheDocument();
  expect(mockUseSessionDataQuery).toHaveBeenCalledWith('website-1', 'session-1');
  mockUseSessionDataQuery.mockReturnValue({ data: [] });
});

test.each([
  { properties: [] },
  { properties: [{ dataKey: 'name', dataType: 1, stringValue: '   ' }] },
  { properties: [{ dataKey: 'name', dataType: 2, stringValue: '42' }] },
])('keeps the ID visible without a valid name', ({ properties }) => {
  mockUseWebsiteSessionQuery.mockReturnValue(createSessionQueryResult(false));
  mockUseSessionDataQuery.mockReturnValue({ data: properties });
  render(<SessionProfile websiteId="website-1" sessionId="session-1" />);
  expect(screen.getByText('session-1')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Copiar Nombre' })).not.toBeInTheDocument();
  expect(screen.queryByText('42')).not.toBeInTheDocument();
  mockUseSessionDataQuery.mockReturnValue({ data: [] });
});

vi.mock('@/components/common/Avatar', () => ({
  Avatar: () => <div>Avatar</div>,
}));

vi.mock('@/components/common/LoadingPanel', () => ({
  LoadingPanel: ({ children, data }: { children: React.ReactNode; data: unknown }) =>
    data ? <div>{children}</div> : null,
}));

vi.mock('./SessionActivity', () => ({
  SessionActivity: () => <div>SessionActivity</div>,
}));

vi.mock('./SessionDeleteButton', () => ({
  SessionDeleteButton: () => <div data-test="session-delete-button" />,
}));

vi.mock('./SessionData', () => ({
  SessionData: () => <div>SessionData</div>,
}));

vi.mock('./SessionInfo', () => ({
  SessionInfo: () => <div>SessionInfo</div>,
}));

vi.mock('./SessionReplaysDataTable', () => ({
  SessionReplaysDataTable: ({ byDay }: { byDay: boolean }) => (
    <div>{byDay ? 'Vista diaria' : 'Vista individual'}</div>
  ),
}));

test('defaults to daily replays and can switch to recordings', async () => {
  mockUseWebsiteSessionQuery.mockReturnValue(createSessionQueryResult(false));
  const { user } = render(<SessionProfile websiteId="website-1" sessionId="session-1" />);
  await user.click(screen.getByRole('tab', { name: 'Replays' }));
  const toggle = screen.getByRole('switch', { name: 'Por día' });
  expect(toggle).toHaveAttribute('aria-checked', 'true');
  expect(screen.getByText('Vista diaria')).toBeInTheDocument();
  await user.click(toggle);
  expect(toggle).toHaveAttribute('aria-checked', 'false');
  expect(screen.getByText('Vista individual')).toBeInTheDocument();
});

test('opens replays for a session without analytics event dates', async () => {
  const result = createSessionQueryResult(false);
  mockUseWebsiteSessionQuery.mockReturnValue({
    ...result,
    data: { ...result.data, firstAt: null, lastAt: null },
  });
  const { user } = render(<SessionProfile websiteId="website-1" sessionId="session-1" />);
  expect(screen.getByText('session-1')).toBeInTheDocument();
  expect(screen.queryByText('SessionActivity')).not.toBeInTheDocument();
  await user.click(screen.getByRole('tab', { name: 'Replays' }));
  expect(screen.getByText('Vista diaria')).toBeInTheDocument();
});

vi.mock('./SessionStats', () => ({
  SessionStats: () => <div>SessionStats</div>,
}));

function createSessionQueryResult(canDelete: boolean) {
  return {
    data: {
      id: 'session-1',
      canDelete,
      firstAt: new Date('2026-07-24T00:00:00.000Z'),
      lastAt: new Date('2026-07-24T00:05:00.000Z'),
      distinctId: 'distinct-1',
    },
    isLoading: false,
    error: undefined,
  };
}

test('hides the delete button on share routes', () => {
  mockUseConfig.mockReturnValue({ sessionDeletionEnabled: true });
  mockUseWebsiteSessionQuery.mockReturnValue(createSessionQueryResult(true));

  render(<SessionProfile websiteId="website-1" sessionId="session-1" onClose={() => null} />, {
    route: '/share/slug/sessions?session=session-1',
  });

  expect(screen.queryByTestId('session-delete-button')).not.toBeInTheDocument();
});

test('shows the delete button on regular website routes when deletion is allowed', () => {
  mockUseConfig.mockReturnValue({ sessionDeletionEnabled: true });
  mockUseWebsiteSessionQuery.mockReturnValue(createSessionQueryResult(true));

  render(<SessionProfile websiteId="website-1" sessionId="session-1" onClose={() => null} />, {
    route: '/websites/website-1/sessions?session=session-1',
  });

  expect(screen.getByTestId('session-delete-button')).toBeInTheDocument();
});
