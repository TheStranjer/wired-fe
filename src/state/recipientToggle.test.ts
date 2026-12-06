/**
 * Tests for choosing who a reply is addressed to (WFE-478): an acct is found by
 * its whole name or by an unambiguous local part, any case, with or without
 * the `@`; ticking and unticking keep the order of the recipients and work on
 * every one of them, the author included; and the "To:" line names the first
 * two addressed accts and counts the rest.
 */
import { describe, expect, it } from 'vitest';

import { allAddressed } from './recipients';
import {
  findRecipient,
  isAddressed,
  lineNames,
  setAddressed,
  toggledRecipient,
} from './recipientToggle';

/** The author first, then two mentions, two of them on one local name. */
const ALL = ['nine@pleroma.example', 'alice@wired.example', 'alice@other.example'];

describe(findRecipient, () => {
  it('finds an acct whole, in any case and behind an @', () => {
    const recipients = allAddressed(ALL);

    expect(findRecipient(recipients, 'alice@wired.example')).toBe('alice@wired.example');
    expect(findRecipient(recipients, '@Alice@Wired.Example')).toBe('alice@wired.example');
  });

  it('finds an acct by its local part when only one has it', () => {
    expect(findRecipient(allAddressed(ALL), 'nine')).toBe('nine@pleroma.example');
  });

  it('finds nothing for a local part two accts share, or for a stranger', () => {
    const recipients = allAddressed(ALL);

    expect(findRecipient(recipients, 'alice')).toBeNull();
    expect(findRecipient(recipients, 'bob@wired.example')).toBeNull();
  });
});

describe(setAddressed, () => {
  it('leaves an acct out, the first one too', () => {
    const left = setAddressed(allAddressed(ALL), 'nine@pleroma.example', false);

    expect(left).toStrictEqual({ all: ALL, addressed: ALL.slice(1) });
    expect(isAddressed(left, 'nine@pleroma.example')).toBe(false);
  });

  it('puts an acct back in its place, whatever order they were ticked in', () => {
    const none = { all: ALL, addressed: [] };

    const some = setAddressed(setAddressed(none, ALL[2] ?? '', true), ALL[0] ?? '', true);

    expect(some.addressed).toStrictEqual([ALL[0], ALL[2]]);
  });

  it('changes nothing for an acct already as asked', () => {
    expect(setAddressed(allAddressed(ALL), ALL[1] ?? '', true)).toStrictEqual(allAddressed(ALL));
  });
});

describe(toggledRecipient, () => {
  it('turns the state of one acct over, both ways', () => {
    const left = toggledRecipient(allAddressed(ALL), ALL[1] ?? '');

    expect(left.addressed).toStrictEqual([ALL[0], ALL[2]]);
    expect(toggledRecipient(left, ALL[1] ?? '')).toStrictEqual(allAddressed(ALL));
  });
});

describe(lineNames, () => {
  it('names one, two, and two of five with the rest counted', () => {
    expect(lineNames(allAddressed(ALL.slice(0, 1)))).toStrictEqual({ named: [ALL[0]], more: 0 });
    expect(lineNames(allAddressed(ALL.slice(0, 2)))).toStrictEqual({
      named: ALL.slice(0, 2),
      more: 0,
    });
    expect(lineNames(allAddressed([...ALL, 'd@x', 'e@x']))).toStrictEqual({
      named: ALL.slice(0, 2),
      more: 3,
    });
  });

  it('names the addressed ones only, and nobody when none is', () => {
    expect(lineNames({ all: ALL, addressed: [ALL[2] ?? ''] }).named).toStrictEqual([ALL[2]]);
    expect(lineNames({ all: ALL, addressed: [] })).toStrictEqual({ named: [], more: 0 });
  });
});
