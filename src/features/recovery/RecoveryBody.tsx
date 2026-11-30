/**
 * What the recovery window shows for each stage (WFE-392): the wait while it
 * looks, the offer to set recovery up, the key shown once, the status of a
 * recovery that exists (its key id, and that the key is never shown again) and
 * the two ways it can go wrong.
 */

import type { JSX } from 'react';

import { type ActionButton, Actions } from './Actions';
import { KeyView } from './KeyView';
import styles from './Recovery.module.css';
import type { Recovery } from './useRecovery';
import { useT } from '../../i18n/I18nProvider';
import type { MessageKey, MessageValues } from '../../i18n/messages';

/** Some lines of text, each with its message and values, over a row of {@link buttons}. */
function Lines(props: {
  readonly lines: readonly (readonly [MessageKey, MessageValues?])[];
  readonly buttons: readonly ActionButton[];
}): JSX.Element {
  const t = useT();
  return (
    <>
      {props.lines.map(([line, values]) => (
        <p key={line} className={styles['line']}>
          {t(line, values)}
        </p>
      ))}
      {props.buttons.length === 0 ? null : <Actions buttons={props.buttons} />}
    </>
  );
}

/** The offer to set recovery up with {@link props.setUp}, or to leave it with {@link props.close}. */
function Offer(props: { readonly setUp: () => void; readonly close: () => void }): JSX.Element {
  return (
    <Lines
      lines={[['features.recovery.none']]}
      buttons={[
        { label: 'features.recovery.set_up', onPress: props.setUp },
        { label: 'features.recovery.later', onPress: props.close },
      ]}
    />
  );
}

/** The body of the window of {@link props.recovery}; {@link props.close} shuts the window. */
export function RecoveryBody(props: {
  readonly recovery: Recovery;
  readonly close: () => void;
}): JSX.Element {
  const { view, setUp, acknowledge } = props.recovery;
  const { close } = props;
  const closing: ActionButton = { label: 'features.recovery.close', onPress: close };
  switch (view.kind) {
    case 'checking':
      return <Lines lines={[['features.recovery.checking']]} buttons={[]} />;
    case 'working':
      return <Lines lines={[['features.recovery.working']]} buttons={[]} />;
    case 'none':
      return <Offer setUp={setUp} close={close} />;
    case 'showing':
      return (
        <KeyView
          recoveryKey={view.recoveryKey}
          onDone={() => {
            acknowledge();
            close();
          }}
        />
      );
    case 'exists':
      return (
        <Lines
          lines={[
            ['features.recovery.exists', { keyId: view.keyId }],
            ['features.recovery.never_again'],
          ]}
          buttons={[closing]}
        />
      );
    case 'failed':
      return (
        <Lines
          lines={[['features.recovery.failed']]}
          buttons={[{ label: 'features.recovery.retry', onPress: setUp }, closing]}
        />
      );
    case 'error':
      return <Lines lines={[['features.recovery.error']]} buttons={[closing]} />;
  }
}
