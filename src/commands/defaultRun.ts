/**
 * What `/default` does, by itself or through `/as` (decision 6, decision 28):
 * with no word it prints the timeline the posting account starts on; with one
 * it saves that choice. A word that is no timeline, or one the account cannot
 * show, is refused without a request.
 */

import { describeDefaultError } from './defaultTimelineError';
import { NOT_LOGGED_IN, OK, fail } from './outcome';
import type { CommandContext, CommandDefinition, CommandOutcome } from './types';
import type { StoredAccount } from '../accounts/accountStore';
import type { SettingsStoreError } from '../api/endpoints/settingsStore';
import type { ConnectedConsent } from '../api/schemas/connectedPreferences';
import { DEFAULT_TIMELINES } from '../api/schemas/sharedSettings';
import { type Capabilities, hasFeature } from '../capabilities/capabilities';
import { t } from '../i18n/translate';
import { consentOf } from '../state/connectedConsent';
import {
  type DefaultDeps,
  readDefaultTimeline,
  writeDefaultTimeline,
} from '../state/defaultTimelineStore';
import { effectiveDefault } from '../state/effectiveDefault';
import { postingAccount } from '../state/postingAccount';
import { activeAccount, capabilitiesFor } from '../state/selectors';
import { activeWindow } from '../windows/model';

/** The account the command acts as, what it can show, and where the choice is kept. */
type Acting = {
  readonly account: StoredAccount;
  readonly capabilities: Capabilities;
  readonly consent: ConnectedConsent | null | undefined;
  readonly deps: DefaultDeps;
  readonly context: CommandContext;
};

/** The failure that says why {@link error} stopped the command. */
function failed(error: SettingsStoreError): CommandOutcome {
  return fail(t('commands.defs.default.failed', { error: describeDefaultError(error) }));
}

/** Print the timeline the account starts on, and the choice it stands in for, if any. */
async function show({
  account,
  capabilities,
  consent,
  deps,
  context,
}: Acting): Promise<CommandOutcome> {
  const answer = await readDefaultTimeline(account, deps);
  if (!answer.ok) {
    return failed(answer.error);
  }
  const chosen = answer.value;
  const used = effectiveDefault(chosen, capabilities, consent);
  context.print(t('commands.defs.default.current', { timeline: used }));
  if (chosen !== null && chosen !== used) {
    context.print(t('commands.defs.default.falls_back', { timeline: chosen }));
  }
  return OK;
}

/** Save the timeline {@link word} names, when the account can show it. */
async function choose(word: string, acting: Acting): Promise<CommandOutcome> {
  const { account, capabilities, consent, deps, context } = acting;
  const value = DEFAULT_TIMELINES.find((timeline) => timeline === word);
  if (value === undefined) {
    return fail(t('commands.defs.default.usage'));
  }
  if (effectiveDefault(value, capabilities, consent) !== value) {
    return fail(t('commands.defs.default.unavailable', { timeline: value }));
  }
  const answer = await writeDefaultTimeline(account, value, deps);
  if (!answer.ok) {
    return failed(answer.error);
  }
  context.print(t('commands.defs.default.set', { timeline: value }));
  return OK;
}

/** Who the command acts as without `/as`: who the focused window posts as, else the active one. */
function posting(context: CommandContext): StoredAccount | null {
  const win = activeWindow(context.windows);
  return postingAccount(context.state, win)?.account ?? activeAccount(context.state);
}

/** The run of `/default`, by itself or {@link as} another account. */
export function defaultRun(as: StoredAccount | null = null): CommandDefinition['run'] {
  return async (args, context) => {
    const account = as ?? posting(context);
    if (account === null) {
      return NOT_LOGGED_IN;
    }
    // Unread capabilities say nothing about where the choice is kept, so nothing is read or saved.
    const capabilities = capabilitiesFor(context.state, account.key);
    if (capabilities === null) {
      return fail(t('commands.defs.default.not_ready'));
    }
    const hasSettingsStore = hasFeature(capabilities, 'settingsStore');
    const acting: Acting = {
      account,
      capabilities,
      consent: consentOf(context.state, account.key),
      deps: { store: context.stores.settings, hasSettingsStore },
      context,
    };
    const word = args.trim().toLowerCase();
    return word === '' ? await show(acting) : await choose(word, acting);
  };
}
