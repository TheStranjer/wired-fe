/** The question a scheduled row asks before cancelling its post (decision 25). */

import type { JSX } from 'react';
import { createPortal } from 'react-dom';

import { useT } from '../../i18n/I18nProvider';
import { ConfirmDialog } from '../../ui/ConfirmDialog';

/** The post's time as shown, and what each answer does. */
type CancelDialogProps = {
  readonly time: string;
  readonly onConfirm: () => void;
  readonly onClose: () => void;
};

/** The confirmation, outside the pane so it covers the page. */
export function CancelDialog({ time, onConfirm, onClose }: CancelDialogProps): JSX.Element {
  const t = useT();
  return createPortal(
    <ConfirmDialog
      cancelLabel={t('features.scheduled.cancel_keep')}
      confirmLabel={t('features.scheduled.cancel_confirm')}
      danger
      message={t('features.scheduled.cancel_message')}
      onCancel={onClose}
      onConfirm={() => {
        onClose();
        onConfirm();
      }}
      title={t('features.scheduled.cancel_title', { time })}
    />,
    document.body,
  );
}
