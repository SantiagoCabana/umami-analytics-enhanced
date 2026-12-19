import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { SessionProperties } from './SessionProperties';

vi.mock('@/components/hooks', () => ({
  useMessages: () => ({ t: value => value, labels: { property: 'Property' } }),
  usePropertyFieldsQuery: () => ({ data: [{ propertyName: 'name', dataType: 999 }] }),
  useSessionDataPropertiesQuery: () => ({ data: [] }),
}));
vi.mock('@/components/common/LoadingPanel', () => ({ LoadingPanel: ({ children }) => children }));
vi.mock('@/components/common/ComboBox', () => ({
  ComboBox: ({ inputProps, inputValue, onInputValueChange }) => (
    <input {...inputProps} value={inputValue} onChange={e => onInputValueChange(e.target.value)} />
  ),
}));
vi.mock('@/components/property-data/PropertyFilterButton', () => ({
  PropertyFilterButton: () => <button type="button">Property filter</button>,
}));
vi.mock('@/components/property-data/PropertyFilterBar', () => ({ PropertyFilterBar: () => null }));
vi.mock('../session-data/SessionDataPivotTable', () => ({ SessionDataPivotTable: () => null }));

test('places the property selector and conditional filter in the header target', () => {
  const target = document.createElement('div');
  document.body.appendChild(target);
  const { unmount } = render(<SessionProperties websiteId="site" controlsTarget={target} />);

  expect(within(target).getByRole('textbox', { name: 'Property' })).toBeInTheDocument();
  expect(within(target).queryByRole('button', { name: 'Property filter' })).not.toBeInTheDocument();
  fireEvent.change(screen.getByRole('textbox', { name: 'Property' }), {
    target: { value: 'name' },
  });
  expect(within(target).getByRole('button', { name: 'Property filter' })).toBeInTheDocument();

  unmount();
  target.remove();
});
