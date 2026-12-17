import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import { WebsiteReplaySettings } from './WebsiteReplaySettings';

const { website, mutateAsync, toast } = vi.hoisted(() => ({
  website: { replayConfig: {} as any },
  mutateAsync: vi.fn(),
  toast: vi.fn(),
}));

vi.mock('@umami/react-zen', () => ({
  Button: ({ children, onPress }: any) => <button onClick={onPress}>{children}</button>,
  Column: ({ children }: any) => <div>{children}</div>,
  Row: ({ children }: any) => <div>{children}</div>,
  Label: ({ children }: any) => <div>{children}</div>,
  Text: ({ children }: any) => <div>{children}</div>,
  ListItem: ({ children, id }: any) => <option value={id}>{children}</option>,
  Select: ({ label, value, onChange, children }: any) => (
    <label>
      {label}
      <select value={value} onChange={e => onChange(e.target.value)}>
        {children}
      </select>
    </label>
  ),
  Switch: ({ children, isSelected, onChange }: any) => (
    <label>
      <input type="checkbox" checked={isSelected} onChange={e => onChange(e.target.checked)} />
      {children}
    </label>
  ),
  Slider: () => null,
  TextField: () => null,
  Loading: () => null,
}));
vi.mock('@/components/common/EmptyPlaceholder', () => ({ EmptyPlaceholder: () => null }));
vi.mock('@/components/icons', () => ({ Video: () => null }));
vi.mock('@/components/hooks', () => ({
  useWebsite: () => website,
  useSubscription: () => ({ hasFeature: () => true, cloudMode: false, isLoading: false }),
  useUpdateQuery: () => ({ mutateAsync, touch: vi.fn(), toast, isPending: false }),
  useMessages: () => ({
    t: (key: string, values?: { count: number }) => (values ? `${values.count} minutes` : key),
    labels: {
      replays: 'Replays',
      sampleRate: 'Sample rate',
      autoActivity: 'Automatic activity',
      maxDuration: 'Maximum duration',
      maxFragmentDuration: 'Maximum fragment duration',
      durationMinutes: 'minutes',
    },
    messages: { autoActivityDescription: 'Four minutes of inactivity', error: 'Error' },
  }),
}));

beforeEach(() => {
  website.replayConfig = { replayEnabled: true };
  mutateAsync.mockReset().mockResolvedValue(undefined);
  toast.mockReset();
});

test('failed automatic mode save rolls back and reports the error', async () => {
  mutateAsync.mockRejectedValue(new Error('Save failed'));
  render(<WebsiteReplaySettings websiteId="site" />);
  fireEvent.click(screen.getByLabelText('Automatic activity'));
  await waitFor(() => expect(screen.getByLabelText('Automatic activity')).not.toBeChecked());
  expect(toast).toHaveBeenCalledWith('Error', { variant: 'error' });
});

test('automatic mode recommends 20 minutes without a configured duration', async () => {
  render(<WebsiteReplaySettings websiteId="site" />);
  fireEvent.click(screen.getByLabelText('Automatic activity'));
  expect(screen.getByLabelText('Maximum fragment duration')).toHaveValue('1200000');
  expect(screen.getByText('Four minutes of inactivity')).toBeInTheDocument();
  await waitFor(() =>
    expect(mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        replayConfig: expect.objectContaining({ autoActivity: true, maxDuration: 1200000 }),
      }),
      expect.anything(),
    ),
  );
});

test('automatic mode preserves an existing duration and retains the selector', async () => {
  website.replayConfig.maxDuration = 600000;
  render(<WebsiteReplaySettings websiteId="site" />);
  fireEvent.click(screen.getByLabelText('Automatic activity'));
  expect(screen.getByLabelText('Maximum fragment duration')).toHaveValue('600000');
  expect(screen.getAllByRole('option')).toHaveLength(6);
  await waitFor(() =>
    expect(mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        replayConfig: expect.objectContaining({ autoActivity: true, maxDuration: 600000 }),
      }),
      expect.anything(),
    ),
  );
});
