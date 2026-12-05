/**
 * What the whois block's Edit profile button does, offered only when the
 * profile window shows the account it is looking through: it opens that
 * account's editor, placed by the click like any other click that opens a
 * window.
 */

import type { ClickModifiers } from '../../lib/clickModifiers';
import { editProfileWindowOpen } from '../../state/editProfileWindow';
import { clickOpen } from '../../state/placementFromClick';
import { accountByKey, windowAccountKey } from '../../state/selectors';
import { useAppDispatch, useAppState } from '../../state/StateContext';

/** The button's handler for window {@link windowId}; undefined on anyone else's profile. */
export function useEditOwnProfile(windowId: string): ((click: ClickModifiers) => void) | undefined {
  const state = useAppState();
  const dispatch = useAppDispatch();
  const target = state.windows.windows.find((win) => win.id === windowId)?.ref.target;
  const viewer = accountByKey(state, windowAccountKey(state, windowId));
  if (viewer === null || viewer.accountId !== target) {
    return undefined;
  }
  return (click) => {
    dispatch(clickOpen(state.settings, editProfileWindowOpen(viewer), click));
  };
}
