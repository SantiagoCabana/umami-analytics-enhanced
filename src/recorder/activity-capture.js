// This controller does not persist segments; callers own capture and delivery.
export function createActivityCapture({
  maxDuration,
  idleDuration,
  now,
  setTimer,
  clearTimer,
  start,
  stop,
}) {
  let state = 'stopped';
  let lastActivity = 0;
  let startedAt = 0;
  let timer;

  const cancel = () => {
    if (timer !== undefined) clearTimer(timer);
    timer = undefined;
  };

  const schedule = () => {
    cancel();
    if (state !== 'recording') return;
    timer = setTimer(
      check,
      Math.max(0, Math.min(startedAt + maxDuration, lastActivity + idleDuration) - now()),
    );
  };

  const begin = time => {
    state = 'recording';
    startedAt = time;
    start(time);
  };

  const check = () => {
    if (state !== 'recording') return;
    const time = now();
    const idleAt = lastActivity + idleDuration;
    const durationAt = startedAt + maxDuration;
    if (time >= idleAt && idleAt <= durationAt) {
      state = 'idle';
      cancel();
      stop({ reason: 'idle', lastActivity, deadline: idleAt, observedAt: time });
    } else if (time >= durationAt) {
      state = 'rotating';
      stop({ reason: 'duration', lastActivity, deadline: durationAt, observedAt: time });
      if (time >= idleAt) {
        state = 'idle';
      } else {
        begin(time);
      }
    }
    schedule();
  };

  return {
    start() {
      if (state !== 'stopped') return;
      const time = now();
      lastActivity = time;
      begin(time);
      schedule();
    },
    activity() {
      if (state === 'stopped') return;
      check();
      const time = now();
      lastActivity = time;
      if (state === 'idle') begin(time);
      schedule();
    },
    check,
    stop(reason = 'stopped') {
      if (state === 'stopped') return;
      const wasRecording = state === 'recording';
      state = 'stopped';
      cancel();
      if (wasRecording) stop({ reason, lastActivity, observedAt: now() });
    },
  };
}
