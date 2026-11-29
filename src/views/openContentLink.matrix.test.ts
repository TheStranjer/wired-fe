/**
 * Tests for the Matrix links in a post's body (WFE-387): a `matrix.to` or
 * `matrix:` href that is not a mention or a tag goes to the Matrix opener the
 * app lends, with the click that placed it, and the answer says whether the
 * app opened it; any other href is not offered to it.
 */
import { describe, expect, it, vi } from 'vitest';

import type { ContentLink } from './contentLinks';
import type { MatrixLinkOpener } from './MatrixLinkContext';
import { openContentLink } from './openContentLink';
import { DEFAULT_SETTINGS } from '../state/settings';

const PLAIN = { button: 0, ctrlKey: false, metaKey: false, shiftKey: false };
const FLOAT = { button: 0, ctrlKey: true, metaKey: false, shiftKey: false };

/** The one mention a body has. */
const MENTIONS = new Map<string, ContentLink>([
  ['https://wired.example/@a', { kind: 'profile', accountId: '1', acct: 'a' }],
]);

/** The handler of a row with no mentions or tags, whose Matrix opener answers {@link answer}. */
function handler(answer: boolean): {
  readonly open: ReturnType<typeof openContentLink>;
  readonly matrix: MatrixLinkOpener;
} {
  const matrix = vi.fn<MatrixLinkOpener>().mockReturnValue(answer);
  const app = { settings: DEFAULT_SETTINGS, go: vi.fn(), matrix };
  return { open: openContentLink(new Map(), 'k', app), matrix };
}

describe('a Matrix link in a post body', () => {
  it('is opened by the Matrix opener with the click and its via servers', () => {
    const { open, matrix } = handler(true);

    const opened = open('https://matrix.to/#/!room:a.example/$ev?via=a.example', FLOAT);

    expect(opened).toBe(true);
    expect(matrix).toHaveBeenCalledWith(
      { kind: 'event', id: '!room:a.example', eventId: '$ev', via: ['a.example'] },
      FLOAT,
    );
  });

  it('is opened when it is a matrix: URI, even in a window with no account', () => {
    const matrix = vi.fn<MatrixLinkOpener>().mockReturnValue(true);
    const open = openContentLink(new Map(), null, {
      settings: DEFAULT_SETTINGS,
      go: vi.fn(),
      matrix,
    });

    expect(open('matrix:u/lain:a.example', PLAIN)).toBe(true);
    expect(matrix).toHaveBeenCalledWith({ kind: 'user', id: '@lain:a.example', via: [] }, PLAIN);
  });

  it('stays the browser when no account has Matrix', () => {
    const { open, matrix } = handler(false);

    expect(open('https://matrix.to/#/#lain:a.example', PLAIN)).toBe(false);
    expect(matrix).toHaveBeenCalledExactlyOnceWith(
      { kind: 'alias', id: '#lain:a.example', via: [] },
      PLAIN,
    );
  });

  it('is not offered when the href is any other link', () => {
    const { open, matrix } = handler(true);

    expect(open('https://example.org/', PLAIN)).toBe(false);
    expect(matrix).not.toHaveBeenCalled();
  });

  it('leaves a mention to the profile window, not the Matrix opener', () => {
    const go = vi.fn();
    const matrix = vi.fn<MatrixLinkOpener>().mockReturnValue(true);
    const open = openContentLink(MENTIONS, 'k', { settings: DEFAULT_SETTINGS, go, matrix });

    expect(open('https://wired.example/@a', PLAIN)).toBe(true);
    expect(go).toHaveBeenCalledExactlyOnceWith(expect.anything());
    expect(matrix).not.toHaveBeenCalled();
  });

  it('opens nothing for a mention in a window with no account', () => {
    const go = vi.fn();
    const matrix = vi.fn<MatrixLinkOpener>().mockReturnValue(true);
    const open = openContentLink(MENTIONS, null, { settings: DEFAULT_SETTINGS, go, matrix });

    expect(open('https://wired.example/@a', PLAIN)).toBe(false);
    expect(go).not.toHaveBeenCalled();
    expect(matrix).not.toHaveBeenCalled();
  });
});
