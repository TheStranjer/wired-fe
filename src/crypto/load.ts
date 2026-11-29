/**
 * The loader of the Matrix end-to-end encryption wasm (WFE-351, decision 20).
 * `@matrix-org/matrix-sdk-crypto-wasm` is several megabytes, so it is brought
 * in by a dynamic `import()` and ships as the `wired.crypto.*` chunk plus the
 * `.wasm` binary it fetches (decision 2), never in the main bundle. Nothing
 * loads it until a Matrix session first asks for it.
 */
import type * as CryptoWasm from '@matrix-org/matrix-sdk-crypto-wasm';

/** The initialised wasm module: the bindings of the encryption library. */
export type CryptoModule = typeof CryptoWasm;

/** The load in flight or done, so every caller shares one import and one init. */
let loading: Promise<CryptoModule> | null = null;

/** Imports the package and instantiates its wasm. */
async function importAndInit(): Promise<CryptoModule> {
  const module = await import('@matrix-org/matrix-sdk-crypto-wasm');
  await module.initAsync();
  return module;
}

/**
 * The encryption module, ready to use. The first call imports the package and
 * runs its `initAsync()`; every later call gets the same promise, so the wasm
 * is fetched and instantiated once. A failed load is forgotten, so the next
 * call tries again.
 */
export async function loadCrypto(): Promise<CryptoModule> {
  loading ??= importAndInit().catch((error: unknown) => {
    loading = null;
    throw error;
  });
  return loading;
}
