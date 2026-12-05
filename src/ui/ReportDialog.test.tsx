/**
 * Tests for the report dialog and its follow-up: the fields, the comment
 * counter, categories and rules, the forward box, the hourglass, the error,
 * Escape and the buttons.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import type { JSX } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { ReportDialog, type ReportDialogProps } from './ReportDialog';
import { ReportFollowUp } from './ReportFollowUp';
import type { ReportDraft } from './reportTypes';

const DRAFT: ReportDraft = {
  posts: new Set(['one']),
  comment: 'hi',
  forward: false,
  category: 'other',
  ruleIds: new Set<string>(),
};

const BASE: ReportDialogProps = {
  handle: 'alice@host',
  rules: [],
  posts: [
    { value: 'one', label: 'first post' },
    { value: 'two', label: 'second post' },
  ],
  remoteDomain: null,
  draft: DRAFT,
  onChange: () => undefined,
  sending: false,
  error: null,
  onSend: () => undefined,
  onCancel: () => undefined,
};

/** The dialog holding its own draft. */
function Stateful(props: Partial<ReportDialogProps>): JSX.Element {
  const [draft, setDraft] = useState(DRAFT);
  return (
    <ReportDialog
      {...BASE}
      {...props}
      draft={draft}
      onChange={(patch) => {
        setDraft((current) => ({ ...current, ...patch }));
      }}
    />
  );
}

/** The checkbox or radio called {@link name}. */
function box(name: string, role: 'checkbox' | 'radio' = 'checkbox'): HTMLElement {
  return screen.getByRole(role, { name });
}

describe(ReportDialog, () => {
  it('is labelled by the account, with the reported post ticked', () => {
    render(<Stateful />);

    expect(screen.getByRole('dialog', { name: 'Report @alice@host' })).toBeVisible();
    expect(box('first post')).toBeChecked();
    expect(box('second post')).not.toBeChecked();
    expect(screen.queryByRole('radio')).toBeNull();
    expect(screen.queryByRole('checkbox', { name: /Forward/u })).toBeNull();
  });

  it('ticks and unticks posts', () => {
    render(<Stateful />);

    fireEvent.click(box('first post'));
    fireEvent.click(box('second post'));

    expect(box('first post')).not.toBeChecked();
    expect(box('second post')).toBeChecked();
  });

  it('counts the comment to 1000', () => {
    render(<Stateful />);
    const comment = screen.getByRole('textbox', { name: 'Comment' });

    fireEvent.change(comment, { target: { value: 'spam' } });

    expect(comment).toHaveAccessibleDescription('4/1000');
    expect(comment).toHaveAttribute('maxlength', '1000');
  });

  it('shows the rules as checkboxes under Breaks server rules, with plain text', () => {
    render(<Stateful rules={[{ id: '1', text: '<b>Be kind</b>', hint: 'really' }]} />);

    expect(box('Other', 'radio')).toBeChecked();
    expect(screen.queryByRole('checkbox', { name: '<b>Be kind</b>' })).toBeNull();

    fireEvent.click(box('Breaks server rules', 'radio'));
    fireEvent.click(box('<b>Be kind</b>'));

    expect(box('<b>Be kind</b>')).toBeChecked();
    expect(box('<b>Be kind</b>')).toHaveAccessibleDescription('really');
  });

  it('offers the four categories', () => {
    render(<Stateful rules={[{ id: '1', text: 'Be kind', hint: '' }]} />);

    for (const name of ['Spam', 'Breaks server rules', 'Illegal content', 'Other']) {
      expect(box(name, 'radio')).toBeVisible();
    }
  });

  it('offers forwarding for a remote account, off at first', () => {
    render(<Stateful posts={[]} remoteDomain="other.example" />);
    const forward = box('Forward to other.example');

    expect(forward).not.toBeChecked();

    fireEvent.click(forward);

    expect(forward).toBeChecked();
  });

  it('shows an hourglass while sending, and the server message after a failure', () => {
    render(<Stateful error="HTTP 422: nope" sending />);

    expect(screen.getByRole('img', { name: 'Sending the report' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Send' })).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByRole('alert')).toHaveTextContent('HTTP 422: nope');
  });

  it('sends with Send, and cancels with Cancel and Escape', () => {
    const onSend = vi.fn<() => void>();
    const onCancel = vi.fn<() => void>();
    render(<Stateful onCancel={onCancel} onSend={onSend} />);

    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });

    expect(onSend).toHaveBeenCalledTimes(1);
    expect(onCancel).toHaveBeenCalledTimes(2);
  });
});

describe(ReportFollowUp, () => {
  it('opens on Not now and hands on each choice', () => {
    const calls: string[] = [];
    render(
      <ReportFollowUp
        error="refused"
        handle="alice@host"
        onBlock={() => calls.push('block')}
        onClose={() => calls.push('close')}
        onMute={() => calls.push('mute')}
      />,
    );

    expect(screen.getByRole('dialog', { name: 'Also mute or block @alice@host?' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Not now' })).toHaveFocus();
    expect(screen.getByRole('alert')).toHaveTextContent('refused');

    for (const name of ['Mute', 'Block', 'Not now']) {
      fireEvent.click(screen.getByRole('button', { name }));
    }

    expect(calls).toStrictEqual(['mute', 'block', 'close']);
  });
});
