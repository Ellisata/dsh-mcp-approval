import { build } from 'esbuild'

await build({
  entryPoints: ['src/client/index.js'],
  outfile: 'client.js',
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: 'es2022',
  external: ['react'],
  legalComments: 'none',
  logLevel: 'info',
})
