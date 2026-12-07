/**
 * Tests for track lengths: formatting around the minute and hour boundaries,
 * and which typed forms are read.
 */
import { describe, expect, it } from 'vitest';

import {
  formatLength,
  isValidLength,
  MIN_LENGTH_MS,
  normalizeLengthMs,
  parseLength,
} from './trackLength';

describe(formatLength, () => {
  it.each([
    [0, '0:00'],
    [59_000, '0:59'],
    [60_000, '1:00'],
    [61_000, '1:01'],
    [61_999, '1:01'],
    [3_599_000, '59:59'],
    [3_600_000, '1:00:00'],
    [3_723_000, '1:02:03'],
    [36_000_000, '10:00:00'],
  ])('shows %i ms as %s', (ms, expected) => {
    expect(formatLength(ms)).toBe(expected);
  });
});

describe(parseLength, () => {
  it.each([
    ['0', 0],
    ['59', 59_000],
    ['90', 90_000],
    ['1:30', 90_000],
    [' 1:30 ', 90_000],
    ['90:00', 5_400_000],
    ['59:59', 3_599_000],
    ['1:00:00', 3_600_000],
    ['1:02:03', 3_723_000],
  ])('reads "%s" as %i ms', (text, expected) => {
    expect(parseLength(text)).toBe(expected);
  });

  it.each([
    '',
    '   ',
    '1:60',
    '1:60:00',
    '1:00:60',
    'a:10',
    '1:a',
    '1:',
    ':30',
    '-5',
    '1.5',
    '1: 30',
    '1:00:00:00',
  ])('is null for "%s"', (text) => {
    expect(parseLength(text)).toBeNull();
  });
});

describe(isValidLength, () => {
  it.each([
    ['', true],
    ['   ', true],
    ['1:30', true],
    ['3:45', true],
    ['10', true],
    ['0:10', true],
    ['9', false],
    ['0:09', false],
    ['1:60', false],
    ['soon', false],
  ])('judges "%s" as %s', (text, expected) => {
    expect(isValidLength(text)).toBe(expected);
  });

  it('accepts exactly the shortest length and nothing below it', () => {
    expect(parseLength('0:10')).toBe(MIN_LENGTH_MS);
    expect(normalizeLengthMs(MIN_LENGTH_MS)).toBe(MIN_LENGTH_MS);
  });
});

describe(normalizeLengthMs, () => {
  it.each([
    [null, null],
    [0, null],
    [-5, null],
    [374, 374_000],
    [9999, 9_999_000],
    [10_000, 10_000],
    [243_000, 243_000],
  ])('reads %j as %j ms', (length, expected) => {
    expect(normalizeLengthMs(length)).toBe(expected);
  });
});
