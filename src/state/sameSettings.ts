/**
 * Whether two settings records hold the same knobs (AGENTS.md "Layout"), so a
 * patch that changes nothing can keep the very same object (./appReducer).
 */
import type { Settings } from './settings';

/** Whether the knobs that change how things look are the same in both. */
function sameLook(a: Settings, b: Settings): boolean {
  return (
    a.avatars === b.avatars &&
    a.bodyFont === b.bodyFont &&
    a.clockFormat === b.clockFormat &&
    a.density === b.density &&
    a.images === b.images &&
    a.listenMaxAge === b.listenMaxAge &&
    a.listenSources === b.listenSources &&
    a.listens === b.listens &&
    a.theme === b.theme &&
    a.timestamps === b.timestamps
  );
}

/** Whether the knobs that say where windows open are the same in both. */
function samePlacement(a: Settings, b: Settings): boolean {
  return a.openIn === b.openIn && a.openInByKind === b.openInByKind && a.replyIn === b.replyIn;
}

/** Whether the knobs that change what is stored or shown are the same in both. */
function sameBehaviour(a: Settings, b: Settings): boolean {
  return (
    a.defaultVisibility === b.defaultVisibility &&
    a.effects === b.effects &&
    a.expandMedia === b.expandMedia &&
    a.feeds === b.feeds &&
    a.keyOverrides === b.keyOverrides &&
    a.language === b.language &&
    a.postAs === b.postAs &&
    a.replyMentionsInBody === b.replyMentionsInBody &&
    a.streamMade === b.streamMade &&
    samePlacement(a, b)
  );
}

/** Whether every knob is the same in both. */
export function sameSettings(a: Settings, b: Settings): boolean {
  return sameLook(a, b) && sameBehaviour(a, b);
}
