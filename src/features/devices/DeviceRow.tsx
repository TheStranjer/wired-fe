/**
 * One session in the devices window (WFE-402): its facts, then its actions or
 * the inline rename form, then what a sign-out left to say. Verify runs
 * `/verify <id>` through the line runner (decision 6), which the window lends.
 */

import { type JSX, useState } from 'react';

import { DeviceActions } from './DeviceActions';
import type { DeviceEntry } from './deviceEntries';
import { DeviceInfo } from './DeviceInfo';
import styles from './Devices.module.css';
import { RenameForm } from './RenameForm';
import { SignOutNotice } from './SignOutNotice';
import { useSignOut } from './useSignOut';
import type { MatrixSession } from '../../api/matrix/request';

/** What a row needs from its window. */
export type RowProps = {
  readonly entry: DeviceEntry;
  readonly session: MatrixSession;
  /** The account-management page, for a sign-out the homeserver will not do for a client. */
  readonly accountUrl: string;
  /** Called after the homeserver changed this session (renamed or signed out), to load the list again. */
  readonly onChanged: () => void;
  /** Called to verify the session with the given device id. */
  readonly onVerify: (deviceId: string) => void;
};

/** The row of {@link RowProps.entry}. */
export function DeviceRow(props: RowProps): JSX.Element {
  const { entry, session, onChanged } = props;
  const [renaming, setRenaming] = useState(false);
  const signOut = useSignOut(session, entry.deviceId, onChanged);
  const name = entry.name ?? entry.deviceId;
  const closeRename = (renamed: boolean): void => {
    setRenaming(false);
    if (renamed) {
      onChanged();
    }
  };
  return (
    <li className={styles['row']}>
      <DeviceInfo entry={entry} />
      {renaming ? (
        <RenameForm entry={entry} session={session} onClose={closeRename} />
      ) : (
        <DeviceActions
          entry={entry}
          name={name}
          onRename={() => {
            setRenaming(true);
          }}
          onVerify={() => {
            props.onVerify(entry.deviceId);
          }}
          onSignOut={signOut.run}
        />
      )}
      <SignOutNotice state={signOut.state} name={name} accountUrl={props.accountUrl} />
    </li>
  );
}
