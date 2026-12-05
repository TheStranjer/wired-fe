/** What the `/who` tests share: the account that asks and the window they expect. */
import { accountKey } from '../../accounts/accountStore';
import { WIRED_CAPABILITIES } from '../../capabilities/testCapabilities';
import type { EngagementTab } from '../../lib/engagementTab';
import { appReducer } from '../../state/reducer';
import type { CommandContext } from '../types';

const ORIGIN = 'https://wired.example';

/** The account of the home window. */
export const LAIN_KEY = accountKey(ORIGIN, '1');

/** The ask to open a list of post `id`, titled for the label a0. */
export function opening(tab: EngagementTab, id = 'p', key = LAIN_KEY): unknown {
  return {
    type: 'open',
    ref: { kind: 'engagement', accountKey: key, target: id, tab },
    title: 'who · [a0]',
  };
}

/** {@link context} knowing its instance has reactions. */
export function reacting(context: CommandContext): CommandContext {
  const profile = { origin: ORIGIN, title: 'wired', capabilities: WIRED_CAPABILITIES };
  return { ...context, state: appReducer(context.state, { type: 'profile', profile }) };
}
