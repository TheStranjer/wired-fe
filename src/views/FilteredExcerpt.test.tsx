/** Tests for notifications that quote a filtered post: its words stay out until shown. */
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { FilteredExcerpt } from './FilteredExcerpt';
import { NotificationLine } from './NotificationLine';
import { AppStateProvider } from '../state/StateContext';
import { filterDesk, serverFiltered } from '../test/filterDesk';
import { notification } from '../test/fixtures';
import { LINE_SETTINGS } from '../test/lineSettings';
import { note, renderLine, seeded } from '../test/notificationCards';

const POST = serverFiltered('p', 'warn', { content: '<p>secret words</p>' });

describe.each([
  ['cards', undefined, 'Show filtered post a0'],
  ['lines', LINE_SETTINGS, '[a0] [filtered: Muted]'],
] as const)('a favourite of a filtered post in %s', (_density, settings, name) => {
  it('leaves the words out until the notice is pressed', () => {
    const { container } = renderLine(NotificationLine, seeded(note('favourite', POST), settings));

    expect(container).not.toHaveTextContent('secret words');

    fireEvent.click(screen.getByRole('button', { name }));

    expect(container).toHaveTextContent('secret words');
  });
});

describe('a quote of a filtered post in lines', () => {
  it('shows one notice, on the post, and no words in the sentence', () => {
    const { container } = renderLine(NotificationLine, seeded(note('quote', POST), LINE_SETTINGS));

    expect(container).not.toHaveTextContent('secret words');
    expect(screen.getAllByRole('button', { name: /filtered:/u })).toHaveLength(1);
  });
});

describe(FilteredExcerpt, () => {
  it('shows a notice without a label for a line the window does not hold', () => {
    const line = {
      kind: 'notification',
      key: 'notif:x',
      notification: notification('x', POST),
      accountKey: null,
    } as const;

    render(
      <AppStateProvider initial={filterDesk()}>
        <FilteredExcerpt line={line} windowId="nowhere">
          {({ notice }) => notice}
        </FilteredExcerpt>
      </AppStateProvider>,
    );

    expect(screen.getByText('Filtered: Muted')).toBeInTheDocument();
  });
});
