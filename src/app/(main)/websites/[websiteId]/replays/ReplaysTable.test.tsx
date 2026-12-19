import { expect, test, vi } from 'vitest';
import { render, screen } from '@/test/render';
import { ReplaysTable } from './ReplaysTable';

vi.mock('@/components/common/DateDistance', () => ({
  DateDistance: ({ strict }: { strict?: boolean }) => (
    <span>{strict ? '11 minutes' : 'long date'}</span>
  ),
}));

test('shows replay durations as hours, minutes and seconds and a concise relative date', () => {
  render(
    <ReplaysTable
      websiteId="website"
      data={[
        { id: 'one', sessionId: 'session', name: 'Ana', duration: 5000, createdAt: new Date() },
        { id: 'two', sessionId: 'session', duration: 8572000, createdAt: new Date() },
      ]}
    />,
  );
  expect(screen.getByText('00:00:05')).toBeInTheDocument();
  expect(screen.getByRole('columnheader', { name: 'Name' })).toBeInTheDocument();
  expect(screen.getByText('Ana')).toBeInTheDocument();
  expect(screen.getByText('02:22:52')).toBeInTheDocument();
  expect(screen.getAllByText('11 minutes')).toHaveLength(2);
});
