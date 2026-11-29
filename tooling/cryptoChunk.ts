/**
 * Vite plugin that keeps the Matrix encryption library a chunk of its own
 * (WFE-351, decision 2). `@matrix-org/matrix-sdk-crypto-wasm` is several
 * megabytes, so the app reaches it only through the dynamic `import()` in
 * `src/crypto/load.ts`. Until a Matrix session calls that, nothing in the app
 * imports the loader and the bundler would drop the library; this emits it as
 * a chunk so `wired.crypto.[hash].js` and the `.wasm` it fetches are always in
 * `dist/` (vite.config.ts names them), and never in the main bundle. A build
 * only: the dev server loads the package on demand.
 */
import type { Plugin } from 'vite';

/** The package that holds the glue JS and the wasm binary. */
const CRYPTO_PACKAGE = '@matrix-org/matrix-sdk-crypto-wasm';

/** The plugin: emits the crypto package as a chunk of its own. */
export function cryptoChunkPlugin(): Plugin {
  return {
    name: 'wired-crypto-chunk',
    apply: 'build',
    buildStart() {
      this.emitFile({ type: 'chunk', id: CRYPTO_PACKAGE, name: 'crypto' });
    },
  };
}
