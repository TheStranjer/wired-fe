/**
 * Renaming one session from the devices window (WFE-402): `PUT
 * /v3/devices/{id}` with the new display name. A refusal is kept as one
 * translated line, for the form to show and leave open for another try.
 */

import { type SubmitEvent, useState } from 'react';

import type { DeviceEntry } from './deviceEntries';
import { describeApiError } from '../../api/errors';
import { updateDevice } from '../../api/matrix/devices';
import type { MatrixSession } from '../../api/matrix/request';
import { useT } from '../../i18n/I18nProvider';

/** What renaming needs: the session, the homeserver, and what to do once it is renamed. */
type Target = {
  readonly entry: DeviceEntry;
  readonly session: MatrixSession;
  /** What the session is called in the refusal line. */
  readonly label: string;
  readonly onRenamed: () => void;
};

/** The submit handler that sends {@link name} as the new name of {@link Target.entry}, and the line saying why it was refused. */
export function useRename(
  target: Target,
  name: string,
): {
  readonly save: (event: SubmitEvent<HTMLFormElement>) => void;
  readonly failure: string | null;
} {
  const t = useT();
  const [failure, setFailure] = useState<string | null>(null);
  const { entry, session, label, onRenamed } = target;
  const save = (event: SubmitEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const body = JSON.stringify({ display_name: name.trim() });
    void updateDevice(session, { deviceId: entry.deviceId, body }).then((result) => {
      if (result.ok) {
        onRenamed();
      } else {
        setFailure(
          t('features.devices.rename_failed', {
            name: label,
            reason: describeApiError(result.error),
          }),
        );
      }
    });
  };
  return { save, failure };
}
