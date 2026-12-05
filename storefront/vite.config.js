import {readFileSync} from 'node:fs';
import {defineConfig} from 'vite';
import {cloudflare} from '@cloudflare/vite-plugin';

// Reuse the storefront's dated snapshot when both live sources are unavailable.
const catalogScript = readFileSync(new URL('./dist/game-data.js', import.meta.url), 'utf8');
const catalog = JSON.parse(catalogScript.replace(/^const gameCatalog = /, '').replace(/;\s*$/, ''));
const snapshot = {
  checkedAt:catalog.checkedAt,
  prices:Object.fromEntries(Object.entries(catalog.offers).map(([slug, offer]) => [slug, offer.amount])),
  source:'snapshot'
};

export default defineConfig({
  define:{__PUBLISHED_PRICES__:JSON.stringify(snapshot)},
  publicDir:'dist',
  build:{outDir:'build'},
  plugins:[cloudflare({viteEnvironment:{name:'server'}})]
});
