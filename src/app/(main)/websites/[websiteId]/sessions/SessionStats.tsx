import { useMessages } from '@/components/hooks';
import { MetricCard } from '@/components/metrics/MetricCard';
import { MetricsBar } from '@/components/metrics/MetricsBar';
import { formatShortTime } from '@/lib/format';

export function SessionStats({ data }) {
  const { t, labels } = useMessages();

  return (
    <MetricsBar>
      <MetricCard
        label={t(labels.visits)}
        value={data?.visits}
        formatValue={data?.visits == null ? () => '—' : undefined}
      />
      <MetricCard
        label={t(labels.views)}
        value={data?.views}
        formatValue={data?.views == null ? () => '—' : undefined}
      />
      <MetricCard
        label={t(labels.events)}
        value={data?.events}
        formatValue={data?.events == null ? () => '—' : undefined}
      />
      <MetricCard
        label={t(labels.visitDuration)}
        value={data?.totaltime / data?.visits}
        formatValue={n =>
          data?.visits == null
            ? '—'
            : `${+n < 0 ? '-' : ''}${formatShortTime(Math.abs(~~n), ['m', 's'], ' ')}`
        }
      />
    </MetricsBar>
  );
}
