import { expect, test } from 'vitest';
import { render, screen } from '@/test/render';
import { SessionsTable } from './SessionsTable';

test('uses matching flexible columns in the header and session rows', () => {
  render(
    <SessionsTable
      websiteId="website"
      data={[
        {
          id: 'session',
          name: 'Ana',
          country: 'AR',
          city: 'Santiago del Estero',
          createdAt: new Date(),
        },
        { id: 'other', country: 'AR', createdAt: new Date() },
      ]}
    />,
  );
  const header = screen.getByRole('columnheader', { name: 'Location' }).closest('thead');
  const row = screen.getAllByRole('row')[1];
  const columns =
    '100px minmax(150px, 1fr) 80px 80px 80px minmax(220px, 2fr) minmax(140px, 1fr) minmax(140px, 1fr) minmax(140px, 1fr) minmax(190px, 1fr)';
  expect(header?.style.getPropertyValue('--grid-cols')).toBe(columns);
  expect(row.style.gridTemplateColumns).toBe(columns);
  expect(screen.getByRole('columnheader', { name: 'Name' })).toBeInTheDocument();
  expect(screen.getByText('Ana')).toBeInTheDocument();
  expect(screen.getAllByRole('row')[2].querySelectorAll('[role="cell"]')[1]).toHaveTextContent(
    /^$/,
  );
});
