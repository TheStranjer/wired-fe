/**
 * Tests for the `--in` flag's completion on every command (WFE-485): each
 * command whose run reads a trailing `--in` lists the flag, so it completes,
 * and its values are the placements `/set` describes.
 */
import { describe, expect, it } from 'vitest';

import { loadDefinitions } from './definitions';
import { readsPlacement } from './openWindowRun';
import { IN_FLAG } from './placementFlag';
import type { CommandDefinition } from './types';
import { initialAppState } from '../state/appState';
import { PLACEMENTS } from '../state/placement';
import { PLACEMENT_DOCS } from '../state/settingValueDocs';

/** Every real command. */
function commands(): readonly CommandDefinition[] {
  const loaded = loadDefinitions();
  if (!loaded.ok) {
    throw new Error(loaded.error);
  }
  return loaded.value;
}

/** The commands whose run reads a trailing `--in`. */
const PLACING = commands().filter((definition) => readsPlacement(definition.run));

describe('commands that read --in', () => {
  it('are the window commands, and there are many', () => {
    const names = PLACING.map((definition) => definition.name);

    expect(names).toStrictEqual(
      expect.arrayContaining(['home', 'local', 'federated', 'bookmarks', 'lists', 'compose']),
    );
    expect(names).toStrictEqual(
      expect.arrayContaining(['requests', 'notifications', 'scrobble', 'reply', 'quote', 'edit']),
    );
  });

  it.each(PLACING.map((definition) => [definition.name, definition] as const))(
    '/%s lists --in, so it completes',
    (_name, definition) => {
      expect(definition.flags).toContain(IN_FLAG);
    },
  );

  it('are the only commands that list --in', () => {
    const listing = commands().filter((definition) => definition.flags?.includes(IN_FLAG) === true);

    expect(listing.map((definition) => definition.name)).toStrictEqual(
      PLACING.map((definition) => definition.name),
    );
  });
});

describe('the values of --in', () => {
  it('are the placements, each with the description and detail of /set', () => {
    const context = { capabilities: null, state: initialAppState() };

    expect(IN_FLAG.values?.(context)).toStrictEqual(
      PLACEMENTS.map((word) => ({ word, ...PLACEMENT_DOCS[word] })),
    );
  });
});
