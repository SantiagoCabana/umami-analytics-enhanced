import { Button, DataColumn, type DataTableProps, Icon } from '@umami/react-zen';
import { Play } from 'lucide-react';
import { DataTable } from '@/components/common/DataTable';
import { useMessages, useTimezone } from '@/components/hooks';
import { isInvalidDate } from '@/lib/date';

export function formatDuration(ms: number) {
  const seconds = Math.floor(ms / 1000);
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  const secs = seconds % 60;
  return [hours, minutes, secs].map(value => String(value).padStart(2, '0')).join(':');
}

export function SessionReplaysTable({
  onPlay,
  selectedId,
  ...props
}: Omit<DataTableProps, 'onPlay'> & { onPlay: (id: string) => void; selectedId?: string }) {
  const { t, labels } = useMessages();
  const { formatTimezoneDate } = useTimezone();

  return (
    <DataTable {...props} scrollMode="page">
      <DataColumn id="play" label="" width="48px">
        {(row: any) => (
          <Button
            variant={row.id === selectedId ? 'primary' : 'quiet'}
            onClick={() => onPlay(row.id)}
            aria-label={`${t(labels.play)} ${row.id}`}
          >
            <Icon>
              <Play />
            </Icon>
          </Button>
        )}
      </DataColumn>
      <DataColumn id="id" label={t(labels.replayId)} width="minmax(260px, 2fr)" />
      <DataColumn id="duration" label={t(labels.duration)} width="minmax(110px, 1fr)">
        {(row: any) => formatDuration(row.duration || 0)}
      </DataColumn>
      <DataColumn id="eventCount" label={t(labels.actions)} width="minmax(90px, 1fr)" />
      <DataColumn id="startedAt" label={t(labels.date)} width="minmax(120px, 1fr)">
        {(row: any) => {
          const date = new Date(row.startedAt);
          return !row.startedAt || isInvalidDate(date)
            ? null
            : formatTimezoneDate(date.toISOString(), 'dd-MM-yyyy');
        }}
      </DataColumn>
      <DataColumn id="recordedTime" label={t(labels.time)} width="minmax(100px, 1fr)">
        {(row: any) => {
          const date = new Date(row.startedAt);
          return !row.startedAt || isInvalidDate(date)
            ? null
            : formatTimezoneDate(date.toISOString(), 'HH:mm:ss');
        }}
      </DataColumn>
    </DataTable>
  );
}
