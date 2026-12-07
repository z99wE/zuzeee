import { build } from 'vite';

// Builds both the client bundle (dist/client) and the server bundle
// (dist/server) that devvit.json points at. Run by `devvit playtest`
// (scripts.dev) and `devvit upload` (scripts.build).
const configs = ['vite.config.client.ts', 'vite.config.server.ts'];

for (const config of configs) {
  console.log(`\n=== building ${config} ===`);
  await build({ configFile: config });
}

console.log('\nAll bundles built.');
