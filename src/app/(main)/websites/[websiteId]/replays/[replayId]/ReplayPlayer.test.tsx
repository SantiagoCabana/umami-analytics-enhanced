import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { ReplayPlayer } from './ReplayPlayer';

const { dimensions, scales, destroyMock, triggerResizeMock } = vi.hoisted(() => ({
  dimensions: [] as { width: number; height: number }[],
  scales: [] as number[],
  destroyMock: vi.fn(),
  triggerResizeMock: vi.fn(),
}));
vi.mock('@/components/hooks', () => ({
  useMobile: () => ({ isMobile: false, isPhone: false }),
  useMessages: () => ({
    t: (value: string) => value,
    labels: {
      replayCompact: 'Reduce inactivity',
      replayCompactHelp: 'Restart',
      replayProgress: 'Progress',
      replayInactive: 'Inactive',
      replayBoundary: 'Another recording',
    },
  }),
}));
vi.mock('rrweb-player', () => ({
  default: class {
    constructor({
      target,
      props,
    }: {
      target: HTMLElement;
      props: { skipInactive: boolean; width: number; height: number; maxScale: number };
    }) {
      dimensions.push({ width: props.width, height: props.height });
      scales.push(props.maxScale);
      target.innerHTML = `<div class="rr-controller__btns"><div class="switch"><input type="checkbox" aria-label="skip inactive" ${props.skipInactive ? 'checked' : ''}></div><button aria-label="fullscreen">Full</button></div>`;
    }
    $set(size: { width: number; height: number }) {
      dimensions.push(size);
    }
    triggerResize = triggerResizeMock;
    $destroy = destroyMock;
  },
}));

test('places the single extra switch beside the native inactive control', async () => {
  const events = [{ type: 2, timestamp: 1, data: { node: { type: 0, id: 1, childNodes: [] } } }];
  const { container } = render(<ReplayPlayer events={events} />);
  await waitFor(() => expect(screen.getByLabelText('Reduce inactivity')).toBeInTheDocument());
  const nativeSwitch = container.querySelector('.rr-controller__btns .switch');
  expect(nativeSwitch?.nextElementSibling).toContainElement(
    screen.getByLabelText('Reduce inactivity'),
  );
  const native = screen.getByLabelText('skip inactive');
  const compact = screen.getByLabelText('Reduce inactivity');
  expect(native).toBeChecked();
  expect(compact).not.toBeChecked();
  fireEvent.click(compact);
  await waitFor(() => expect(screen.getByLabelText('skip inactive')).not.toBeChecked());
  expect(screen.getByLabelText('Reduce inactivity')).toBeChecked();
  fireEvent.click(screen.getByLabelText('skip inactive'));
  await waitFor(() => expect(screen.getByLabelText('Reduce inactivity')).not.toBeChecked());
  expect(screen.getByLabelText('skip inactive')).toBeChecked();
  fireEvent.click(screen.getByLabelText('skip inactive'));
  expect(screen.getByLabelText('skip inactive')).not.toBeChecked();
  await waitFor(() => expect(screen.getByLabelText('Reduce inactivity')).not.toBeChecked());
  fireEvent.click(screen.getByLabelText('Reduce inactivity'));
  await waitFor(() => expect(screen.getByLabelText('Reduce inactivity')).toBeChecked());
  fireEvent.click(screen.getByLabelText('Reduce inactivity'));
  await waitFor(() => expect(screen.getByLabelText('Reduce inactivity')).not.toBeChecked());
  expect(screen.getByLabelText('skip inactive')).not.toBeChecked();
});

test('keeps fullscreen on the stable wrapper when the player is rebuilt', async () => {
  const events = [{ type: 2, timestamp: 1, data: { node: { type: 0, id: 1, childNodes: [] } } }];
  const request = vi.fn().mockResolvedValue(undefined);
  const exit = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(HTMLElement.prototype, 'requestFullscreen', {
    configurable: true,
    value: request,
  });
  Object.defineProperty(document, 'exitFullscreen', { configurable: true, value: exit });
  const { container, unmount } = render(<ReplayPlayer events={events} />);
  const button = await screen.findByRole('button', { name: 'fullscreen' });
  const wrapper = container.querySelector('[class*="fullscreenWrapper"]');
  fireEvent.click(button);
  expect(request).toHaveBeenCalledOnce();
  expect(request.mock.instances[0]).toBe(wrapper);
  Object.defineProperty(document, 'fullscreenElement', { configurable: true, value: wrapper });
  const originalWidth = window.innerWidth;
  const originalHeight = window.innerHeight;
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1920 });
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: 1080 });
  fireEvent(document, new Event('fullscreenchange'));
  await waitFor(() => expect(dimensions.at(-1)).toEqual({ width: 1920, height: 1000 }));
  await waitFor(() => expect(screen.getByLabelText('Reduce inactivity')).toBeInTheDocument());
  fireEvent.click(screen.getByLabelText('Reduce inactivity'));
  await waitFor(() => expect(screen.getByLabelText('Reduce inactivity')).toBeChecked());
  expect(document.fullscreenElement).toBe(wrapper);
  expect(dimensions.at(-1)).toEqual({ width: 1920, height: 1000 });
  expect(exit).not.toHaveBeenCalled();
  fireEvent.click(await screen.findByRole('button', { name: 'fullscreen' }));
  expect(exit).toHaveBeenCalledOnce();
  unmount();
  delete (document as any).fullscreenElement;
  delete (document as any).exitFullscreen;
  delete (HTMLElement.prototype as any).requestFullscreen;
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: originalWidth });
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: originalHeight });
});

test('keeps a 16:9 frame in fullscreen and on recorded viewport resize', async () => {
  destroyMock.mockClear();
  triggerResizeMock.mockClear();
  const events = [
    { type: 2, timestamp: 1, data: { node: { type: 0, id: 1, childNodes: [] } } },
    { type: 3, timestamp: 2, data: { source: 4, width: 320, height: 700 } },
  ];
  const width = window.innerWidth;
  const height = window.innerHeight;
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1920 });
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: 1080 });
  const { container, unmount } = render(<ReplayPlayer events={events} fixedAspect />);
  await screen.findByRole('button', { name: 'fullscreen' });
  expect(scales.at(-1)).toBe(Infinity);
  const wrapper = container.querySelector('[class*="fullscreenWrapper"]');
  Object.defineProperty(document, 'fullscreenElement', { configurable: true, value: wrapper });
  fireEvent(document, new Event('fullscreenchange'));
  await waitFor(() => expect(dimensions.at(-1)).toEqual({ width: 1777, height: 1000 }));
  await waitFor(() => expect(triggerResizeMock).toHaveBeenCalled());
  expect(destroyMock).not.toHaveBeenCalled();
  Object.defineProperty(document, 'fullscreenElement', { configurable: true, value: null });
  fireEvent(document, new Event('fullscreenchange'));
  await waitFor(() => expect(dimensions.at(-1)).toEqual({ width: 1024, height: 576 }));
  expect(destroyMock).not.toHaveBeenCalled();
  unmount();
  delete (document as any).fullscreenElement;
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: height });
});
