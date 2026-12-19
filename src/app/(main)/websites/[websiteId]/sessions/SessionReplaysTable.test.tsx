import { fireEvent } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { render, screen } from '@/test/render';
import { SessionReplaysTable } from './SessionReplaysTable';

test('lets the profile scroll through replays and keeps columns aligned', () => {
  const onPlay = vi.fn();
  const id = 'e8a39cdb-4758-5088-a141-d64aa83b5c16';
  render(
    <SessionReplaysTable
      data={[
        { id, duration: 26225000, eventCount: 4, startedAt: new Date('2026-12-18T22:29:39Z') },
      ]}
      onPlay={onPlay}
    />,
  );

  const region = screen.getByRole('region', { name: 'Table' });
  expect(region.style.height).toBe('');
  expect(region.style.maxHeight).toBe('');
  const header = screen.getByRole('columnheader', { name: 'Replay ID' }).closest('thead');
  const row = screen.getAllByRole('row')[1];
  const columns =
    '48px minmax(260px, 2fr) minmax(110px, 1fr) minmax(90px, 1fr) minmax(120px, 1fr) minmax(100px, 1fr)';
  expect(header?.style.getPropertyValue('--grid-cols')).toBe(columns);
  expect(row.style.gridTemplateColumns).toBe(columns);
  expect(screen.getByRole('columnheader', { name: 'Date' })).toBeInTheDocument();
  expect(screen.getByRole('columnheader', { name: 'Time' })).toBeInTheDocument();
  expect(screen.getByText('07:17:05')).toBeInTheDocument();
  expect(row.textContent).not.toMatch(/ago/);
  fireEvent.click(screen.getByRole('button', { name: `Play ${id}` }));
  expect(onPlay).toHaveBeenCalledWith(id);
});
