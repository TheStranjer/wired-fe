/**
 * The whois window of a Matrix user (WFE-379, decision 13): a `profile` window
 * whose target is a Matrix user id (src/state/matrixWhois). It shows the
 * profile the homeserver has (`GET /v3/profile/{userId}`: display name and
 * avatar, the avatar loaded as an authenticated media request), the user id,
 * the presence `/sync` reported, the rooms the viewer shares with the user
 * from local state, and the actions: Message, and Invite, Kick and Ban where
 * the focused room allows them (./MatrixWhoisActions).
 */

import type { JSX } from 'react';

import styles from './MatrixWhois.module.css';
import { MatrixWhoisActions } from './MatrixWhoisActions';
import { PresenceLine, SharedRooms } from './MatrixWhoisParts';
import { useMatrixProfile } from './useMatrixProfile';
import { useT } from '../../i18n/I18nProvider';
import {
  type WhoisTarget,
  presenceOf,
  roomWindowNumber,
  sharedRooms,
  whoisActions,
} from '../../state/matrixWhois';
import { matrixMediaSession, matrixUserId } from '../../state/roomWindow';
import { windowAccountKey } from '../../state/selectors';
import { useAppState } from '../../state/StateContext';
import { MatrixAvatar } from '../../views/MatrixAvatar';
import { MatrixMediaProvider } from '../../views/MatrixMediaContext';

/** The whois window {@link windowId} of the Matrix user {@link target} names. */
export function MatrixWhois(props: {
  readonly windowId: string;
  readonly target: WhoisTarget;
}): JSX.Element {
  const { windowId, target } = props;
  const state = useAppState();
  const t = useT();
  const accountKey = windowAccountKey(state, windowId);
  const { profile, failure } = useMatrixProfile(accountKey, target.userId);
  const name = profile?.displayName ?? target.userId;
  return (
    <div className={styles['whois']}>
      <MatrixMediaProvider session={matrixMediaSession(state, accountKey)}>
        <MatrixAvatar mxc={profile?.avatarUrl ?? null} name={name} size="large" />
      </MatrixMediaProvider>
      <p className={styles['name']}>{name}</p>
      <p className={styles['line']}>{target.userId}</p>
      {profile === null && failure === null ? (
        <p className={styles['line']}>{t('features.profile.loading')}</p>
      ) : null}
      {failure === null ? null : <p className={styles['error']}>{failure}</p>}
      <PresenceLine presence={presenceOf(state, accountKey, target.userId)} />
      <SharedRooms rooms={sharedRooms(state, accountKey, target.userId)} />
      <MatrixWhoisActions
        actions={whoisActions(state, accountKey, target)}
        isMe={target.userId === matrixUserId(state, accountKey)}
        roomNumber={roomWindowNumber(state, accountKey, target)}
        userId={target.userId}
      />
    </div>
  );
}
