/**
 * The `lists` window kind (decision 13): one account's lists and what can be
 * done to them, the view `/lists` opens, as `{ kind: 'lists', accountKey,
 * target: null }`. Plain text typed here is a post as the window's account,
 * confirmed rather than shown, since the window holds no posts.
 */
import { ListsWindow } from './ListsWindow';
import { postAsWindowAccount } from '../../state/postAsWindowAccount';
import type { WindowKindDefinition } from '../../state/windowKind';

/** The self-registered definition src/app/windowKinds.ts collects. */
export const windowKind: WindowKindDefinition = {
  kind: 'lists',
  topic: (window) => window.title,
  Component: ListsWindow,
  onPost: postAsWindowAccount,
};
