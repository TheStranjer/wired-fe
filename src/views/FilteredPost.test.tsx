/**
 * Tests for the filtered post (decision 15): the notice in both densities, its
 * Show button, and the covered media of a `blur` match.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { PostLine } from './PostLine';
import type { Status } from '../api/schemas/status';
import type { AppState } from '../state/appState';
import { AppStateProvider } from '../state/StateContext';
import { FILTER_HOME_ID, filterDesk, filterV1, serverFiltered } from '../test/filterDesk';
import { status } from '../test/fixtures';
import { LINE_SETTINGS } from '../test/lineSettings';

const MUTED = status('m', { content: '<p>lain spoilers</p>' });
const FILTERS = [filterV1('lain'), filterV1('spoilers')];

/** Draw `post` as line `post:<id>` of the home window of `state`. */
function draw(state: AppState, post: Status): void {
  render(
    <AppStateProvider initial={state}>
      <PostLine lineKey={`post:${post.id}`} status={post} windowId={FILTER_HOME_ID} />
    </AppStateProvider>,
  );
}

describe('a filtered card', () => {
  it('collapses behind a notice naming the filters', () => {
    draw(filterDesk({ statuses: [MUTED], filters: FILTERS }), MUTED);

    expect(screen.getByText('Filtered: lain, spoilers')).toBeInTheDocument();
    expect(screen.getByText('[a0]')).toBeInTheDocument();
    expect(screen.queryByText('lain spoilers')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Show filtered post a0' })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
  });

  it('opens on Show and closes again on Hide', () => {
    draw(filterDesk({ statuses: [MUTED], filters: FILTERS }), MUTED);

    fireEvent.click(screen.getByRole('button', { name: 'Show filtered post a0' }));

    expect(screen.getByText('lain spoilers')).toBeInTheDocument();

    const hide = screen.getByRole('button', { name: 'Hide filtered post a0' });

    expect(hide).toHaveAttribute('aria-expanded', 'true');

    fireEvent.click(hide);

    expect(screen.queryByText('lain spoilers')).not.toBeInTheDocument();
  });

  it('is selected by a click and ignores a double-click', () => {
    draw(filterDesk({ statuses: [MUTED], filters: FILTERS }), MUTED);
    const entry = screen.getByRole('article', { name: /Post a0 by/u });

    fireEvent.click(entry);
    fireEvent.doubleClick(entry);

    expect(entry).toHaveAttribute('aria-current', 'true');
  });

  it('names a server filter even for a post with no label', () => {
    draw(filterDesk(), serverFiltered('x', 'warn'));

    expect(screen.getByText('Filtered: Muted')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Show filtered post/u }));

    expect(screen.getByRole('button', { name: /Hide filtered post/u })).toBeInTheDocument();
  });
});

describe('a filtered line', () => {
  it('is one dim button that opens the post', () => {
    draw(filterDesk({ statuses: [MUTED], filters: FILTERS, settings: LINE_SETTINGS }), MUTED);
    const line = screen.getByRole('button', { name: '[a0] [filtered: lain, spoilers]' });

    expect(line).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(line);

    expect(screen.getByText('lain spoilers')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /filtered:/u })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
  });
});

describe('a blur match', () => {
  it('shows the post with its media behind the sensitive cover', () => {
    const post = serverFiltered('b', 'blur', {
      content: '<p>look</p>',
      media_attachments: [{ id: 'm', type: 'image', url: 'https://wired.example/a.png' }],
    });
    draw(filterDesk({ statuses: [post] }), post);

    expect(screen.getByText('look')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /SENSITIVE/u })).toBeInTheDocument();
    expect(
      screen.queryByRole('img', { name: 'Image without description' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/Filtered:/u)).not.toBeInTheDocument();
  });
});
