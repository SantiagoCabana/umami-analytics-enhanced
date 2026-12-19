import { DataGrid } from '@/components/common/DataGrid';
import { useNavigation, useWebsiteSessionsQuery } from '@/components/hooks';
import { SessionsTable } from './SessionsTable';

export function SessionsDataTable({
  websiteId,
  searchTarget,
}: {
  websiteId: string;
  searchTarget: HTMLElement | null;
}) {
  const queryResult = useWebsiteSessionsQuery(websiteId);
  const { updateParams } = useNavigation();

  return (
    <DataGrid
      query={queryResult}
      allowPaging
      allowSearch
      allowDisplayToggle={false}
      tableOnly
      searchTarget={searchTarget}
    >
      {({ data }) => (
        <SessionsTable
          data={data}
          websiteId={websiteId}
          getSessionHref={row => updateParams({ session: row.id })}
        />
      )}
    </DataGrid>
  );
}
