import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { createActivityCapture } from './activity-capture';

let start;
let stop;
let capture;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(0);
  start = vi.fn();
  stop = vi.fn();
  capture = createActivityCapture({
    maxDuration: 20 * 60 * 1000,
    idleDuration: 4 * 60 * 1000,
    now: () => Date.now(),
    setTimer: setTimeout,
    clearTimer: clearTimeout,
    start,
    stop,
  });
});

afterEach(() => vi.useRealTimers());

test('rotates twice during forty minutes of activity without duplicate timers', () => {
  capture.start();
  capture.start();
  for (let i = 0; i < 40; i++) {
    vi.advanceTimersByTime(60000);
    capture.activity();
  }
  expect(start).toHaveBeenCalledTimes(3);
  expect(stop.mock.calls.map(([event]) => event.reason)).toEqual(['duration', 'duration']);
  capture.stop();
  expect(vi.getTimerCount()).toBe(0);
});

test('pauses at four minutes and starts a new capture on activity', () => {
  capture.start();
  vi.advanceTimersByTime(239999);
  expect(stop).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1);
  expect(stop).toHaveBeenCalledWith({
    reason: 'idle',
    lastActivity: 0,
    deadline: 240000,
    observedAt: 240000,
  });
  capture.activity();
  expect(start).toHaveBeenCalledTimes(2);
  capture.stop();
  capture.stop();
  expect(vi.getTimerCount()).toBe(0);
});

test('reports the actual observation time after a suspended timer', () => {
  capture.start();
  vi.setSystemTime(300000);
  capture.check();
  expect(stop).toHaveBeenCalledWith({
    reason: 'idle',
    lastActivity: 0,
    deadline: 240000,
    observedAt: 300000,
  });
  capture.stop();
});

test('a late interaction first closes the expired segment and starts another', () => {
  capture.start();
  vi.setSystemTime(300000);
  capture.activity();
  expect(stop).toHaveBeenCalledWith({
    reason: 'idle',
    lastActivity: 0,
    deadline: 240000,
    observedAt: 300000,
  });
  expect(start).toHaveBeenLastCalledWith(300000);
  expect(start).toHaveBeenCalledTimes(2);
  capture.stop();
});

test('inactivity wins when both deadlines coincide', () => {
  capture = createActivityCapture({
    maxDuration: 240000,
    idleDuration: 240000,
    now: () => Date.now(),
    setTimer: setTimeout,
    clearTimer: clearTimeout,
    start,
    stop,
  });
  capture.start();
  vi.advanceTimersByTime(240000);
  expect(stop.mock.calls[0][0].reason).toBe('idle');
  expect(start).toHaveBeenCalledTimes(1);
  capture.stop();
});

test('a delayed timer does not restart an already inactive capture', () => {
  capture.start();
  for (let i = 0; i < 19; i++) {
    vi.advanceTimersByTime(60000);
    capture.activity();
  }
  vi.setSystemTime(25 * 60000);
  capture.check();
  expect(stop.mock.calls.at(-1)?.[0].reason).toBe('duration');
  expect(start).toHaveBeenCalledTimes(1);
  capture.activity();
  expect(start).toHaveBeenCalledTimes(2);
  capture.stop();
});

test('pagehide stops once and a restored page can start again', () => {
  capture.start();
  vi.advanceTimersByTime(1000);
  capture.stop('pagehide');
  capture.stop('pagehide');
  expect(stop).toHaveBeenCalledTimes(1);
  expect(stop).toHaveBeenCalledWith({ reason: 'pagehide', lastActivity: 0, observedAt: 1000 });
  expect(vi.getTimerCount()).toBe(0);
  capture.start();
  expect(start).toHaveBeenCalledTimes(2);
  capture.stop();
});
