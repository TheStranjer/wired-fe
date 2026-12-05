/**
 * The question after reading elsewhere (decision 22): go to the newer place, or
 * stay. Go there comes first, with the focus; Escape means Stay here.
 */
import type { JSX } from 'react';

import { formatClock } from '../i18n/format';
import { useLocale, useT } from '../i18n/I18nProvider';
import type { PlacePost } from '../state/placeName';
import { useAppState } from '../state/StateContext';
import { ConfirmDialog } from '../ui/ConfirmDialog';

/** What the dialog names, and what its answers do. */
type PlaceAskDialogProps = {
  /** The account's full handle, without its leading `@`. */
  readonly handle: string;
  /** The post gone to; null when it could not be fetched. */
  readonly post: PlacePost | null;
  readonly onGo: () => void;
  readonly onStay: () => void;
};

/** The modal question for one account. */
export function PlaceAskDialog(props: PlaceAskDialogProps): JSX.Element {
  const { handle: account, post, onGo, onStay } = props;
  const t = useT();
  const locale = useLocale();
  const { clockFormat } = useAppState().settings;
  const message =
    post === null
      ? t('app.place.ask_newer', { account })
      : t('app.place.ask_post', {
          account,
          author: post.author,
          time: formatClock(locale, post.at, clockFormat),
        });
  return (
    <ConfirmDialog
      cancelLabel={t('app.place.stay')}
      confirmFirst
      confirmLabel={t('app.place.go')}
      message={message}
      onCancel={onStay}
      onConfirm={onGo}
      title={t('app.place.title')}
    />
  );
}
