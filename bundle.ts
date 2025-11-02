/**
 * Bundle dioxus-react-bridge into a standalone file
 * This bundles all the code but marks React as external
 */

import { $ } from "bun";

console.log('📦 Bundling dioxus-react-bridge...');

const result = await Bun.build({
  entrypoints: ['./src/index.ts'],
  outdir: './dist',
  naming: 'index.js', // ✅ Use index.js so package.json "main" works
  minify: false, // Keep readable for debugging
  target: 'browser',
  format: 'esm',

  // Mark React as external - don't bundle it
  external: ['react', 'react-dom', 'react/jsx-runtime'],

  sourcemap: 'external',
});

if (!result.success) {
  console.error('❌ Build failed');
  for (const message of result.logs) {
    console.error(message);
  }
  process.exit(1);
}

console.log('✅ Bundle successful!');
console.log(`📦 Output: ${result.outputs.length} file(s) in ./dist`);

// Show bundle info
for (const output of result.outputs) {
  const size = (output.size / 1024).toFixed(2);
  console.log(`   - ${output.path} (${size} KB)`);
}
