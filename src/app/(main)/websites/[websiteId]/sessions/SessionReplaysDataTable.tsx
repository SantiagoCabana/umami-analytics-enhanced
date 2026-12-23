'use client';
import { Button, Column, DataColumn, Dialog, Icon, Modal } from '@umami/react-zen';
import { Play, X } from 'lucide-react';
import { useState } from 'react';
import { ControlledDialog } from '@/components/common/ControlledDialog';
import { DataGrid } from '@/components/common/DataGrid';
import { DataTable } from '@/components/common/DataTable';
import { LoadingPanel } from '@/components/common/LoadingPanel';
import { useApi, useDateParameters, useMessages, useMobile, useTimezone } from '@/components/hooks';
import { ReplayPlayback } from '../replays/[replayId]/ReplayPlayback';
import { ReplayPlayer } from '../replays/[replayId]/ReplayPlayer';
import { joinDayReplays } from './joinDayReplays';
import { formatDuration, SessionReplaysTable } from './SessionReplaysTable';

function InlinePlayer({ websiteId, replayId, onClose }: { websiteId: string; replayId: string; onClose: () => void }) {
  return (
    <div
      style={{
        padding: '0.75rem 0',
        width: '100%',
        maxWidth: '100%',
        overflowX: 'hidden',
      }}
    >
      <ReplayPlayback
        websiteId={websiteId}
        replayId={replayId}
        showSessionInfo={false}
        fixedAspect
        onClose={onClose}
      />
    </div>
  );
}

export function SessionReplaysDataTable({
  websiteId,
  sessionId,
  byDay,
}: {
  websiteId: string;
  sessionId: string;
  byDay: boolean;
}) {
  const { get, useQuery } = useApi();
  const { t, labels } = useMessages();
  const { startAt, endAt, unit, timezone } = useDateParameters();
  const { formatTimezoneDate } = useTimezone();
  const { isMobile } = useMobile();
  const dailyQuery = useQuery({
    queryKey: ['session-replays-by-day', websiteId, sessionId, startAt, endAt, unit, timezone],
    queryFn: async () => {
      const url = `/websites/${websiteId}/sessions/${sessionId}/replays`;
      const params = { startAt, endAt, unit, timezone, pageSize: 100 };
      const first = await get(url, { ...params, page: 1 });
      const rows = [...first.data];
      const pages = Math.ceil(first.count / first.pageSize);
      for (let page = 2; page <= pages; page++) {
        const result = await get(url, { ...params, page });
        rows.push(...result.data);
      }
      const unique = [...new Map(rows.map(row => [row.id, row])).values()];
      if (unique.length !== first.count) throw new Error('Replay list changed; please retry.');
      return { data: unique, count: unique.length, page: 1, pageSize: unique.length || 1 };
    },
  });
  const [selectedId, setSelectedId] = useState<string | undefined>();
  const [daySelection, setDaySelection] = useState<{ day: string; ids: string[] } | null>(null);
  const dayReplay = useQuery({
    queryKey: ['session-replay-day-playback', websiteId, daySelection?.day, daySelection?.ids],
    enabled: !!daySelection,
    queryFn: () =>
      joinDayReplays(daySelection?.ids ?? [], id =>
        get(`/websites/${websiteId}/replays/${encodeURIComponent(id)}`),
      ),
  });

  const handlePlay = (id: string) => {
    setDaySelection(null);
    setSelectedId(prev => (prev === id ? undefined : id));
  };

  return (
    <Column width="100%" minWidth="0">
      <ControlledDialog>
        <Modal
          isOpen={!!selectedId || !!daySelection}
          onOpenChange={open => {
            if (!open) {
              setSelectedId(undefined);
              setDaySelection(null);
            }
          }}
          className="w-[min(96vw,1100px)] max-h-[95dvh] overflow-auto"
        >
          <Dialog
            title={
              daySelection
                ? `${t(labels.replay)} · ${daySelection.day.split('-').reverse().join('-')}`
                : undefined
            }
            aria-label={daySelection ? undefined : t(labels.replay)}
          >
            {daySelection && <div className="absolute right-4 top-4">
              <Button
                variant="quiet"
                aria-label={t(labels.close)}
                onPress={() => {
                  setSelectedId(undefined);
                  setDaySelection(null);
                }}
              >
                <X />
              </Button>
            </div>}
            {selectedId && <InlinePlayer websiteId={websiteId} replayId={selectedId} onClose={() => setSelectedId(undefined)} />}
            {daySelection && (
              <div className="py-3">
                <LoadingPanel
                  data={dayReplay.data}
                  isLoading={dayReplay.isLoading}
                  error={dayReplay.error}
                >
                  {dayReplay.data && <ReplayPlayer events={dayReplay.data} fixedAspect />}
                </LoadingPanel>
              </div>
            )}
          </Dialog>
        </Modal>
      </ControlledDialog>
      <DataGrid query={dailyQuery} allowPaging={false} allowDisplayToggle={false} minHeight="0">
        {({ data }) =>
          (() => {
            const groups = Object.entries(
              data.reduce(
                (groups, replay) => {
                  const day = formatTimezoneDate(
                    new Date(replay.startedAt).toISOString(),
                    'yyyy-MM-dd',
                  );
                  groups[day] ??= [];
                  groups[day].push(replay);
                  return groups;
                },
                {} as Record<string, any[]>,
              ),
            )
              .sort(([a], [b]) => b.localeCompare(a))
              .map(([day, rows]) => ({
                id: day,
                day,
                rows: (rows as any[]).sort(
                  (a, b) => +new Date(b.startedAt) - +new Date(a.startedAt),
                ),
              }));
            return byDay ? (
              <DataTable data={groups} displayMode={isMobile ? 'cards' : 'table'} scrollMode="page">
                <DataColumn id="play" label="" width="48px">
                  {(group: any) => (
                    <Button
                      variant="quiet"
                      aria-label={`${t(labels.play)} ${group.day}`}
                      onPress={() => {
                        setSelectedId(undefined);
                        setDaySelection({
                          day: group.day,
                          ids: [...group.rows].reverse().map(row => row.id),
                        });
                      }}
                    >
                      <Icon>
                        <Play />
                      </Icon>
                    </Button>
                  )}
                </DataColumn>
                <DataColumn id="day" label={t(labels.date)} width="minmax(120px, 1fr)">
                  {(group: any) => group.day.split('-').reverse().join('-')}
                </DataColumn>
                <DataColumn id="time" label={t(labels.updated)} width="minmax(100px, 1fr)">
                  {(group: any) => {
                    const latest = Math.max(
                      ...group.rows.map(row => (row.createdAt ? +new Date(row.createdAt) || 0 : 0)),
                    );
                    return latest
                      ? formatTimezoneDate(new Date(latest).toISOString(), 'HH:mm:ss')
                      : '—';
                  }}
                </DataColumn>
                <DataColumn id="duration" label={t(labels.duration)} width="minmax(110px, 1fr)">
                  {(group: any) =>
                    formatDuration(
                      group.rows.reduce((total, row) => total + (Number(row.duration) || 0), 0),
                    )
                  }
                </DataColumn>
                <DataColumn id="actions" label={t(labels.actions)} width="minmax(90px, 1fr)">
                  {(group: any) =>
                    group.rows.reduce((total, row) => total + (Number(row.eventCount) || 0), 0)
                  }
                </DataColumn>
                <DataColumn id="count" label={t(labels.replays)} width="minmax(120px, 1fr)">
                  {(group: any) => group.rows.length}
                </DataColumn>
              </DataTable>
            ) : (
              <SessionReplaysTable
                data={[...data].sort((a, b) => +new Date(b.startedAt) - +new Date(a.startedAt))}
                displayMode={isMobile ? 'cards' : 'table'}
                onPlay={handlePlay}
                selectedId={selectedId}
              />
            );
          })()
        }
      </DataGrid>
    </Column>
  );
}
