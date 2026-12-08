'use client';
import { Column, ListItem, Row, Select } from '@umami/react-zen';
import { useState } from 'react';
import { LinksDataTable } from '@/app/(main)/links/LinksDataTable';
import { PageBody } from '@/components/common/PageBody';
import { PageHeader } from '@/components/common/PageHeader';
import { Panel } from '@/components/common/Panel';
import {
  useLinksQuery,
  useLoginQuery,
  useMessages,
  useNavigation,
  useSubscription,
  useTeamQuery,
} from '@/components/hooks';
import { WhatsAppIcon } from '@/components/icons/WhatsAppIcon';
import { ROLES } from '@/lib/constants';
import { LinkAddButton } from './LinkAddButton';
import { LinksUpgradePlaceholder } from './LinksUpgradePlaceholder';
import { LinkVariablesButton } from './LinkVariablesButton';

export function LinksPage({ whatsapp = false }: { whatsapp?: boolean }) {
  const { user } = useLoginQuery();
  const { t, labels } = useMessages();
  const { teamId, query, router, updateParams } = useNavigation();
  const [whatsappType, setWhatsappType] = useState<'whatsapp' | 'whatsapp-chat' | 'whatsapp-group'>(
    'whatsapp',
  );
  const { data: team, isError } = useTeamQuery(teamId);
  const { hasFeature, isLoading } = useSubscription(teamId);
  // Same query as LinksDataTable, so this shares its request rather than adding one.
  const { data: links } = useLinksQuery({ teamId }, { type: whatsapp ? 'whatsapp' : 'link' });

  const upgradeRequired = !isLoading && !hasFeature('links');
  // Plans without links keep the ones they already have; only an empty list becomes the
  // upgrade prompt. A search with no matches still shows the table.
  const showUpgrade = upgradeRequired && !query.search && links?.count === 0;

  const showActions =
    user.role !== ROLES.viewOnly &&
    (teamId
      ? !isError &&
        team?.id === teamId &&
        !!team.members?.some(
          (member: { userId: string; role: string }) =>
            member.userId === user.id && member.role !== ROLES.teamViewOnly,
        )
      : true);

  return (
    <PageBody>
      <Column gap="3">
        <PageHeader
          title={whatsapp ? 'WhatsApp' : t(labels.links)}
          icon={whatsapp ? <WhatsAppIcon /> : undefined}
        >
          <Row alignItems="center" gap="3">
            <LinkVariablesButton />
            {showActions && !isLoading && !showUpgrade && (
              <LinkAddButton
                teamId={teamId}
                upgradeRequired={upgradeRequired}
                whatsapp={whatsapp}
              />
            )}
          </Row>
        </PageHeader>
        <Panel>
          {showUpgrade ? (
            <LinksUpgradePlaceholder />
          ) : (
            <LinksDataTable
              showActions={showActions}
              whatsapp={whatsapp}
              whatsappType={whatsappType}
              filter={
                whatsapp && (
                  <Select
                    value={whatsappType}
                    onChange={value => {
                      if (
                        value === 'whatsapp' ||
                        value === 'whatsapp-chat' ||
                        value === 'whatsapp-group'
                      ) {
                        setWhatsappType(value);
                        if (query.page && query.page !== '1')
                          router.replace(updateParams({ page: 1 }));
                      }
                    }}
                    triggerProps={{ 'aria-label': 'Filtrar por tipo de WhatsApp' }}
                  >
                    <ListItem id="whatsapp">Todos</ListItem>
                    <ListItem id="whatsapp-chat">Chats</ListItem>
                    <ListItem id="whatsapp-group">Grupos</ListItem>
                  </Select>
                )
              }
            />
          )}
        </Panel>
      </Column>
    </PageBody>
  );
}
