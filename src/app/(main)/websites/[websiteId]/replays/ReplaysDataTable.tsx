import { DataGrid } from '@/components/common/DataGrid';
import { useNavigation, useReplaysQuery } from '@/components/hooks';
import { ReplaysTable } from './ReplaysTable';

const DEFAULT_MIN_DURATION = 5;

export function ReplaysDataTable({
  websiteId,
  searchTarget,
}: {
  websiteId: string;
  searchTarget: HTMLElement | null;
}) {
  const { query } = useNavigation();
  const minDuration =
    typeof query.minDuration === 'string' && /^\d+$/.test(query.minDuration)
      ? query.minDuration
      : String(DEFAULT_MIN_DURATION);
  const queryResult = useReplaysQuery(websiteId, { minDuration });

  return (
    <DataGrid
      query={queryResult}
      allowPaging
      allowSearch
      searchTarget={searchTarget}
      allowDisplayToggle={false}
      tableOnly
    >
      {({ data }) => {
        return <ReplaysTable websiteId={websiteId} data={data} />;
      }}
    </DataGrid>
  );
}
