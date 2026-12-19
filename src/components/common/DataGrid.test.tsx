import { act, fireEvent } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { getTestRouter, setTestUrl } from '@/test/navigation';
import { render, screen } from '@/test/render';
import { DataGrid } from './DataGrid';

const query: any = { data: { data: [], count: 0 }, isLoading: false, isFetching: false };
const DisplayMode = ({ displayMode }: { displayMode?: string }) => <div>Mode: {displayMode}</div>;

test('places inline actions in the same toolbar as search', () => {
  render(
    <DataGrid query={query} allowSearch inlineActions renderActions={() => <button>Filtro</button>}>
      {null}
    </DataGrid>,
  );
  const toolbar = screen.getByRole('searchbox').closest('[role="search"]')
    ?.parentElement?.parentElement;
  expect(toolbar).toContainElement(screen.getByRole('button', { name: 'Filtro' }));
  expect(
    screen.getByRole('searchbox').closest('[role="search"]')?.parentElement?.nextElementSibling,
  ).toBe(screen.getByRole('button', { name: 'Filtro' }));
});

test('can hide the display toggle without inheriting a stored card view', () => {
  localStorage.setItem('umami.datagrid.displayMode', JSON.stringify('cards'));
  const populated = { data: { data: [{ id: 'one' }], count: 1 }, isLoading: false } as any;
  const { unmount } = render(
    <DataGrid query={populated} allowDisplayToggle={false}>
      <DisplayMode />
    </DataGrid>,
  );
  expect(screen.getByText('Mode: table')).toBeInTheDocument();
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
  unmount();
  localStorage.removeItem('umami.datagrid.displayMode');
});

test('renders search in its target and forces a table without changing stored preference', () => {
  const target = document.createElement('div');
  document.body.appendChild(target);
  localStorage.setItem('umami.datagrid.displayMode', JSON.stringify('cards'));
  const populated = { data: { data: [{ id: 'one' }], count: 1 }, isLoading: false } as any;
  const { unmount } = render(
    <DataGrid query={populated} allowSearch tableOnly searchTarget={target}>
      <DisplayMode />
    </DataGrid>,
  );
  expect(target).toContainElement(screen.getByRole('searchbox'));
  expect(screen.getByText('Mode: table')).toBeInTheDocument();
  expect(localStorage.getItem('umami.datagrid.displayMode')).toBe(JSON.stringify('cards'));
  unmount();
  target.remove();
  localStorage.removeItem('umami.datagrid.displayMode');
});

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

function renderGrid(route: string) {
  const result = render(
    <DataGrid query={query} allowSearch={true}>
      {null}
    </DataGrid>,
    { route },
  );

  // Stands in for a soft navigation committing: useSearchParams only changes at that point.
  const landUrl = (url: string) =>
    act(() => {
      setTestUrl(url);
      result.rerender(
        <DataGrid query={query} allowSearch={true}>
          {null}
        </DataGrid>,
      );
    });

  return { landUrl };
}

// SearchField reports each change on a zero-delay timer.
const type = (input: HTMLElement, value: string) => {
  fireEvent.change(input, { target: { value } });
  act(() => vi.advanceTimersByTime(0));
};

const lastPush = () => getTestRouter().push.mock.lastCall?.[0];

test('keeps text typed while the search navigation is loading', () => {
  // On a slow network the pushed URL lands after the user typed more; overwriting the box loses that text.
  const { landUrl } = renderGrid('/websites');
  const search = screen.getByRole('searchbox');

  type(search, 'shop');
  act(() => vi.advanceTimersByTime(600));
  expect(lastPush()).toBe('/websites?search=shop&page=1');

  type(search, 'shop stu');
  landUrl('/websites?search=shop&page=1');

  expect(search).toHaveValue('shop stu');

  act(() => vi.advanceTimersByTime(600));
  expect(lastPush()).toBe('/websites?search=shop+stu&page=1');
});

test('copies URL changes it did not push into the box', () => {
  // Back, forward and links to a filtered list must still show their search.
  const { landUrl } = renderGrid('/websites?search=shop');

  landUrl('/websites?search=studio');

  expect(screen.getByRole('searchbox')).toHaveValue('studio');
});

test('copies a URL matching a push that never landed', () => {
  // A push abandoned mid-load (e.g. back) must not hide a later navigation to the same value.
  const { landUrl } = renderGrid('/websites?search=a');
  const search = screen.getByRole('searchbox');

  type(search, 'shop');
  act(() => vi.advanceTimersByTime(600));
  landUrl('/websites?search=b');
  landUrl('/websites?search=a');
  landUrl('/websites?search=shop');

  expect(search).toHaveValue('shop');
});

test('keeps an empty result inside the measured content area', () => {
  renderGrid('/websites');
  const region = screen.getByRole('region', { name: 'Table' });
  expect(region.style.height).not.toBe('');
  expect(region).toHaveTextContent('No data available');
});

test('reserves the table area while loading without data', () => {
  render(<DataGrid query={{ isLoading: true, isFetching: true } as any}>{null}</DataGrid>);
  const region = screen.getByRole('region', { name: 'Table' });
  expect(region.style.height).not.toBe('');
  expect(screen.getAllByRole('status').length).toBeGreaterThan(0);
});

test('keeps current data while refreshing but hides placeholder data', () => {
  const data = { data: [{ id: 'one' }], count: 1, page: 1, pageSize: 20 };
  const grid = (isPlaceholderData: boolean) => (
    <DataGrid query={{ data, isLoading: false, isFetching: true, isPlaceholderData } as any}>
      {'Current result'}
    </DataGrid>
  );
  const { rerender } = render(grid(false));
  expect(screen.getByText('Current result')).toBeInTheDocument();
  expect(screen.getAllByRole('status').length).toBeGreaterThan(0);
  rerender(grid(true));
  expect(screen.queryByText('Current result')).not.toBeInTheDocument();
  expect(screen.getByRole('region', { name: 'Table' }).style.height).not.toBe('');
});
