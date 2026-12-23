import { fireEvent, render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { SessionReplaysDataTable } from './SessionReplaysDataTable';

const { capturedKeys } = vi.hoisted(() => ({ capturedKeys: [] as any[] }));
const rows = [
  { id: 'later', startedAt: '2026-12-18T14:00:00Z', createdAt: '2026-12-18T15:00:00Z' },
  { id: 'earlier', startedAt: '2026-12-18T08:00:00Z', createdAt: '2026-12-18T16:30:00Z' },
  { id: 'other', startedAt: '2026-12-19T08:00:00Z', createdAt: null },
];

vi.mock('@/components/hooks', () => ({
  useApi: () => ({
    get: vi.fn(),
    useQuery: ({ queryKey }) => {
      if (queryKey[0] === 'session-replay-day-playback') {
        capturedKeys.push(queryKey);
        return { data: [{ type: 2 }] };
      }
      return { data: { data: rows, count: 3 } };
    },
  }),
  useDateParameters: () => ({}),
  useMessages: () => ({
    t: value => value,
    labels: {
      date: 'Date',
      replays: 'Replays',
      play: 'Play',
      duration: 'Duration',
      actions: 'Actions',
      updated: 'Updated',
      close: 'Close',
      replay: 'Replay',
    },
  }),
  useMobile: () => ({ isMobile: false }),
  useTimezone: () => ({
    formatTimezoneDate: (value, format) =>
      format === 'HH:mm:ss' ? value.slice(11, 19) : value.slice(0, 10),
  }),
}));
vi.mock('@/components/common/DataGrid', () => ({
  DataGrid: ({ query, children }) => children(query.data),
}));
vi.mock('./SessionReplaysTable', () => ({
  SessionReplaysTable: ({ data, onPlay }) => (
    <div>{data.map(row => row.id).join(',')}<button onClick={() => onPlay(data[0].id)}>Open individual</button></div>
  ),
  formatDuration: () => '00:00:00',
}));
vi.mock('../replays/[replayId]/ReplayPlayback', () => ({
  ReplayPlayback: ({ replayId, onClose }) => (
    <div>Playing {replayId}<button onClick={onClose}>Close player</button></div>
  ),
}));
vi.mock('../replays/[replayId]/ReplayPlayer', () => ({
  ReplayPlayer: () => <div>Day player</div>,
}));
vi.mock('@/components/common/LoadingPanel', () => ({
  LoadingPanel: ({ children }) => <>{children}</>,
}));

test('groups recordings by date and plays each day chronologically', () => {
  const { rerender } = render(
    <SessionReplaysDataTable websiteId="site" sessionId="session" byDay={false} />,
  );
  expect(screen.getByText('other,later,earlier')).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: '18-12-2026' })).not.toBeInTheDocument();
  rerender(<SessionReplaysDataTable websiteId="site" sessionId="session" byDay />);
  expect(screen.getAllByRole('row')).toHaveLength(3);
  const header = screen.getByRole('columnheader', { name: 'Date' }).closest('thead');
  const row = screen.getAllByRole('row')[1];
  expect(row.style.gridTemplateColumns).toBe(header?.style.getPropertyValue('--grid-cols'));
  expect(screen.getAllByRole('columnheader').map(cell => cell.textContent)).toEqual([
    '',
    'Date',
    'Updated',
    'Duration',
    'Actions',
    'Replays',
  ]);
  expect(screen.getByText('16:30:00')).toBeInTheDocument();
  expect(screen.getByText('—')).toBeInTheDocument();
  expect(row.querySelectorAll('.justify-end')).toHaveLength(0);
  fireEvent.click(screen.getByRole('button', { name: 'Play 2026-12-18' }));
  expect(capturedKeys.at(-1)?.[3]).toEqual(['earlier', 'later']);
  expect(screen.getByRole('dialog', { name: 'Replay · 18-12-2026' })).toBeInTheDocument();
  expect(screen.getByText('Day player')).toBeInTheDocument();
  expect(screen.queryByText('Playing earlier')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

test('individual replay closes through the player without a visible duplicate title', () => {
  render(<SessionReplaysDataTable websiteId="site" sessionId="session" byDay={false} />);
  fireEvent.click(screen.getByRole('button', { name: 'Open individual' }));
  expect(screen.getByRole('dialog', { name: 'Replay' })).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Replay' })).toHaveClass('sr-only');
  fireEvent.click(screen.getByRole('button', { name: 'Close player' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});
