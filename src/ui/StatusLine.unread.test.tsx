/** Tests for the status line's unread notification count (decision 22). */
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { StatusLine, type StatusLineProps } from './StatusLine';

const NOOP = (): undefined => undefined;

/** Renders a status line for lain with `unread`. */
function renderLine(unread: StatusLineProps['unread']): HTMLElement {
  const { container } = render(
    <StatusLine
      accountLabel="@lain@wired.example"
      clock="23:07"
      desktops={[]}
      mode="insert"
      onCloseDesktop={NOOP}
      onSelectDesktop={NOOP}
      onSelectWindow={NOOP}
      onShowMedia={NOOP}
      pendingKeys={null}
      unread={unread ?? null}
      windows={[]}
    />,
  );
  return container;
}

describe('status line unread count', () => {
  it.each([
    { count: 3, capped: false, text: '(3)', name: '3 unread notifications' },
    { count: 1, capped: false, text: '(1)', name: '1 unread notification' },
    { count: 40, capped: true, text: '(40+)', name: '40+ unread notifications' },
  ])('shows $text after the account', ({ count, capped, text, name }) => {
    const line = renderLine({ count, capped });

    expect(screen.getByRole('img', { name })).toHaveTextContent(text);
    expect(line.textContent).toContain(`[@lain@wired.example] ${text}`);
  });

  it.each([[{ count: 0, capped: false }], [null]])('shows nothing for %o', (unread) => {
    renderLine(unread);

    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });
});
