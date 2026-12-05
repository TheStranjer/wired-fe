/**
 * The profile's "Add to list…" menu, offered for an account the viewer
 * follows: the viewer's lists, those holding the account ticked. Choosing one
 * runs `/list add` or `/list remove` as the viewer; a refusal is printed into
 * the profile window. Nothing is read until the menu is first opened.
 */
import { useState } from 'react';
import type { JSX } from 'react';

import { type Holding, useHolding } from './useHolding';
import type { StoredAccount } from '../../accounts/accountStore';
import type { List } from '../../api/schemas/list';
import { useT } from '../../i18n/I18nProvider';
import type { Translate } from '../../i18n/messages';
import { printAction } from '../../state/appState';
import { accountByKey } from '../../state/selectors';
import { useAppDispatch, useAppState } from '../../state/StateContext';
import { MenuButton, type MenuItem } from '../../ui/MenuButton';
import type { WhoisData } from '../../ui/WhoisBlock';
import { useLineRunner } from '../../views/LineRunnerContext';
import { type ListsLoad, useLists } from '../../views/useLists';

/** Whose menu it is, about which account, in which window. */
type AddToListProps = {
  readonly windowId: string;
  readonly viewer: StoredAccount;
  readonly accountId: string;
  /** The account's full handle, without its leading `@`. */
  readonly handle: string;
};

/** A row that only says something. */
function note(label: string): readonly MenuItem[] {
  return [{ id: 'note', label, disabled: true }];
}

/** One ticked or unticked row per list, once both reads are in. */
function listRows(
  lists: readonly List[],
  ids: ReadonlySet<string>,
  t: Translate,
): readonly MenuItem[] {
  return lists.length === 0
    ? note(t('features.profile.no_lists'))
    : lists.map((list) => ({ id: list.id, label: list.title, checked: ids.has(list.id) }));
}

/** The menu's rows: the lists, or why there are none to tick yet. */
function menuRows(load: ListsLoad, holding: Holding, t: Translate): readonly MenuItem[] {
  const error = load.error ?? holding.error;
  if (error !== null) {
    return note(error);
  }
  return load.lists === null || holding.ids === null
    ? note(t('features.profile.lists_loading'))
    : listRows(load.lists, holding.ids, t);
}

/** The "Add to list…" button and its menu. */
function AddToList(props: AddToListProps): JSX.Element {
  const { windowId, viewer, accountId, handle } = props;
  const [wanted, setWanted] = useState(false);
  const load = useLists(viewer.key, wanted);
  const holding = useHolding({ accountKey: viewer.key, accountId, wanted });
  const runner = useLineRunner();
  const dispatch = useAppDispatch();
  const t = useT();
  const toggle = async (listId: string): Promise<void> => {
    const change = holding.ids?.has(listId) === true ? 'remove' : 'add';
    const outcome = await runner([`/as @${viewer.handle} /list ${change} ${listId} @${handle}`]);
    if (!outcome.ok) {
      dispatch(printAction(windowId, 'error', outcome.message));
    }
  };
  return (
    <MenuButton
      glyph={t('features.profile.add_to_list')}
      items={menuRows(load, holding, t)}
      label={t('features.profile.add_to_list')}
      onOpen={() => {
        setWanted(true);
      }}
      onSelect={(id) => void toggle(id)}
    />
  );
}

/**
 * The menu of the profile window {@link props.windowId}, once its whois lines
 * say the viewer follows the account; nothing otherwise.
 */
export function ProfileLists(props: {
  readonly windowId: string;
  readonly whois: WhoisData | null;
}): JSX.Element | null {
  const { windowId, whois } = props;
  const state = useAppState();
  const ref = state.windows.windows.find((each) => each.id === windowId)?.ref;
  const viewer = accountByKey(state, ref?.accountKey ?? null);
  const accountId = ref?.target ?? null;
  if (whois?.relationships.following !== true) {
    return null;
  }
  return viewer === null || accountId === null ? null : (
    <AddToList
      accountId={accountId}
      handle={whois.handle}
      key={`${viewer.key} ${accountId}`}
      viewer={viewer}
      windowId={windowId}
    />
  );
}
