/**
 * Tests for the completion of room aliases (WFE-372): after `/join`, `/part`
 * or `/leave` a first `#` word completes to the aliases of the rooms the
 * focused window's account has joined, in any case; nowhere else.
 */
import { describe, expect, it } from 'vitest';

import { startCompletion } from './complete';
import { roomAliasProvider } from './roomAliasWords';
import { type AppState, initialAppState } from '../state/appState';
import { roomDesk, roomSync, stateEvent } from '../test/roomWindow';

/** lain in a room with an alias and an alternative. */
function desk(): AppState {
  const content = { alias: '#lain:wired.example', alt_aliases: ['#Wired:wired.example'] };
  return roomDesk(roomSync({ state: [stateEvent('$a', 'm.room.canonical_alias', content)] }));
}

/** Every candidate Tab would cycle through for {@link text}. */
function candidates(text: string, state = desk()): readonly string[] {
  return startCompletion(text, text.length, [roomAliasProvider(state)])?.state.candidates ?? [];
}

describe(roomAliasProvider, () => {
  it('offers the aliases of the joined rooms after /join, /part and /leave, sorted', () => {
    const both = ['#lain:wired.example', '#Wired:wired.example'];

    expect(candidates('/join #')).toStrictEqual(both);
    expect(candidates('/part #')).toStrictEqual(both);
    expect(candidates('/LEAVE #')).toStrictEqual(both);
  });

  it('narrows to the typed prefix, ignoring case', () => {
    expect(candidates('/join #w')).toStrictEqual(['#Wired:wired.example']);
    expect(candidates('/join #LA')).toStrictEqual(['#lain:wired.example']);
  });

  it('offers nothing for other commands, a second argument or a word that is not an alias', () => {
    expect(candidates('/tag #l')).toStrictEqual([]);
    expect(candidates('/join #lain:wired.example #w')).toStrictEqual([]);
    expect(candidates('/join !r')).toStrictEqual([]);
  });

  it('offers nothing to nobody signed in, and accepts no word when it is not told the line', () => {
    const provider = roomAliasProvider(initialAppState());

    expect(provider.candidates('#')).toStrictEqual([]);
    expect(provider.accepts('#a', false)).toBe(false);
  });
});
