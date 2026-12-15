import { describe, expect, it } from 'vitest';

import type { ReportOpen } from './ImpressionContext';
import { withOpens } from './impressionOpens';

const CLICK = { button: 0, ctrlKey: false, metaKey: false, shiftKey: true };

/** The four opening handlers, each writing what it was called with into `log`. */
function handlers(log: unknown[]) {
  return {
    label: 'a3',
    onPop: (): void => {
      log.push(['pop']);
    },
    onOpenMedia: (index: number): void => {
      log.push(['media', index]);
    },
    onSelectAuthor: (click: typeof CLICK): void => {
      log.push(['author', click]);
    },
    onContentLink: (href: string, click: typeof CLICK): boolean => {
      log.push(['link', href, click]);
      return true;
    },
  };
}

/** The report of opens, writing into `log` too. */
function reporting(log: unknown[]): ReportOpen {
  return (statusId, kind) => {
    log.push(['opened', statusId, kind]);
  };
}

describe(withOpens, () => {
  it('reports the thread and the media before acting with the same arguments', () => {
    const log: unknown[] = [];
    const wrapped = withOpens(handlers(log), '7', reporting(log));

    wrapped.onPop();
    wrapped.onOpenMedia(2);

    expect(log).toStrictEqual([
      ['opened', '7', 'thread'],
      ['pop'],
      ['opened', '7', 'media'],
      ['media', 2],
    ]);
  });

  it('reports the profile and the link, keeping what the link handler answers', () => {
    const log: unknown[] = [];
    const wrapped = withOpens(handlers(log), '7', reporting(log));

    wrapped.onSelectAuthor(CLICK);
    const taken = wrapped.onContentLink('https://x.example', CLICK);

    expect(taken).toBe(true);
    expect(log).toStrictEqual([
      ['opened', '7', 'profile'],
      ['author', CLICK],
      ['opened', '7', 'link'],
      ['link', 'https://x.example', CLICK],
    ]);
  });

  it('leaves an absent media handler absent and the other props alone', () => {
    const wrapped = withOpens({ ...handlers([]), onOpenMedia: undefined }, '7', reporting([]));

    expect(wrapped.onOpenMedia).toBeUndefined();
    expect(wrapped.label).toBe('a3');
  });

  it('hands the props back untouched when nobody is told', () => {
    const props = handlers([]);

    expect(withOpens(props, '7', null)).toBe(props);
  });
});
