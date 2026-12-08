import type { ReactNode } from 'react';
import { DataGrid } from '@/components/common/DataGrid';
import { useLinksQuery, useNavigation } from '@/components/hooks';
import { LinksTable } from './LinksTable';

export function LinksDataTable({
  showActions = false,
  whatsapp = false,
  whatsappType = 'whatsapp',
  filter,
}: {
  showActions?: boolean;
  whatsapp?: boolean;
  whatsappType?: 'whatsapp' | 'whatsapp-chat' | 'whatsapp-group';
  filter?: ReactNode;
}) {
  const { teamId } = useNavigation();
  const query = useLinksQuery({ teamId }, { type: whatsapp ? whatsappType : 'link' });

  return (
    <DataGrid
      query={query}
      allowSearch={true}
      autoFocus={false}
      allowPaging={true}
      inlineActions={whatsapp}
      renderActions={whatsapp ? () => filter : undefined}
    >
      {({ data }) => <LinksTable data={data} showActions={showActions} whatsapp={whatsapp} />}
    </DataGrid>
  );
}
