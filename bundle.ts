/**
 * Bundle dioxus-react-bridge into standalone files
 * Bundles all code but marks React as external
 */

import { cp } from "fs/promises";
import { existsSync } from "fs";

console.log("📦 Bundling dioxus-react-bridge...\n");

// Step 1: Generate type declarations with tsc
console.log("📝 Generating type declarations...");
const tscResult = Bun.spawnSync(["bunx", "tsc", "--emitDeclarationOnly"], {
  cwd: import.meta.dir,
  stderr: "pipe",
  stdout: "pipe",
});
if (tscResult.exitCode !== 0) {
  console.error("⚠️  tsc warnings (declarations may still be usable):");
  console.error(tscResult.stderr.toString());
}

// Copy global.d.ts (not handled by bundle since it's types-only)
if (existsSync("src/global.d.ts")) {
  await cp("src/global.d.ts", "dist/global.d.ts");
  console.log("   ✅ global.d.ts copied");
}

// Step 2: Bundle main entry (React hooks, components, core)
console.log("\n📦 Bundling main entry...");
const mainResult = await Bun.build({
  entrypoints: ["./src/index.ts"],
  outdir: "./dist",
  naming: "index.js",
  minify: false,
  target: "browser",
  format: "esm",
  external: ["react", "react-dom", "react/jsx-runtime", "react/jsx-dev-runtime"],
  sourcemap: "external",
  define: {
    "process.env.NODE_ENV": JSON.stringify("production"),
  },
});

if (!mainResult.success) {
  console.error("❌ Main bundle failed");
  for (const log of mainResult.logs) console.error(log);
  process.exit(1);
}
console.log(
  `   ✅ index.js (${(mainResult.outputs[0]!.size / 1024).toFixed(2)} KB)`,
);

// Step 3: Bundle build utility (no React dependency)
console.log("\n📦 Bundling build utility...");
const buildResult = await Bun.build({
  entrypoints: ["./src/build/index.ts"],
  outdir: "./dist/build",
  naming: "index.js",
  minify: false,
  target: "bun",
  format: "esm",
  external: ["bun", "node:*"],
  sourcemap: "external",
});

if (!buildResult.success) {
  console.error("❌ Build utility bundle failed");
  for (const log of buildResult.logs) console.error(log);
  process.exit(1);
}
console.log(
  `   ✅ build/index.js (${(buildResult.outputs[0]!.size / 1024).toFixed(2)} KB)`,
);

// Step 4: Create global.js (empty module, types-only export)
await Bun.write("dist/global.js", "// Types-only export, see global.d.ts\nexport {};\n");
console.log("   ✅ global.js (types-only)");

// Summary
console.log("\n🎉 Bundle complete!");
console.log("   dist/index.js       - Main hooks & components (React external)");
console.log("   dist/index.d.ts     - Type declarations");
console.log("   dist/global.js      - Global type augmentations");
console.log("   dist/global.d.ts    - Window type declarations");
console.log("   dist/build/index.js - Build utility for Dioxus apps");
