/**
 * Click-to-reveal for Matrix spoilers: the sanitizer leaves each
 * `data-mx-spoiler` span as a button-like element, and these handlers, set on
 * the {@link RemoteHtml} root, open it. The first click or Enter/Space on a
 * hidden spoiler (or a link inside one) only reveals it; once revealed it
 * behaves as plain text again. Revealed state lives on the element
 * (`data-revealed`), which the stylesheet reads.
 */

/** The part of a DOM or React event these handlers read. */
type SpoilerEvent = {
  readonly target: EventTarget;
  readonly preventDefault: () => void;
};

/** A {@link SpoilerEvent} from the keyboard. */
type SpoilerKeyEvent = SpoilerEvent & { readonly key: string };

/** The hidden spoiler `target` is in or on, or null. */
function hiddenSpoiler(target: EventTarget): Element | null {
  if (!(target instanceof Element)) {
    return null;
  }
  const spoiler = target.closest('[data-mx-spoiler]');
  return spoiler === null || spoiler.hasAttribute('data-revealed') ? null : spoiler;
}

/** Reveals the hidden spoiler `target` is in, if any; true when it did. */
function reveal(target: EventTarget): boolean {
  const spoiler = hiddenSpoiler(target);
  if (spoiler === null) {
    return false;
  }
  spoiler.setAttribute('data-revealed', 'true');
  spoiler.setAttribute('aria-expanded', 'true');
  return true;
}

/** A click on a hidden spoiler reveals it instead of following a link inside it. */
export function onSpoilerClick(event: SpoilerEvent): void {
  if (reveal(event.target)) {
    event.preventDefault();
  }
}

/** Enter or Space on a hidden spoiler reveals it. */
export function onSpoilerKeyDown(event: SpoilerKeyEvent): void {
  if ((event.key === 'Enter' || event.key === ' ') && reveal(event.target)) {
    event.preventDefault();
  }
}
