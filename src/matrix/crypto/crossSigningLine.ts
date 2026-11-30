/**
 * The one status line each cross-signing state change earns (WFE-384),
 * translated at the moment it is made. `unknown` says nothing: it only means
 * the setup started.
 */
import type { CrossSigningState } from './crossSigningStore';
import { t } from '../../i18n/translate';
import type { LineLevel } from '../../state/buffer';

/** A client line: how loud it is and what it says. */
type CrossSigningLine = { readonly level: LineLevel; readonly text: string };

/** Who the line is about and where the account page is. */
type LineSubject = { readonly handle: string; readonly accountUrl: string };

/** The line for an account reaching {@link state}; null when the state needs none. */
export function crossSigningLine(
  state: CrossSigningState,
  subject: LineSubject,
): CrossSigningLine | null {
  switch (state) {
    case 'unknown':
      return null;
    case 'ready':
      return { level: 'info', text: t('matrix.cross_signing_ready', subject) };
    case 'needsVerification':
      return { level: 'warn', text: t('matrix.cross_signing_needs_verification', subject) };
    case 'resetRequired':
      return { level: 'warn', text: t('matrix.cross_signing_reset_required', subject) };
    case 'error':
      return { level: 'warn', text: t('matrix.cross_signing_error', subject) };
  }
}
