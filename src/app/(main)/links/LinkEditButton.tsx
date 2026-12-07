import { Icon } from '@umami/react-zen';
import { LinkButton } from '@/components/common/LinkButton';
import { useMessages, useNavigation } from '@/components/hooks';
import { Edit } from '@/components/icons';
import { DialogButton } from '@/components/input/DialogButton';
import { LinkEditForm } from './LinkEditForm';

export function LinkEditButton({
  linkId,
  whatsapp = false,
}: {
  linkId: string;
  whatsapp?: boolean;
}) {
  const { t, labels } = useMessages();
  const { renderUrl } = useNavigation();

  if (whatsapp) {
    return (
      <DialogButton
        icon={<Edit />}
        aria-label={t(labels.edit)}
        title={t(labels.edit)}
        variant="quiet"
        width="min(960px, calc(100vw - 40px))"
      >
        {({ close }) => <LinkEditForm linkId={linkId} whatsapp onClose={close} />}
      </DialogButton>
    );
  }

  return (
    <LinkButton
      href={renderUrl(`/links/${linkId}/edit`, false)}
      aria-label={t(labels.edit)}
      variant="quiet"
    >
      <Icon>
        <Edit />
      </Icon>
    </LinkButton>
  );
}
