/**
 * Laying a settings patch over the settings (the `settings` action): the merge
 * hands back the very same record when the patch asks for what the settings
 * already are, so React can compare by identity.
 */

import type { Settings } from './settings';

/** Whether the knobs that change how things look are the same in both. */
function sameLook(a: Settings, b: Settings): boolean {
  return (
    a.avatars === b.avatars &&
    a.clockFormat === b.clockFormat &&
    a.density === b.density &&
    a.images === b.images &&
    a.theme === b.theme
  );
}

/** Whether the knobs that say where windows open are the same in both. */
function samePlacement(a: Settings, b: Settings): boolean {
  return a.openIn === b.openIn && a.openInByKind === b.openInByKind && a.replyIn === b.replyIn;
}

/** Whether the knobs that say what Matrix accounts tell their homeservers are the same in both. */
function sameMatrix(a: Settings, b: Settings): boolean {
  return (
    a.matrixPrivateReceipts === b.matrixPrivateReceipts &&
    a.matrixSendTyping === b.matrixSendTyping &&
    a.matrixShareActivity === b.matrixShareActivity &&
    a.matrixShields === b.matrixShields
  );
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
    a.streamMade === b.streamMade &&
    sameMatrix(a, b) &&
    samePlacement(a, b)
  );
}

/**
 * The settings with {@link patch} laid over {@link current} — a patch only
 * names the knobs it turns. The current object when the patch asked for what
 * they already are.
 */
export function mergedSettings(current: Settings, patch: Partial<Settings>): Settings {
  const merged: Settings = { ...current, ...patch };
  return sameLook(merged, current) && sameBehaviour(merged, current) ? current : merged;
}
