import { useMessages } from '@/components/hooks';
import { Plus } from '@/components/icons';
import { DialogButton } from '@/components/input/DialogButton';
import { LinkEditForm } from './LinkEditForm';
import { LinksUpgradePlaceholder } from './LinksUpgradePlaceholder';

export function LinkAddButton({
  teamId,
  upgradeRequired = false,
  whatsapp = false,
}: {
  teamId?: string;
  upgradeRequired?: boolean;
  whatsapp?: boolean;
}) {
  const { t, labels } = useMessages();

  return (
    <DialogButton
      icon={<Plus />}
      label={t(labels.addLink)}
      variant="primary"
      width={whatsapp ? 'min(960px, calc(100vw - 40px))' : '600px'}
    >
      {({ close }) =>
        upgradeRequired ? (
          <LinksUpgradePlaceholder onClose={close} />
        ) : (
          <LinkEditForm teamId={teamId} onClose={close} whatsapp={whatsapp} />
        )
      }
    </DialogButton>
  );
}
