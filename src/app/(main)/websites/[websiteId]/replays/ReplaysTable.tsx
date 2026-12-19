import { Button, DataColumn, type DataTableProps, Icon } from '@umami/react-zen';
import { Play } from 'lucide-react';
import { useEffect } from 'react';
import { Avatar } from '@/components/common/Avatar';
import { DataTable } from '@/components/common/DataTable';
import { DateDistance } from '@/components/common/DateDistance';
import Link from '@/components/common/Link';
import { TypeIcon } from '@/components/common/TypeIcon';
import { useFormat, useMessages, useNavigation } from '@/components/hooks';
import { clearReplays, setReplays } from '@/store/replays';

function formatDuration(ms: number) {
  const seconds = Math.floor(ms / 1000);
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  const secs = seconds % 60;
  return [hours, minutes, secs].map(value => String(value).padStart(2, '0')).join(':');
}

export function ReplaysTable({ websiteId, ...props }: DataTableProps & { websiteId: string }) {
  const { t, labels } = useMessages();
  const { formatValue } = useFormat();
  const { router, updateParams } = useNavigation();

  useEffect(() => {
    setReplays(websiteId, 'replays', props.data || []);

    return () => clearReplays(websiteId, 'replays');
  }, [websiteId, props.data]);

  return (
    <DataTable {...props}>
      <DataColumn id="play" label="" width="80px">
        {(row: any) => (
          <Button variant="quiet" onClick={() => router.push(updateParams({ replay: row.id }))}>
            <Icon>
              <Play />
            </Icon>
          </Button>
        )}
      </DataColumn>
      <DataColumn id="id" label={t(labels.session)} width="100px">
        {(row: any) => (
          <Link href={updateParams({ session: row.sessionId })}>
            <Avatar seed={row.sessionId} size={32} />
          </Link>
        )}
      </DataColumn>
      <DataColumn id="name" label={t(labels.name)} width="minmax(150px, 1fr)">
        {(row: any) => (
          <span className="truncate" title={row.name || undefined}>
            {row.name || ''}
          </span>
        )}
      </DataColumn>
      <DataColumn id="duration" label={t(labels.duration)} width="100px">
        {(row: any) => formatDuration(row.duration || 0)}
      </DataColumn>
      <DataColumn id="eventCount" label={t(labels.actions)} width="80px" />
      <DataColumn id="location" label={t(labels.location)} width="minmax(220px, 2fr)">
        {(row: any) => (
          <TypeIcon type="country" value={row.country}>
            {row.city ? `${row.city}, ` : ''}
            {formatValue(row.country, 'country')}
          </TypeIcon>
        )}
      </DataColumn>
      <DataColumn id="browser" label={t(labels.browser)} width="minmax(140px, 1fr)">
        {(row: any) => (
          <TypeIcon type="browser" value={row.browser}>
            {formatValue(row.browser, 'browser')}
          </TypeIcon>
        )}
      </DataColumn>
      <DataColumn id="os" label={t(labels.os)} width="minmax(140px, 1fr)">
        {(row: any) => (
          <TypeIcon type="os" value={row.os}>
            {formatValue(row.os, 'os')}
          </TypeIcon>
        )}
      </DataColumn>
      <DataColumn id="device" label={t(labels.device)} width="minmax(140px, 1fr)">
        {(row: any) => (
          <TypeIcon type="device" value={row.device}>
            {formatValue(row.device, 'device')}
          </TypeIcon>
        )}
      </DataColumn>
      <DataColumn id="createdAt" label={t(labels.recorded)} width="minmax(180px, 1fr)">
        {(row: any) => <DateDistance date={new Date(row.createdAt)} strict />}
      </DataColumn>
    </DataTable>
  );
}
