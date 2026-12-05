/** Tests for completing the filter words after `/notifications`. */
import { describe, expect, it } from 'vitest';

import { startCompletion } from './complete';
import { notificationProvider } from './notificationWords';

/** The candidates Tab offers at the end of {@link text}. */
function offered(text: string, reactions = true): readonly string[] {
  return (
    startCompletion(text, text.length, [notificationProvider(reactions)])?.state.candidates ?? []
  );
}

describe(notificationProvider, () => {
  it('completes the filter words after the command and its aliases', () => {
    expect(offered('/notifications m')).toStrictEqual(['mentions']);
    expect(offered('/n f')).toStrictEqual(['favourites', 'follows']);
    expect(offered('/notifs P')).toStrictEqual(['polls', 'prev']);
    expect(offered('/notifications n')).toStrictEqual(['next']);
  });

  it('offers reactions only where they exist', () => {
    expect(offered('/notifications r')).toStrictEqual(['reactions']);
    expect(offered('/notifications r', false)).toStrictEqual([]);
  });

  it('leaves other words and later arguments alone', () => {
    expect(offered('/notifications @a')).toStrictEqual([]);
    expect(offered('/notifications mentions b')).toStrictEqual([]);
    expect(offered('/home m')).toStrictEqual([]);
    expect(notificationProvider(true).accepts('m', false)).toBe(false);
  });
});
