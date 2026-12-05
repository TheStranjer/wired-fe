/**
 * Tests for the filters window's add and edit form: a phrase and a context are
 * required, drop is for home and notifications, the expiry presets, the
 * prefill, the cache after a save and the instance's refusal.
 */
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { windowKind } from './windowKind';
import { FILTER_ACCOUNT, filterV1 } from '../../test/filterDesk';
import { refuseFilters } from '../../test/filterServer';
import { press, showFilters } from '../../test/filtersView';

const { origin } = FILTER_ACCOUNT;
const { Component } = windowKind;
const PLAIN = filterV1('plain');
const DROPPING = filterV1('spoilers', {
  whole_word: true,
  irreversible: true,
  expires_at: '2030-01-01T00:00:00.000Z',
});

/** The window with the add form open. */
async function adding() {
  const instance = await showFilters(Component, [PLAIN]);
  press('Add filter');
  return instance;
}

function box(name: string): HTMLElement {
  return screen.getByRole('checkbox', { name });
}

function tick(...names: readonly string[]): void {
  for (const name of names) {
    fireEvent.click(box(name));
  }
}

function type(value: string): void {
  fireEvent.change(screen.getByRole('textbox', { name: 'Phrase' }), { target: { value } });
}

function expiry(): HTMLElement {
  return screen.getByRole('combobox', { name: /^Expires/u });
}

describe('the filter form', () => {
  it('requires a phrase and a context', async () => {
    const instance = await adding();
    type('   ');
    tick('home', 'notifications', 'public', 'threads');
    press('Save');

    const alerts = screen.getAllByRole('alert').map((one) => one.textContent);

    expect(alerts).toStrictEqual(['Enter a phrase.', 'Choose at least one context.']);
    expect(instance.calls).toStrictEqual([]);
  });

  it('offers drop only while home and notifications are all that is checked', async () => {
    await adding();
    const drop = box('Drop instead of hide');

    expect(drop).toBeDisabled();

    tick('public', 'threads');

    expect(drop).toBeEnabled();

    tick('home', 'notifications');

    expect(drop).toBeDisabled();

    tick('notifications', 'profiles');

    expect(drop).toBeDisabled();
  });

  it('adds a filter and refreshes the list and the cache', async () => {
    const instance = await adding();
    type(' lain ');
    tick('public', 'threads', 'Whole word', 'Drop instead of hide');
    press('Save');
    const made = await screen.findByText('made', { selector: 'strong' });

    expect(made).toBeInTheDocument();
    expect(instance.calls.map((call) => call.body)).toStrictEqual([
      {
        phrase: 'lain',
        context: ['home', 'notifications'],
        irreversible: true,
        whole_word: true,
        expires_in: null,
      },
    ]);
    expect(screen.getByRole('status', { name: 'cache' })).toHaveTextContent('plain,made');
    expect(screen.queryByRole('form')).toBeNull();
  });

  it.each([
    ['never', null],
    ['30 min', 1800],
    ['1 h', 3600],
    ['6 h', 21_600],
    ['12 h', 43_200],
    ['1 day', 86_400],
    ['1 week', 604_800],
  ])('sends the expiry %s as %s', async (label, seconds) => {
    const instance = await adding();
    type('x');
    const option = within(expiry()).getByRole<HTMLOptionElement>('option', { name: label });
    fireEvent.change(expiry(), { target: { value: option.value } });
    press('Save');

    await waitFor(() => {
      expect(instance.calls[0]?.body).toMatchObject({ expires_in: seconds });
    });
  });

  it("shows the instance's refusal under the form", async () => {
    await adding();
    refuseFilters(origin, 'post', 'Phrase is taken');
    type('plain');
    press('Save');

    const refusal = await screen.findByRole('alert');

    expect(refusal).toHaveTextContent('HTTP 422: Phrase is taken');
    expect(screen.getByRole('form', { name: 'Add filter' })).toBeInTheDocument();
  });

  it('edits a filter in place of the list, prefilled', async () => {
    await showFilters(Component, [DROPPING]);
    press('Edit filter “spoilers”');

    expect(screen.queryByRole('list', { name: 'filters' })).toBeNull();
    expect(screen.getByRole('textbox', { name: 'Phrase' })).toHaveValue('spoilers');
    expect(box('home')).toBeChecked();
    expect(box('public')).not.toBeChecked();
    expect(expiry()).toHaveDisplayValue('unchanged');
  });

  it("prefills the edit form's two options", async () => {
    await showFilters(Component, [DROPPING]);
    press('Edit filter “spoilers”');

    expect(box('Whole word')).toBeChecked();
    expect(box('Drop instead of hide')).toBeChecked();
  });

  it('saves an edit to the filter, keeping its expiry', async () => {
    const instance = await showFilters(Component, [DROPPING]);
    press('Edit filter “spoilers”');
    press('Save');
    await screen.findByRole('list', { name: 'filters' });

    expect(instance.calls).toMatchObject([{ method: 'PUT', id: 'spoilers' }]);
    expect(instance.calls[0]?.body).toStrictEqual({
      phrase: 'spoilers',
      context: ['home'],
      irreversible: true,
      whole_word: true,
    });
  });

  it('leaves the edit form on Cancel without sending', async () => {
    const instance = await showFilters(Component, [PLAIN]);
    press('Edit filter “plain”');

    expect(expiry()).toHaveDisplayValue('never');
    expect(within(expiry()).queryByRole('option', { name: 'unchanged' })).toBeNull();

    press('Cancel');

    expect(screen.queryByRole('form')).toBeNull();
    expect(screen.getByRole('list', { name: 'filters' })).toBeInTheDocument();
    expect(instance.calls).toStrictEqual([]);
  });
});
