import { build } from 'esbuild'
const settings = { bundle: true, format: 'esm', target: 'es2022', platform: 'node', legalComments: 'none' }
await build({
  ...settings,
  entryPoints: ['src/worker.ts'],
  outfile: 'dist/worker.mjs',
  conditions: ['workerd', 'worker', 'browser'],
  minify: true,
})
if (!process.argv.includes('--worker'))
  await build({ ...settings, entryPoints: ['src/node.ts'], outfile: 'dist/server.mjs', packages: 'external' })
