import { Icon } from '@umami/react-zen';
import { render } from '@testing-library/react';
import { expect, test } from 'vitest';
import { WhatsAppIcon } from './WhatsAppIcon';

test('receives the icon component size classes', () => {
  const { container } = render(
    <Icon>
      <WhatsAppIcon />
    </Icon>,
  );
  expect(container.querySelector('svg')).toHaveClass('w-4', 'h-4');
});
