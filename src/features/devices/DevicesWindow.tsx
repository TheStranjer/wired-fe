/**
 * The devices window (WFE-402, decision 13, docs/MATRIX.md): the sessions of
 * one Matrix account, `{ kind: 'devices', accountKey, target: <the account
 * key> }`. This session comes first, marked, then the others by when they were
 * last seen; each row has its verified mark from the Olm machine and its
 * actions (./DeviceRow). A banner offers to verify this session while the
 * account's cross-signing says it needs it (./Banner). Verify runs `/verify
 * <id>` through the line runner, so the mouse and the command line do the same
 * thing (decision 6); what that command refuses is said under the list.
 */

import type { JSX } from 'react';

import { Banner } from './Banner';
import { deviceEntries } from './deviceEntries';
import { DeviceRow } from './DeviceRow';
import styles from './Devices.module.css';
import { useDeviceList } from './useDeviceList';
import { useCrossSigning, useDeviceTrust } from './useDeviceTrust';
import type { MatrixSession } from '../../api/matrix/request';
import { useT } from '../../i18n/I18nProvider';
import { accountPageUrl } from '../../lib/accountPage';
import { matrixMediaSession } from '../../state/roomWindow';
import { accountByKey } from '../../state/selectors';
import { useAppState } from '../../state/StateContext';
import { useRunLine } from '../../views/useRunLine';

/** Who the window lists the sessions of. */
type Owner = {
  readonly accountKey: string;
  readonly userId: string;
  readonly deviceId: string;
  readonly origin: string;
  readonly session: MatrixSession;
};

/** The list of {@link Owner}'s sessions, with its banner and what the line runner refused. */
function Devices({ owner }: { readonly owner: Owner }): JSX.Element {
  const t = useT();
  const { load, reload } = useDeviceList(owner.session);
  const devices = load.status === 'ready' ? load.devices : null;
  const trust = useDeviceTrust(owner.accountKey, owner.userId, devices);
  const crossSigning = useCrossSigning(owner.accountKey);
  const { run, refusal } = useRunLine();
  return (
    <div className={styles['pane']}>
      <Banner
        state={crossSigning}
        onVerify={() => {
          run('/recovery');
        }}
      />
      {load.status === 'loading' ? (
        <p className={styles['notice']}>{t('features.devices.loading')}</p>
      ) : null}
      {load.status === 'failed' ? (
        <p className={styles['error']}>{t('features.devices.failed', { reason: load.reason })}</p>
      ) : null}
      <ul className={styles['list']} aria-label={t('features.devices.list_label')}>
        {deviceEntries(devices ?? [], trust, owner.deviceId).map((entry) => (
          <DeviceRow
            key={entry.deviceId}
            entry={entry}
            session={owner.session}
            accountUrl={accountPageUrl(owner.origin)}
            onChanged={reload}
            onVerify={(deviceId) => {
              run(`/verify ${deviceId}`);
            }}
          />
        ))}
      </ul>
      {refusal === null ? null : <p className={styles['error']}>{refusal}</p>}
    </div>
  );
}

/** The devices window {@link windowId}: the sessions of its account, or a notice when the account has no Matrix session. */
export function DevicesWindow({ windowId }: { readonly windowId: string }): JSX.Element {
  const state = useAppState();
  const t = useT();
  const accountKey =
    state.windows.windows.find((win) => win.id === windowId)?.ref.accountKey ?? null;
  const account = accountByKey(state, accountKey);
  const matrix = account?.matrix ?? null;
  const session = matrixMediaSession(state, accountKey);
  if (account === null || matrix === null || session === null) {
    return <p className={styles['notice']}>{t('features.devices.unavailable')}</p>;
  }
  const { userId, deviceId } = matrix;
  return (
    <Devices
      owner={{ accountKey: account.key, userId, deviceId, origin: account.origin, session }}
    />
  );
}
