/**
 * What the verify-this-device window shows for each stage (WFE-396): the wait,
 * the choice between the recovery key and another device (with only the second
 * when the account has no secret storage), the field for the key, and the two
 * ends.
 */

import type { JSX } from 'react';

import { type ActionButton, Actions } from './Actions';
import { KeyForm } from './KeyForm';
import type { VerifyDevice } from './useVerifyDevice';
import styles from './VerifyDevice.module.css';
import { useT } from '../../i18n/I18nProvider';
import type { MessageKey } from '../../i18n/messages';

/** Some lines of text (messages, then {@link props.note} if there is one) over a row of {@link buttons}. */
function Lines(props: {
  readonly lines: readonly MessageKey[];
  readonly note?: string | null;
  readonly buttons: readonly ActionButton[];
}): JSX.Element {
  const t = useT();
  const note = props.note ?? null;
  const texts = [...props.lines.map((line) => t(line)), ...(note === null ? [] : [note])];
  return (
    <>
      {texts.map((text) => (
        <p key={text} className={styles['line']}>
          {text}
        </p>
      ))}
      {props.buttons.length === 0 ? null : <Actions buttons={props.buttons} />}
    </>
  );
}

/** The choice: the recovery key when the account has one, another device always. */
function Options(props: {
  readonly verify: VerifyDevice;
  readonly hasRecovery: boolean;
  readonly note: string | null;
  readonly closing: ActionButton;
}): JSX.Element {
  const { chooseKey, verifyElsewhere } = props.verify;
  const useKey: ActionButton = { label: 'features.verify_device.use_key', onPress: chooseKey };
  const elsewhere: ActionButton = {
    label: 'features.verify_device.other_device',
    onPress: verifyElsewhere,
  };
  return props.hasRecovery ? (
    <Lines
      lines={['features.verify_device.intro']}
      note={props.note}
      buttons={[useKey, elsewhere, props.closing]}
    />
  ) : (
    <Lines
      lines={['features.verify_device.intro', 'features.verify_device.no_storage']}
      note={props.note}
      buttons={[elsewhere, props.closing]}
    />
  );
}

/** The body of the window of {@link props.verify}; {@link props.close} shuts the window. */
export function VerifyDeviceBody(props: {
  readonly verify: VerifyDevice;
  readonly close: () => void;
}): JSX.Element {
  const { view, back, submit } = props.verify;
  const closing: ActionButton = { label: 'features.verify_device.close', onPress: props.close };
  switch (view.kind) {
    case 'checking':
      return <Lines lines={['features.verify_device.checking']} buttons={[]} />;
    case 'working':
      return <Lines lines={['features.verify_device.working']} buttons={[]} />;
    case 'ready':
      return <Lines lines={['features.verify_device.ready']} buttons={[closing]} />;
    case 'error':
      return <Lines lines={['features.verify_device.error']} buttons={[closing]} />;
    case 'entering':
      return <KeyForm problem={view.problem} onSubmit={submit} onBack={back} />;
    case 'options':
      return (
        <Options
          verify={props.verify}
          hasRecovery={view.hasRecovery}
          note={view.note}
          closing={closing}
        />
      );
  }
}
