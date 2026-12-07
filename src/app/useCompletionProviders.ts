/**
 * The words Tab may complete to (decision 6, WFE-124): commands from the
 * registry narrowed to what the active account's backend can do (WFE-172)
 * first, then what the buffers have seen and what the account's instance
 * serves. Custom emoji are not offered on a `/react` line unless the instance
 * has `customEmojiReactions`. Without a loadable registry there are no
 * commands to offer, and the rest stands on its own. The subcommands, feed
 * names and sources after `/feed` are offered ahead of everything else, as are
 * the listed instances after `/connect` (WFE-307) and the subcommands and list
 * titles after `/list`, the lists being read when a line first asks for them.
 * The post labels of the active window (WFE-301) come before all of them, so
 * the argument of a command that takes a post prefers a label, and a `[` word
 * completes to one anywhere on the line. The languages after `/lang` complete
 * too (WFE-310). The arguments of every command that declares `choices`
 * (WFE-482, WFE-484, WFE-486: `/desktop`, `/mvd`, `/display`, `/focus`,
 * `/swap`, the split and float commands, `/notifications`, `/vis`, `/whois`,
 * `/who`, `/refresh`, `/account`, `/postas`, `/scheduled` and `/mute`, then
 * WFE-487: the window, binding, sync, help, filter, recipient and theme
 * commands, and `/feed`, `/list` and `/lang` behind their own providers)
 * complete and are described after those, from the registry the backend can do. The
 * label provider steps aside when it has no label to offer, so the words that
 * follow a post command's target complete too. Command rows carry their detail, with
 * the keys of the effective keymap (WFE-311). The rows are described when they are
 * shown and the hook follows the language, so a switch redraws them in it.
 */

import { useMemo } from 'react';

import { appRegistry } from './registry';
import { useAvailableRegistry } from './useAvailableRegistry';
import { hasFeature } from '../capabilities/capabilities';
import { argumentProvider } from '../commands/argumentProvider';
import { commandProvider } from '../commands/commandProvider';
import type { Provider } from '../commands/complete';
import { connectProvider } from '../commands/connectWords';
import { feedProvider } from '../commands/feedWords';
import { flagProvider } from '../commands/flagProvider';
import { languageProvider } from '../commands/languageWords';
import { listLineAccount, listProvider } from '../commands/listWords';
import { postTargetWords } from '../commands/postTargets';
import { buildConfig } from '../config/config';
import { useLocale } from '../i18n/I18nProvider';
import { buildKeymap } from '../keys/keymap';
import { capabilitiesFor } from '../state/selectors';
import { useAppState } from '../state/StateContext';
import {
  type HandleSearch,
  emojiProvider,
  handleProvider,
  tagProvider,
} from '../views/completionProviders';
import { labelProvider, yieldingWhenEmpty } from '../views/labelProvider';
import { withoutReactionWords } from '../views/reactionProviders';
import { useCustomEmojis } from '../views/useCustomEmojis';
import { useLists } from '../views/useLists';

/**
 * The providers for the active account, in the order they are asked; the
 * handle provider also offers what the instance's search found
 * ({@link searched}, ./useHandleSearch). {@link line} is the command line as
 * typed, which says whether lists are wanted.
 */
export function useCompletionProviders(searched: HandleSearch, line: string): readonly Provider[] {
  useLocale();
  const state = useAppState();
  const listsOf = listLineAccount(state, line);
  useLists(listsOf, listsOf !== null);
  const registry = useAvailableRegistry();
  const emojis = useCustomEmojis(state.activeAccountKey);
  const capabilities = capabilitiesFor(state, state.activeAccountKey);
  const custom = capabilities !== null && hasFeature(capabilities, 'customEmojiReactions');
  const emoji = emojiProvider(emojis);
  const seen = [
    handleProvider(state, searched),
    tagProvider(state),
    custom ? emoji : withoutReactionWords(emoji),
  ];
  const keymap = useMemo(
    () => buildKeymap(registry, state.settings.keyOverrides),
    [registry, state.settings.keyOverrides],
  );
  const labels = yieldingWhenEmpty(labelProvider(state, postTargetWords(registry)));
  const choices = { capabilities, state };
  return appRegistry().ok
    ? [
        flagProvider(registry, choices),
        labels,
        languageProvider(),
        connectProvider(buildConfig.instances),
        feedProvider(state),
        listProvider(state),
        argumentProvider(registry, choices),
        commandProvider(registry, keymap),
        ...seen,
      ]
    : [labels, ...seen];
}
