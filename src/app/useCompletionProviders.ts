/**
 * The words Tab may complete to (decision 6, WFE-124): commands from the
 * registry narrowed to what the active account's backend can do (WFE-172)
 * first, then what the buffers have seen and what the account's instance
 * serves. Custom emoji are not offered on a `/react` line unless the instance
 * has `customEmojiReactions`. Without a loadable registry there are no
 * commands to offer, and the rest stands on its own. `/display` arguments
 * (its keys and their values), `/focus` and
 * `/swap` directions, and the view names after `/vsplit` and `/split` are
 * offered ahead of everything else, as are the subcommands, feed names and
 * sources after `/feed`; the listed instances after `/connect` (WFE-307);
 * the subcommands and list titles after `/list`, the lists being read when a
 * line first asks for them. The post labels of the active window (WFE-301) come
 * before all of them, so the argument of a command that takes a post prefers
 * a label, and a `[` word completes to one anywhere on the line. The languages
 * after `/lang` complete too (WFE-310), and the filter words after
 * `/notifications`. The arguments of every command that declares `choices`
 * (WFE-482; `/desktop` and `/mvd`) complete and are described after those,
 * from the registry the backend can do. Command rows carry their detail, with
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
import { directionProvider } from '../commands/directionWords';
import { displayProvider } from '../commands/displayWords';
import { feedProvider } from '../commands/feedWords';
import { languageProvider } from '../commands/languageWords';
import { listLineAccount, listProvider } from '../commands/listWords';
import { notificationProvider } from '../commands/notificationWords';
import { postTargetWords } from '../commands/postTargets';
import { viewProvider } from '../commands/viewProvider';
import { buildConfig } from '../config/config';
import { useLocale } from '../i18n/I18nProvider';
import { buildKeymap } from '../keys/keymap';
import { offersReactions } from '../state/notificationFilter';
import { capabilitiesFor } from '../state/selectors';
import { useAppState } from '../state/StateContext';
import {
  type HandleSearch,
  emojiProvider,
  handleProvider,
  tagProvider,
} from '../views/completionProviders';
import { labelProvider } from '../views/labelProvider';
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
  const labels = labelProvider(state, postTargetWords(registry));
  return appRegistry().ok
    ? [
        labels,
        displayProvider(),
        directionProvider(),
        languageProvider(),
        notificationProvider(offersReactions(state, state.windows.activeId)),
        viewProvider(),
        connectProvider(buildConfig.instances),
        feedProvider(state),
        listProvider(state),
        argumentProvider(registry, { capabilities, state }),
        commandProvider(registry, keymap),
        ...seen,
      ]
    : [labels, ...seen];
}
