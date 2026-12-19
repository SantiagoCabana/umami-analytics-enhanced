'use client';
import { Column, Dialog, Modal } from '@umami/react-zen';
import { useRouter, useSearchParams } from 'next/navigation';
import { ControlledDialog } from '@/components/common/ControlledDialog';
import { useMessages } from '@/components/hooks';
import { buildPath } from '@/lib/url';
import styles from './SessionModal.module.css';
import { SessionProfile } from './SessionProfile';

export function SessionProfileModal({
  websiteId,
  sessionId,
}: {
  websiteId: string;
  sessionId: string;
}) {
  const router = useRouter();
  const { t, labels } = useMessages();
  const searchParams = useSearchParams();

  const closeModal = () => {
    const query = Object.fromEntries(searchParams.entries());
    delete query.session;

    router.replace(buildPath(`/websites/${websiteId}/sessions`, query), { scroll: false });
  };

  const handleOpenChange = (isOpen: boolean) => {
    if (!isOpen) {
      closeModal();
    }
  };

  return (
    <ControlledDialog>
      <Modal className={styles.modal} isOpen onOpenChange={handleOpenChange}>
        <Column height="100%">
          <Dialog aria-label={t(labels.session)} className="h-full rounded-lg p-4 sm:p-6">
            <SessionProfile websiteId={websiteId} sessionId={sessionId} onClose={closeModal} />
          </Dialog>
        </Column>
      </Modal>
    </ControlledDialog>
  );
}
