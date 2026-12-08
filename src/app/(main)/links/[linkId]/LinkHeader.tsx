import { Row } from '@umami/react-zen';
import { IconLabel } from '@/components/common/IconLabel';
import { LinkButton } from '@/components/common/LinkButton';
import { PageHeader } from '@/components/common/PageHeader';
import { useLink, useMessages, useNavigation, useSlug } from '@/components/hooks';
import { Edit, ExternalLink, Link } from '@/components/icons';
import { WhatsAppIcon } from '@/components/icons/WhatsAppIcon';
import { DialogButton } from '@/components/input/DialogButton';
import { LinkEditForm } from '../LinkEditForm';

export function LinkHeader({
  showActions = true,
  whatsapp = false,
}: {
  showActions?: boolean;
  whatsapp?: boolean;
}) {
  const link = useLink();

  return (
    <PageHeader
      title={link.name}
      description={link.type?.startsWith('whatsapp-') ? 'WhatsApp' : link.url}
      icon={whatsapp ? <WhatsAppIcon /> : <Link />}
    >
      {showActions && link.id && (
        <LinkHeaderActions
          linkId={link.id}
          slug={link.slug}
          domain={link.domains[0]?.domain.hostname}
          isDefaultDomainEnabled={link.isDefaultDomainEnabled}
          whatsapp={whatsapp}
        />
      )}
    </PageHeader>
  );
}

function LinkHeaderActions({
  linkId,
  slug,
  domain,
  isDefaultDomainEnabled,
  whatsapp,
}: {
  linkId: string;
  slug: string;
  domain?: string;
  isDefaultDomainEnabled: boolean;
  whatsapp: boolean;
}) {
  const { t, labels } = useMessages();
  const { renderUrl } = useNavigation();
  const { getSlugUrl } = useSlug('link');

  return (
    <Row alignItems="center" gap="3">
      {whatsapp ? (
        <DialogButton icon={<Edit />} label={t(labels.edit)} width="min(960px, calc(100vw - 40px))">
          {({ close }) => <LinkEditForm linkId={linkId} whatsapp onClose={close} />}
        </DialogButton>
      ) : (
        <LinkButton href={renderUrl(`/links/${linkId}/edit`, false)}>
          <IconLabel icon={<Edit />} label={t(labels.edit)} />
        </LinkButton>
      )}
      {(domain || isDefaultDomainEnabled) && (
        <LinkButton
          href={domain ? `https://${domain}/q/${slug}` : getSlugUrl(slug)}
          target="_blank"
          prefetch={false}
          asAnchor
        >
          <IconLabel icon={<ExternalLink />} label={t(labels.view)} />
        </LinkButton>
      )}
    </Row>
  );
}
