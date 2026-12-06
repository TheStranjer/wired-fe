/**
 * An author's picture or display name as a button that opens their profile
 * (WFE-481). Purely presentational: what opening means, and where the window
 * goes, is up to the caller, which passes onOpen and gets the click's
 * modifiers, by the primary or the middle button, exactly like {@link Nick}.
 * The button is dressed as plain content so the layout never shifts.
 */
import type { JSX, ReactNode } from 'react';

import { onMiddleClick } from './middleClick';
import styles from './ProfileButton.module.css';
import { useT } from '../i18n/I18nProvider';
import type { ClickModifiers } from '../lib/clickModifiers';

/** Props of {@link ProfileButton}. */
export type ProfileButtonProps = {
  /** The account's full handle, e.g. "@alice@m.example", for the accessible name. */
  readonly handle: string;
  /** Called with the click when the button is pressed. */
  readonly onOpen: (click: ClickModifiers) => void;
  /** A picture sits in a block of its own; a name runs on in the line. */
  readonly form: 'picture' | 'name';
  /** The visible name a name button shows, as plain text: the accessible name
   * must contain the visible text, so it carries the name too. */
  readonly name?: string;
  /** The picture or the name. */
  readonly children: ReactNode;
};

/** The picture or name as a button to the account's profile. */
export function ProfileButton(props: ProfileButtonProps): JSX.Element {
  const { handle, onOpen, form, name, children } = props;
  const t = useT();
  const label =
    name === undefined
      ? t('ui.profile_button.open', { handle })
      : t('ui.profile_button.open_named', { name, handle });
  return (
    <button
      aria-label={label}
      className={[styles['button'], styles[form]].join(' ')}
      onAuxClick={onMiddleClick(onOpen)}
      onClick={onOpen}
      type="button"
    >
      {children}
    </button>
  );
}
