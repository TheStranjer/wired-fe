/**
 * What `/discover` does, by itself or through `/as` (decision 6, decision
 * 28): with no word it prints the account's Connected preferences; `consent`,
 * `filter` and `languages` change one of them and print the result. It acts
 * as the posting account, whose instance must carry `connectedSettings`. A
 * word it cannot send is refused without a request. Every answer puts the
 * account's consent into the app state.
 */

import { NOT_LOGGED_IN, OK, fail } from './outcome';
import type { CommandContext, CommandDefinition, CommandOutcome } from './types';
import { splitFirstWord } from './words';
import type { StoredAccount } from '../accounts/accountStore';
import {
  type PreferencesPatch,
  getPreferences,
  putPreferences,
} from '../api/endpoints/connectedPreferences';
import { type ApiError, describeApiError } from '../api/errors';
import type {
  ChosenConsent,
  ConnectedConsent,
  ConnectedPreferences,
} from '../api/schemas/connectedPreferences';
import type { ApiSession } from '../api/session';
import { requireFeature } from '../capabilities/requireFeature';
import { literals } from '../i18n/messages';
import { t } from '../i18n/translate';
import type { Result } from '../lib/result';
import { type LanguagesError, badLanguageCode, parseLanguages } from '../state/discoverLanguages';
import { postingAccount } from '../state/postingAccount';
import { activeAccount } from '../state/selectors';
import { activeWindow } from '../windows/model';

/** The account the command acts as, its session, and where it prints. */
type Acting = {
  readonly accountKey: string;
  readonly session: ApiSession;
  readonly context: CommandContext;
};

/** One line about the preferences. */
type Line = (preferences: ConnectedPreferences) => string;

/** The levels `consent` takes; `device` is Wired Droid's alone. */
const CONSENTS: readonly ChosenConsent[] = ['off', 'connected', 'learning'];

/** Where the account stands on consent; `none` before it has chosen. */
function consentLine({ consent }: ConnectedPreferences): string {
  const stands: ConnectedConsent | 'none' = consent ?? 'none';
  return t('commands.defs.discover.consent_line', { consent: stands });
}

/** Whether the language filter is on, and what it keeps. */
function filterLine({ languageFilter }: ConnectedPreferences): string {
  const { enabled, languages } = languageFilter;
  return t('commands.defs.discover.filter_line', {
    enabled: enabled ? 'on' : 'off',
    languages: languages.join(', '),
  });
}

/** Keep the consent of {@link answer} and print {@link lines} of it, or fail with why there are none. */
function report(
  answer: Result<ConnectedPreferences, ApiError>,
  { accountKey, context }: Acting,
  lines: readonly Line[],
): CommandOutcome {
  if (!answer.ok) {
    const error = describeApiError(answer.error);
    return fail(t('commands.defs.discover.failed', { error }));
  }
  context.dispatch({ type: 'connectedConsent', accountKey, consent: answer.value.consent });
  for (const line of lines) {
    context.print(line(answer.value));
  }
  return OK;
}

/** Send {@link patch} and print the line it changed. */
async function change(
  patch: PreferencesPatch,
  acting: Acting,
  line: Line,
): Promise<CommandOutcome> {
  return report(await putPreferences(acting.session, patch), acting, [line]);
}

/** The words matched none of the command's forms. */
function usageError(): CommandOutcome {
  return fail(t('commands.defs.discover.usage'));
}

/** `consent <level>`. */
async function setConsent(args: string, acting: Acting): Promise<CommandOutcome> {
  const word = args.trim().toLowerCase();
  if (word === '' || /\s/u.test(word)) {
    return usageError();
  }
  const consent = CONSENTS.find((one) => one === word);
  return consent === undefined
    ? fail(t('commands.defs.discover.bad_consent', literals(...CONSENTS)))
    : await change({ consent }, acting, consentLine);
}

/** `filter on|off`. */
async function setFilter(args: string, acting: Acting): Promise<CommandOutcome> {
  const word = args.trim().toLowerCase();
  if (word !== 'on' && word !== 'off') {
    return usageError();
  }
  return await change({ languageFilter: { enabled: word === 'on' } }, acting, filterLine);
}

/** Why the codes of {@link text} are refused. */
function languagesRefusal(error: LanguagesError, text: string): string {
  switch (error) {
    case 'badCode':
      return t('commands.defs.discover.bad_code', { code: String(badLanguageCode(text)) });
    case 'tooMany':
      return t('commands.defs.discover.too_many');
    case 'empty':
      return t('commands.defs.discover.no_languages');
  }
}

/** `languages <codes>`. */
async function setLanguages(args: string, acting: Acting): Promise<CommandOutcome> {
  const parsed = parseLanguages(args);
  return parsed.ok
    ? await change({ languageFilter: { languages: parsed.value } }, acting, filterLine)
    : fail(languagesRefusal(parsed.error, args));
}

/** Run the form in {@link args} as {@link acting}. */
async function dispatchWord(args: string, acting: Acting): Promise<CommandOutcome> {
  const [word, rest] = splitFirstWord(args);
  switch (word.toLowerCase()) {
    case '':
      return report(await getPreferences(acting.session), acting, [consentLine, filterLine]);
    case 'consent':
      return await setConsent(rest, acting);
    case 'filter':
      return await setFilter(rest, acting);
    case 'languages':
      return await setLanguages(rest, acting);
    default:
      return usageError();
  }
}

/** Who the command acts as without `/as`: who the focused window posts as, else the active one. */
function posting(context: CommandContext): StoredAccount | null {
  const win = activeWindow(context.windows);
  return postingAccount(context.state, win)?.account ?? activeAccount(context.state);
}

/** The run of `/discover`, by itself or {@link as} another account. */
export function discoverRun(as: StoredAccount | null = null): CommandDefinition['run'] {
  return async (args, context) => {
    const account = as ?? posting(context);
    if (account === null) {
      return NOT_LOGGED_IN;
    }
    const gate = requireFeature(context, account.key, 'connectedSettings');
    if (!gate.ok) {
      return fail(gate.error);
    }
    const session = { origin: account.origin, token: account.token };
    return await dispatchWord(args, { accountKey: account.key, session, context });
  };
}
