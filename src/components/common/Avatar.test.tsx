import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { Avatar } from './Avatar';

test('uses the chosen avatar only for the requested session and updates on session change', () => {
  const id = 'd5acc9ce-c82e-5b1d-9494-b3394e52295e';
  const { rerender } = render(<Avatar seed={id} />);
  const selected = screen.getByRole('img').getAttribute('src');

  rerender(<Avatar seed="another-session" />);
  const other = screen.getByRole('img').getAttribute('src');
  expect(other).not.toBe(selected);

  rerender(<Avatar seed={id} />);
  expect(screen.getByRole('img').getAttribute('src')).toBe(selected);
});
