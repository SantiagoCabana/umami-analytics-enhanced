import { useState } from 'react';
import { expect, test } from 'vitest';
import { render, screen } from '@/test/render';
import { Panel } from './Panel';

function Example() {
  const [fullscreen, setFullscreen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setFullscreen(true)}>
        Expand
      </button>
      <Panel
        allowFullscreen
        fullscreen={fullscreen}
        onFullscreenChange={setFullscreen}
        hideFullscreenButton
      >
        Content
      </Panel>
    </>
  );
}

test('external fullscreen control leaves a close button inside the panel', async () => {
  const { user } = render(<Example />);
  expect(screen.queryByRole('button', { name: 'Close' })).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Expand' }));
  expect(screen.getByText('Content')).toHaveStyle({ position: 'fixed' });
  await user.click(screen.getByRole('button', { name: 'Close' }));
  expect(screen.getByText('Content')).not.toHaveStyle({ position: 'fixed' });
});
