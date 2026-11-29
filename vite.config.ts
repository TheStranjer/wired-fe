import { existsSync, readFileSync } from 'node:fs';

import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

import { cryptoChunkPlugin } from './tooling/cryptoChunk.ts';
import { cspPlugin } from './tooling/csp.ts';
import { defaultImagesPlugin } from './tooling/images/plugin.ts';
import { configPath, loadConfig } from './tooling/loadConfig.ts';

// The build-time configuration (decision 3), loaded once and injected into
// the bundle as a constant; the tests run against the same value.
const wiredConfig = loadConfig(configPath(import.meta.dirname, process.env, existsSync), (path) =>
  readFileSync(path, 'utf8'),
);

/** The file name of a lazy chunk, by the module that heads it: a language
 * catalog, the encryption library, or else the emoji list. */
function chunkName(facade: string): string {
  if (facade.includes('/i18n/locales/')) {
    return 'wired.locale.[hash].js';
  }
  return facade.includes('matrix-sdk-crypto-wasm')
    ? 'wired.crypto.[hash].js'
    : 'wired.emoji.[hash].js';
}

export default defineConfig({
  define: { __WIRED_CONFIG__: JSON.stringify(wiredConfig) },
  // Relative asset URLs, so the build can be hosted under any path.
  base: './',
  plugins: [react(), cspPlugin(wiredConfig.instances), defaultImagesPlugin(), cryptoChunkPlugin()],
  css: {
    modules: {
      // The class names are opaque (tests query by role, not by class), and
      // every character of them ships twice — once in the CSS, once in the
      // JS map — where the bytes are mostly incompressible hash. The hash
      // covers the file and the local name, so the local name is left out of
      // the result: four characters keep every class distinct and ship less.
      generateScopedName: '_[hash:base64:4]',
    },
  },
  build: {
    target: 'es2024',
    // Terser, not the default minifier: its multi-pass compression gives a
    // smaller gzipped deliverable.
    // pure_getters lets it drop property reads whose value is unused; the
    // Playwright tests run against this very bundle.
    minify: 'terser',
    terserOptions: {
      ecma: 2020,
      compress: {
        passes: 4,
        pure_getters: true,
        keep_fargs: false,
        unsafe_arrows: true,
        unsafe_methods: true,
        unsafe_comps: true,
        unsafe: true,
      },
    },
    // The deliverable is index.html plus one JS and one CSS file, and the
    // chunk of the Unicode emoji list (WFE-265), a dynamic import: it is
    // fetched when a picker first opens, so it stays out of the main file.
    // The other dynamic imports are the language catalogs (WFE-305), one
    // chunk per language, fetched when that language is first shown. The
    // Matrix encryption library (WFE-351) is emitted as a chunk of its own by
    // tooling/cryptoChunk.ts: the glue is `wired.crypto.[hash].js` and the
    // binary it fetches `wired.crypto.[hash].wasm`, loaded when a Matrix
    // account signs in and never part of the main file.
    cssCodeSplit: false,
    modulePreload: false,
    rolldownOptions: {
      output: {
        entryFileNames: 'wired.[hash].js',
        // The language catalogs (src/i18n/locales, decision 19) and the
        // encryption library are chunks of their own, named apart from the
        // emoji one the size report counts. Every file starts with `wired.`,
        // so the hosting rule that maps `/<any path>/wired.<hash>.*` back to
        // `dist/` covers the chunks a page at a nested path requests (WFE-335).
        chunkFileNames: (chunk) => chunkName(chunk.facadeModuleId ?? ''),
        // The one binary is the encryption library's wasm.
        assetFileNames: (asset) =>
          asset.names.some((name) => name.endsWith('.wasm'))
            ? 'wired.crypto.[hash][extname]'
            : 'wired.[hash][extname]',
      },
    },
  },
  test: {
    environment: 'jsdom',
    // Vitest stubs every stylesheet to an empty module, `?raw` ones too; the
    // theme-token test (src/theme/tokens.test.ts) reads the CSS text itself.
    css: { include: [/\.css\?raw$/] },
    include: ['src/**/*.test.{ts,tsx}', 'tooling/**/*.test.ts'],
    setupFiles: ['src/test/setup.ts'],
    allowOnly: false,
    restoreMocks: true,
    unstubGlobals: true,
    unstubEnvs: true,
    coverage: {
      provider: 'v8',
      // json writes coverage/coverage-final.json, which tooling/coverage/diffCoverage.ts reads.
      reporter: ['text', 'html', 'clover', 'json'],
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.test.{ts,tsx}', 'src/test/**', 'src/app/main.tsx'],
      thresholds: { statements: 95, branches: 90, functions: 95, lines: 95 },
    },
  },
});
