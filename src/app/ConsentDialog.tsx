/**
 * The box that asks once how far an account opts in to Connected (decision
 * 28): a radio per level, a line saying what the chosen one means, then `Save`
 * and `Later`. Focus opens on the chosen radio, Enter there saves, Escape asks
 * for later. Presentational: saving and putting off belong to the caller.
 */
import { useId, useRef, useState } from 'react';
import type { JSX } from 'react';

import styles from './ConsentDialog.module.css';
import { useT } from '../i18n/I18nProvider';
import type { ChosenConsent } from '../state/connectedConsentSave';
import { Overlay } from '../ui/Overlay';
import { RadioFieldset } from '../ui/RadioFieldset';
import { useChosenFocus } from '../ui/useDigitSelect';

/** The levels, in the order shown. */
const LEVELS: readonly ChosenConsent[] = ['off', 'connected', 'learning'];

/** What the dialog shows and reports. */
export type ConsentDialogProps = {
  /** The handle of the account asked about. */
  readonly handle: string;
  /** Whether the choice is on its way to the server. */
  readonly saving: boolean;
  /** Why the last save failed, or null. */
  readonly error: string | null;
  /** Called with the chosen level by `Save` and by Enter. */
  readonly onSave: (consent: ChosenConsent) => void;
  /** Called by `Later` and by Escape. */
  readonly onLater: () => void;
};

/** Whether {@link value} is a level this dialog offers. */
function isChosenConsent(value: string): value is ChosenConsent {
  return LEVELS.some((level) => level === value);
}

/** Props of {@link ConsentChoice}. */
type ConsentChoiceProps = {
  readonly handle: string;
  readonly consent: ChosenConsent;
  readonly onChange: (consent: ChosenConsent) => void;
  /** The id of the line explaining the chosen level. */
  readonly helpId: string;
};

/** The radios, and under them what the chosen level means. */
function ConsentChoice(props: ConsentChoiceProps): JSX.Element {
  const { handle, consent, onChange, helpId } = props;
  const t = useT();
  return (
    <>
      <RadioFieldset
        legend={t('app.consent.legend', { handle })}
        name="consent"
        onChange={(value) => {
          for (const level of [value].filter(isChosenConsent)) {
            onChange(level);
          }
        }}
        options={LEVELS.map((value) => ({ value, label: t(`app.consent.${value}`) }))}
        value={consent}
      />
      <p className={styles['help']} id={helpId}>
        {t(`app.consent.${consent}_help`)}
      </p>
    </>
  );
}

/** `Save`, which submits, then `Later`, which never does. */
function ConsentButtons(props: Pick<ConsentDialogProps, 'saving' | 'onLater'>): JSX.Element {
  const t = useT();
  return (
    <div className={styles['buttons']}>
      <button className={styles['primary']} disabled={props.saving} type="submit">
        {t('app.consent.save')}
      </button>
      <button className={styles['button']} onClick={props.onLater} type="button">
        {t('app.consent.later')}
      </button>
    </div>
  );
}

/** The dialog asking how Connected should work. */
export function ConsentDialog(props: ConsentDialogProps): JSX.Element {
  const { handle, saving, error, onSave, onLater } = props;
  const [consent, setConsent] = useState<ChosenConsent>('connected');
  const formRef = useRef<HTMLFormElement | null>(null);
  const helpId = useId();
  const t = useT();
  const title = t('app.consent.title');
  // A failed save leaves focus on a button that was disabled, outside the box's keys.
  useChosenFocus(formRef, 'consent', error);

  return (
    <Overlay describedBy={helpId} label={title} onClose={onLater}>
      <form
        className={styles['form']}
        onSubmit={(event) => {
          event.preventDefault();
          onSave(consent);
        }}
        ref={formRef}
      >
        <h2 className={styles['title']}>{title}</h2>
        <ConsentChoice consent={consent} handle={handle} helpId={helpId} onChange={setConsent} />
        {error === null ? null : (
          <p className={styles['error']} role="alert">
            {error}
          </p>
        )}
        <ConsentButtons onLater={onLater} saving={saving} />
      </form>
    </Overlay>
  );
}
