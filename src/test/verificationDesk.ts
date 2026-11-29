/**
 * A helper of the verification tests (WFE-393) that needs nothing from the
 * app's layers: a way to let every promise chain that needs no timer run to
 * its end. The rest of the scaffolding is `src/matrix/crypto/verificationFixtures`.
 */

/** Lets every promise chain that needs no timer run to its end; the fakes answer at once. */
export async function settle(): Promise<void> {
  for (let turn = 0; turn < 50; turn += 1) {
    await Promise.resolve();
  }
}
