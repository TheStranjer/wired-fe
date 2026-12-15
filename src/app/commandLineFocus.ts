/**
 * Gives the keyboard to the command line when a modal box closes with nothing
 * focused behind it: a page that was just loaded has focus on no field, so the
 * box has nothing to hand focus back to. The line is found by its accessible
 * name, which the input line and this module share.
 */

import { t } from '../i18n/translate';

/** Focus the command line unless some element already holds focus. */
export function focusCommandLine(): void {
  if (document.activeElement !== document.body) {
    return;
  }
  const name = t('ui.input_line.label').replaceAll('\\', '\\\\').replaceAll('"', '\\"');
  document.querySelector<HTMLInputElement>(`input[aria-label="${name}"]`)?.focus();
}
