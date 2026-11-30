import { describe, expect, it } from 'vitest';

import { runExclusive } from './exclusive';

/** A promise and the means to settle it from outside. */
function gate(): { promise: Promise<void>; open: () => void } {
  let open = (): void => undefined;
  const promise = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { promise, open };
}

describe(runExclusive, () => {
  it('runs tasks of one key one after another, in the order they were started', async () => {
    const log: string[] = [];
    const first = gate();
    const a = runExclusive('k', async () => {
      log.push('a start');
      await first.promise;
      log.push('a end');
    });
    const b = runExclusive('k', async () => {
      log.push('b start');
      await Promise.resolve();
      log.push('b end');
    });
    await Promise.resolve();

    expect(log).toStrictEqual(['a start']);

    first.open();
    await Promise.all([a, b]);

    expect(log).toStrictEqual(['a start', 'a end', 'b start', 'b end']);
  });

  it('does not make different keys wait for each other', async () => {
    const held = gate();
    const slow = runExclusive('one', async () => {
      await held.promise;
    });

    await expect(runExclusive('two', async () => await Promise.resolve('done'))).resolves.toBe(
      'done',
    );

    held.open();
    await slow;
  });

  it('hands a task its predecessor having failed, and passes its own failure on', async () => {
    const failing = runExclusive('k', async () => {
      await Promise.resolve();
      throw new Error('boom');
    });
    const after = runExclusive('k', async () => await Promise.resolve('next'));

    await expect(failing).rejects.toThrow('boom');
    await expect(after).resolves.toBe('next');
  });
});
