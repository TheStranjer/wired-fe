/**
 * Tests for the card rendering of ./NotificationLine (decision 15, WFE-233),
 * one per kind family: a mention, reply or quote is a header line above the
 * post's own card; the favourite, boost, reaction, poll, update and status
 * kinds are one compact line with a dim excerpt; every other kind is a compact
 * line with the notification's sentence. The clicks, avatars and the lines
 * density are in ./NotificationCard.actions.test.
 */
import { type RenderResult, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { NotificationLine } from './NotificationLine';
import type { AppState } from '../state/appState';
import { status } from '../test/fixtures';
import { lineText, note, renderLine as renderWith, seeded } from '../test/notificationCards';
import { GLYPHS } from '../ui/glyphs';

/** Render the notification line over {@link state}. */
function renderLine(state: AppState): RenderResult {
  return renderWith(NotificationLine, state);
}

/** The pixel glyph in the header that leads the card, if it has one. */
function headerGlyph(container: HTMLElement): Element | null {
  const header = container.firstElementChild?.firstElementChild;
  return header?.querySelector('svg[aria-hidden="true"]') ?? null;
}

describe('notifications as cards', () => {
  it('puts a mention header over the full post card', () => {
    const { container } = renderLine(seeded(note('mention', status('a'))));

    expect(lineText(container)).toMatch(/^@lain@wired\.example mentioned you/u);
    expect(screen.getByRole('article', { name: 'Post a0 by @lain@wired.example' })).toBeVisible();
  });

  it('calls a mention that answers a post a reply', () => {
    renderLine(seeded(note('mention', status('a', { in_reply_to_id: '41' }))));

    expect(screen.getByText(/replied to you/u)).toBeVisible();
    expect(screen.getByRole('article')).toBeVisible();
  });

  it('puts a quote header over the quoting post', () => {
    renderLine(seeded(note('quote', status('q'))));

    expect(screen.getByText(/quoted you/u)).toBeVisible();
    expect(screen.getByRole('article')).toBeVisible();
  });

  it('falls back to one compact line for a mention with no post', () => {
    renderLine(seeded(note('mention', null)));

    expect(screen.getByText(/mentioned you/u)).toBeVisible();
    expect(screen.queryByRole('article')).toBeNull();
  });

  it.each([
    ['favourite', 'favourited your post'],
    ['reblog', 'boosted your post'],
    ['poll', 'a poll ended'],
    ['update', 'edited a post'],
    ['status', 'posted'],
  ])('shows a %s as one compact line with its words and excerpt', (type, words) => {
    const { container } = renderLine(
      seeded(note(type, status('q', { content: '<p>present day, present time</p>' }))),
    );

    expect(lineText(container)).toContain(words);
    expect(lineText(container)).toContain('"present day, present time"');
    expect(screen.queryByRole('article')).toBeNull();
  });

  it.each([
    ['mention', 'reply'],
    ['quote', 'quote'],
    ['favourite', 'favourite'],
    ['reblog', 'boost'],
    ['reaction', 'react'],
    ['poll', 'poll'],
    ['update', 'compose'],
    ['quoted_update', 'compose'],
    ['status', 'notifications'],
    ['follow', 'account'],
    ['follow_request', 'account'],
  ] as const)('leads a %s with the decorative %s glyph', (type, name) => {
    const { container } = renderLine(seeded(note(type, status('q'))));

    expect(headerGlyph(container)?.querySelector('path')).toHaveAttribute('d', GLYPHS[name]);
  });

  it('shows a reaction with its own emoji instead of a glyph', () => {
    const { container } = renderLine(seeded(note('reaction', status('q'), { emoji: '🔥' })));

    expect(screen.getByText('🔥')).toHaveAttribute('aria-hidden', 'true');
    expect(headerGlyph(container)).toBeNull();
    expect(lineText(container)).toContain('reacted to your post');
  });

  it('marks a kind without a glyph with a plain *', () => {
    const { container } = renderLine(seeded(note('severed_relationships', null)));

    expect(screen.getByText('*')).toHaveAttribute('aria-hidden', 'true');
    expect(headerGlyph(container)).toBeNull();
  });

  it('shows a follow as a compact line with the sentence and no excerpt', () => {
    const { container } = renderLine(seeded(note('follow', null)));

    expect(lineText(container)).toContain('followed you');
    expect(screen.getAllByRole('button')).toHaveLength(1);
  });

  it('shows a kind that names no actor as plain words', () => {
    const { container } = renderLine(seeded(note('severed_relationships', null)));

    expect(lineText(container)).toContain('a moderation action severed some of your follows');
    expect(screen.queryByRole('button')).toBeNull();
  });
});
