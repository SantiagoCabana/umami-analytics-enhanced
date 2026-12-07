import { DataGrid } from '@/components/common/DataGrid';
import { useLinksQuery, useNavigation } from '@/components/hooks';
import { LinksTable } from './LinksTable';

export function LinksDataTable({
  showActions = false,
  whatsapp = false,
}: {
  showActions?: boolean;
  whatsapp?: boolean;
}) {
  const { teamId } = useNavigation();
  const query = useLinksQuery({ teamId }, whatsapp ? { type: 'whatsapp' } : undefined);

  return (
    <DataGrid query={query} allowSearch={true} autoFocus={false} allowPaging={true}>
      {({ data }) => <LinksTable data={data} showActions={showActions} whatsapp={whatsapp} />}
    </DataGrid>
  );
}
