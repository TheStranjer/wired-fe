/**
 * The scrobble form (decision 23): the track's fields, the audience and Send,
 * with the last refusal underneath. Ctrl+Enter in any field sends; the link may
 * be looked up to fill the others. It looks the same in both densities.
 */

import type { JSX, KeyboardEvent } from 'react';

import styles from './Scrobble.module.css';
import { TrackFields } from './TrackFields';
import { useScrobbleSend } from './useScrobbleSend';
import { useTrackLookup } from './useTrackLookup';
import type { StoredAccount } from '../../accounts/accountStore';
import { useT } from '../../i18n/I18nProvider';
import { canSend } from '../../state/scrobbleDraft';
import {
  type ScrobbleForm as Form,
  scrobbleAudience,
  scrobbleForm,
} from '../../state/scrobbleForm';
import { useAppDispatch, useAppState } from '../../state/StateContext';
import { Glyph } from '../../ui/Glyph';
import { VisibilitySelect } from '../../views/VisibilitySelect';

/** The Send button: an hourglass while the post is on its way. */
function SendButton(props: { readonly form: Form; readonly send: () => void }): JSX.Element {
  const t = useT();
  return (
    <button
      aria-label={t('features.scrobble.send')}
      className={styles['send']}
      disabled={!canSend(props.form)}
      onClick={props.send}
      type="button"
    >
      <Glyph name={props.form.sending ? 'hourglass' : 'send'} />
    </button>
  );
}

/** The form of scrobble window {@link windowId}, posting as {@link account}. */
export function ScrobbleForm(props: {
  readonly windowId: string;
  readonly account: StoredAccount;
}): JSX.Element {
  const { windowId, account } = props;
  const state = useAppState();
  const dispatch = useAppDispatch();
  const t = useT();
  const form = scrobbleForm(state, windowId);
  const send = useScrobbleSend(windowId, account);
  const lookUp = useTrackLookup(windowId);
  const edit = (patch: Partial<Form>): void => {
    dispatch({ type: 'scrobbleEdit', windowId, patch });
  };
  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'Enter' && event.ctrlKey) {
      event.preventDefault();
      send();
    }
  };
  const visibility = form.visibility ?? scrobbleAudience(state.settings.defaultVisibility);
  return (
    <form aria-label={t('features.scrobble.form_label')} className={styles['form']}>
      <TrackFields edit={edit} form={form} lookUp={lookUp} onKeyDown={onKeyDown} />
      <div className={styles['row']}>
        <VisibilitySelect
          allowLocal={false}
          fields={{ visibility }}
          lines
          onChange={(patch) => {
            edit({ visibility: scrobbleAudience(patch.visibility) });
          }}
          onKeyDown={onKeyDown}
        />
        <SendButton form={form} send={send} />
      </div>
      {form.error === null ? null : (
        <p className={styles['error']} role="alert">
          {form.error}
        </p>
      )}
    </form>
  );
}
