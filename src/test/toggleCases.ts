/**
 * The table of the post toggle tests: what each toggle command sends and
 * prints. Test data only; no assertion lives here.
 */
import type { ToggleCommand } from '../commands/statusToggle';

/**
 * The four features: the command that moves the flag, the flag itself, the two
 * endpoints it posts to, and the mark and verb the window prints.
 */
export const TOGGLE_FEATURES = [
  {
    command: 'fav',
    flag: 'favourited',
    on: 'favourite',
    off: 'unfavourite',
    mark: '★',
    verb: 'favourited',
  },
  {
    command: 'boost',
    flag: 'reblogged',
    on: 'reblog',
    off: 'unreblog',
    mark: '⟳',
    verb: 'boosted',
  },
  {
    command: 'bookmark',
    flag: 'bookmarked',
    on: 'bookmark',
    off: 'unbookmark',
    mark: '🔖',
    verb: 'bookmarked',
  },
  { command: 'pin', flag: 'pinned', on: 'pin', off: 'unpin', mark: '📌', verb: 'pinned' },
] as const;

/** The four undo commands: the path they always send and what they print. */
export const TOGGLE_UNDOS: readonly (readonly [ToggleCommand, string, string])[] = [
  ['unfav', 'unfavourite', '★ unfavourited'],
  ['unboost', 'unreblog', '⟳ unboosted'],
  ['unbookmark', 'unbookmark', '🔖 unbookmarked'],
  ['unpin', 'unpin', '📌 unpinned'],
];
