import { DataGrid } from '@/components/common/DataGrid';
import { useSavedReplaysQuery } from '@/components/hooks';
import { SavedReplaysTable } from './SavedReplaysTable';

export function SavedReplaysDataTable({
  websiteId,
  searchTarget,
}: {
  websiteId: string;
  searchTarget: HTMLElement | null;
}) {
  const queryResult = useSavedReplaysQuery(websiteId);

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
        return <SavedReplaysTable websiteId={websiteId} data={data} />;
      }}
    </DataGrid>
  );
}
