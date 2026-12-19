'use client';
import { Column } from '@umami/react-zen';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Empty } from '@/components/common/Empty';
import { useMessages, useMobile } from '@/components/hooks';
import { getReplayPlayerEvents, getReplayViewport } from '@/lib/replay';
import { compactReplayTime } from './compactReplayTime';
import styles from './ReplayPlayer.module.css';
import 'rrweb-player/dist/style.css';

const DEFAULT_REPLAY_ASPECT_RATIO = 9 / 16;

function destroyReplayPlayer(player: { $destroy?: () => void } | null) {
  if (!player) {
    return;
  }

  try {
    player.$destroy?.();
  } catch (error) {
    // rrweb-player alpha teardown can throw after it loses its inner replayer instance.
    if (!(error instanceof TypeError) || !error.message.includes('pause is not a function')) {
      throw error;
    }
  }
}

export function ReplayPlayer({
  events,
  fixedAspect = false,
}: {
  events: any[];
  fixedAspect?: boolean;
}) {
  const playerWrapperRef = useRef<HTMLDivElement>(null);
  const playerRootRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<any>(null);
  const playerSizeRef = useRef({ width: 0, height: 0 });
  const nativeSkipRef = useRef(true);
  const [playerError, setPlayerError] = useState(false);
  const [compact, setCompact] = useState(false);
  const [controlsTarget, setControlsTarget] = useState<HTMLElement | null>(null);
  const [availableWidth, setAvailableWidth] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const [viewportHeight, setViewportHeight] = useState(() =>
    typeof window !== 'undefined' ? window.innerHeight : 0,
  );
  const { isMobile, isPhone } = useMobile();
  const { t, labels } = useMessages();
  const replayEvents = useMemo(() => {
    const normalized = getReplayPlayerEvents(events);
    return compact ? compactReplayTime(normalized) : normalized;
  }, [events, compact]);
  const replayViewport = useMemo(() => getReplayViewport(replayEvents), [replayEvents]);
  const canReplay = replayEvents.length >= 2;
  const showUnavailable = !events?.length || !canReplay || playerError;
  const hasBoundaries = replayEvents.some(
    event => event.type === 5 && /^↳ \d+$/.test(event.data?.tag),
  );

  const preferredPlayerWidth = isPhone ? 360 : isMobile ? 640 : 1024;
  const replayAspectRatio = replayViewport
    ? replayViewport.height / replayViewport.width
    : DEFAULT_REPLAY_ASPECT_RATIO;
  const isPortraitReplay = replayViewport ? replayViewport.height > replayViewport.width : false;
  const fittedAspectRatio = isPortraitReplay
    ? Math.min(Math.max(replayAspectRatio, DEFAULT_REPLAY_ASPECT_RATIO), 2.25)
    : Math.min(Math.max(replayAspectRatio, DEFAULT_REPLAY_ASPECT_RATIO), 1.5);
  const maxPortraitPlayerHeight = Math.max(
    240,
    Math.round((viewportHeight || 900) * (isMobile ? (isPhone ? 0.55 : 0.6) : 0.88)),
  );
  let playerWidth = fullscreen
    ? availableWidth || window.innerWidth
    : Math.min(preferredPlayerWidth, availableWidth || preferredPlayerWidth);
  let playerHeight = fullscreen
    ? Math.max(1, viewportHeight - 80)
    : Math.round(playerWidth * (fixedAspect ? DEFAULT_REPLAY_ASPECT_RATIO : fittedAspectRatio));

  if (fullscreen && fixedAspect) {
    playerWidth = Math.max(
      1,
      Math.floor(Math.min(playerWidth, playerHeight / DEFAULT_REPLAY_ASPECT_RATIO)),
    );
    playerHeight = Math.round(playerWidth * DEFAULT_REPLAY_ASPECT_RATIO);
  }

  // Portrait/mobile-recorded replays need to shrink to the visible viewport,
  // otherwise the player keeps a large desktop frame with a tiny phone replay inside it.
  if (!fullscreen && !fixedAspect && isPortraitReplay && playerHeight > maxPortraitPlayerHeight) {
    playerHeight = maxPortraitPlayerHeight;
    playerWidth = Math.max(1, Math.round(playerHeight / fittedAspectRatio));
  }

  const playerOuterHeight = playerHeight + 80;
  playerSizeRef.current = { width: playerWidth, height: playerHeight };

  useEffect(() => {
    let resizeFrame = 0;
    const frame = requestAnimationFrame(() => {
      const player = playerRef.current;
      if (!player) return;
      player.$set(playerSizeRef.current);
      resizeFrame = requestAnimationFrame(() => {
        if (playerRef.current === player) player.triggerResize();
      });
    });
    return () => {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(resizeFrame);
    };
  }, [playerWidth, playerHeight]);

  useEffect(() => {
    const updateAvailableSize = () => {
      const isFullscreen = document.fullscreenElement === playerWrapperRef.current;
      const width = isFullscreen ? window.innerWidth : (playerWrapperRef.current?.clientWidth ?? 0);

      setFullscreen(isFullscreen);
      setAvailableWidth(current => (current === width ? current : width));
      setViewportHeight(current => (current === window.innerHeight ? current : window.innerHeight));
    };

    updateAvailableSize();

    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateAvailableSize) : null;

    if (playerWrapperRef.current && resizeObserver) {
      resizeObserver.observe(playerWrapperRef.current);
    }

    window.addEventListener('resize', updateAvailableSize);
    document.addEventListener('fullscreenchange', updateAvailableSize);

    return () => {
      resizeObserver?.disconnect();
      window.removeEventListener('resize', updateAvailableSize);
      document.removeEventListener('fullscreenchange', updateAvailableSize);
    };
  }, []);

  useEffect(() => {
    const input = controlsTarget?.previousElementSibling?.querySelector('input[type="checkbox"]');
    if (!(input instanceof HTMLInputElement)) return;
    const sync = () => {
      nativeSkipRef.current = input.checked;
      if (input.checked) setCompact(false);
    };
    sync();
    input.addEventListener('change', sync);
    return () => input.removeEventListener('change', sync);
  }, [controlsTarget]);

  useEffect(() => {
    const root = playerRootRef.current;
    const wrapper = playerWrapperRef.current;
    if (!root || !wrapper) return;

    const handleFullscreen = (event: MouseEvent) => {
      const target = event.target;
      if (
        !(target instanceof Element) ||
        !target.closest('.rr-controller__btns > button:last-child')
      )
        return;
      if (!wrapper.requestFullscreen || !document.exitFullscreen) return;
      event.preventDefault();
      event.stopPropagation();
      if (document.fullscreenElement === wrapper) {
        void document.exitFullscreen().catch(() => {});
      } else if (!document.fullscreenElement) {
        void wrapper.requestFullscreen().catch(() => {});
      }
    };

    root.addEventListener('click', handleFullscreen, true);
    return () => root.removeEventListener('click', handleFullscreen, true);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const playerRoot = playerRootRef.current;

    setPlayerError(false);

    if (playerRef.current) {
      destroyReplayPlayer(playerRef.current);
      playerRef.current = null;
    }

    playerRoot?.replaceChildren();

    if (!playerRoot || !canReplay) return;

    import('rrweb-player')
      .then(mod => {
        if (cancelled) return;

        const RRWebPlayer = mod.default;

        playerRoot.replaceChildren();

        try {
          const player = new RRWebPlayer({
            target: playerRoot,
            props: {
              events: replayEvents,
              ...playerSizeRef.current,
              maxScale: Infinity,
              autoPlay: false,
              showController: true,
              speedOption: [1, 2, 4, 8],
              skipInactive: compact ? false : nativeSkipRef.current,
              inactiveColor: '#9ca3af',
              tags: Object.fromEntries(
                replayEvents
                  .filter(event => event.type === 5 && /^↳ \d+$/.test(event.data?.tag))
                  .map(event => [event.data.tag, '#b45309']),
              ),
              useVirtualDom: false,
              showWarning: false,
            },
          });

          const nativeSwitch = playerRoot.querySelector('.rr-controller__btns .switch');
          if (nativeSwitch) {
            const target = document.createElement('div');
            target.className = styles.extraControl;
            nativeSwitch.after(target);
            setControlsTarget(target);
          }

          if (cancelled) {
            (player as any).$destroy?.();
            return;
          }

          playerRef.current = player;
        } catch {
          playerRoot.replaceChildren();

          if (!cancelled) {
            setPlayerError(true);
          }
        }
      })
      .catch(() => {
        if (!cancelled) {
          setPlayerError(true);
        }
      });

    return () => {
      cancelled = true;
      setControlsTarget(null);

      if (playerRef.current) {
        destroyReplayPlayer(playerRef.current);
        playerRef.current = null;
      }

      playerRoot.replaceChildren();
    };
  }, [canReplay, replayEvents, compact]);

  return (
    <Column alignItems="center" width="100%">
      <div
        ref={playerWrapperRef}
        className={styles.fullscreenWrapper}
        style={{ width: '100%', display: 'flex', justifyContent: 'center' }}
      >
        <div
          style={{
            width: playerWidth,
            maxWidth: '100%',
            height: showUnavailable ? playerHeight : playerOuterHeight,
            overflow: 'hidden',
            borderRadius: '8px',
            border: '1px solid var(--zen-border)',
            background: 'var(--zen-surface-sunken)',
          }}
        >
          <div
            ref={playerRootRef}
            className={styles.player}
            style={{
              display: showUnavailable ? 'none' : 'block',
              width: playerWidth,
              height: playerOuterHeight,
            }}
          />
          {showUnavailable && <Empty message="Replay unavailable." />}
        </div>
      </div>
      {controlsTarget &&
        createPortal(
          <label className={styles.compactSwitch}>
            <input
              type="checkbox"
              checked={compact}
              onChange={event => {
                if (event.target.checked) {
                  nativeSkipRef.current = false;
                }
                setCompact(event.target.checked);
              }}
            />
            <span>{t(labels.replayCompact)}</span>
          </label>,
          controlsTarget,
        )}
      {!showUnavailable && (
        <div className="flex flex-col gap-2 text-sm mt-3 w-full">
          <div className="flex flex-wrap gap-4">
            <span>
              <span aria-hidden="true" style={{ color: '#4338ca' }}>
                ■
              </span>{' '}
              {t(labels.replayProgress)}
            </span>
            <span>
              <span aria-hidden="true" style={{ color: '#9ca3af' }}>
                ■
              </span>{' '}
              {t(labels.replayInactive)}
            </span>
            {hasBoundaries && (
              <span>
                <span aria-hidden="true" style={{ color: '#b45309' }}>
                  ┃
                </span>{' '}
                {t(labels.replayBoundary)}
              </span>
            )}
          </div>
        </div>
      )}
    </Column>
  );
}
