/**
 * Configurable Build Utility for Dioxus React Apps
 *
 * Provides a simple, opinionated build process for React apps that will be
 * embedded in Dioxus applications. Handles bundling, CSS processing, asset
 * optimization, and copying to the Dioxus assets directory.
 *
 * @example
 * ```typescript
 * // build.ts
 * import { buildForDioxus } from '@deckyfx/dioxus-react-bridge/build';
 *
 * await buildForDioxus({
 *   entrypoint: './src/index.tsx',
 *   dioxusAssetsPath: '../my-dioxus-app/assets/react'
 * });
 * ```
 */

import type { BuildConfig as BunBuildConfig } from 'bun';
import { mkdir } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { existsSync } from 'node:fs';

/**
 * Build configuration options
 */
export interface DioxusBuildConfig {
  /**
   * Entry point for your React app
   * @default './src/index.tsx'
   */
  entrypoint?: string;

  /**
   * Output directory for the build
   * @default './dist'
   */
  outdir?: string;

  /**
   * Output filename
   * @default 'bundle.js'
   */
  outputFilename?: string;

  /**
   * Path to your Dioxus app's assets directory
   * The bundle will be copied here after building
   * @example '../my-dioxus-app/assets/react'
   */
  dioxusAssetsPath?: string;

  /**
   * Whether to minify the output
   * @default true
   */
  minify?: boolean;

  /**
   * Target environment
   * @default 'browser'
   */
  target?: 'browser' | 'bun' | 'node';

  /**
   * Tailwind CSS configuration (optional)
   *
   * Note: Tailwind CSS v4 is typically handled automatically via @import "tailwindcss" in your CSS files.
   * You usually don't need this option for v4. This is mainly for Tailwind v3 or custom processing needs.
   *
   * @example
   * ```typescript
   * // Tailwind v3
   * tailwind: {
   *   input: './src/App.css',
   *   output: './src/App.processed.css',
   *   options: '--minify'
   * }
   *
   * // Tailwind v4 - Usually not needed, just use @import in CSS:
   * // @import "tailwindcss";
   * ```
   */
  tailwind?: {
    /**
     * Input CSS file path
     * @default './src/App.css'
     */
    input?: string;

    /**
     * Output CSS file path (will be bundled)
     * @default './src/App.processed.css'
     */
    output?: string;

    /**
     * Additional Tailwind CLI options
     * @default '--minify'
     */
    options?: string;
  };

  /**
   * Custom loaders for file types
   * Overrides default loaders
   */
  loaders?: Record<string, 'js' | 'jsx' | 'ts' | 'tsx' | 'css' | 'text' | 'file' | 'json'>;

  /**
   * External packages to not bundle
   * @default []
   */
  external?: string[];

  /**
   * Environment variables to define
   */
  define?: Record<string, string>;

  /**
   * Custom Bun build config to merge with defaults
   * This allows full customization if needed
   */
  customBunConfig?: Partial<BunBuildConfig>;

  /**
   * Whether to show verbose output
   * @default false
   */
  verbose?: boolean;
}

/**
 * Default loaders for common file types
 */
const DEFAULT_LOADERS: Record<string, 'text' | 'file'> = {
  '.css': 'text',
  '.svg': 'file',
  '.png': 'file',
  '.jpg': 'file',
  '.jpeg': 'file',
  '.gif': 'file',
  '.webp': 'file',
  '.woff': 'file',
  '.woff2': 'file',
  '.ttf': 'file',
  '.otf': 'file',
  '.eot': 'file',
};

/**
 * Build a React app for Dioxus integration
 *
 * This function handles the complete build process:
 * 1. Process Tailwind CSS (if configured)
 * 2. Bundle React app with all assets
 * 3. Copy bundle to Dioxus assets directory
 *
 * @param config - Build configuration options
 * @returns Promise that resolves when build is complete
 *
 * @example
 * ```typescript
 * // Minimal configuration
 * await buildForDioxus({
 *   dioxusAssetsPath: '../my-dioxus-app/assets/react'
 * });
 *
 * // Full configuration
 * await buildForDioxus({
 *   entrypoint: './src/main.tsx',
 *   outdir: './build',
 *   outputFilename: 'app.js',
 *   dioxusAssetsPath: '../dioxus-app/assets/react',
 *   minify: true,
 *   tailwind: {
 *     input: './src/styles.css',
 *     output: './src/styles.processed.css'
 *   },
 *   verbose: true
 * });
 * ```
 */
export async function buildForDioxus(config: DioxusBuildConfig = {}): Promise<void> {
  const {
    entrypoint = './src/index.tsx',
    outdir = './dist',
    outputFilename = 'bundle.js',
    dioxusAssetsPath,
    minify = true,
    target = 'browser',
    tailwind,
    loaders = {},
    external = [],
    define = {},
    customBunConfig = {},
    verbose = false,
  } = config;

  const log = (message: string) => console.log(message);
  const logVerbose = (message: string) => verbose && console.log(`  ${message}`);

  try {
    // Step 1: Process Tailwind CSS if configured
    if (tailwind) {
      log('📦 Processing Tailwind CSS...');
      const tailwindInput = tailwind.input || './src/App.css';
      const tailwindOutput = tailwind.output || './src/App.processed.css';
      const tailwindOptions = tailwind.options || '--minify';

      logVerbose(`Input: ${tailwindInput}`);
      logVerbose(`Output: ${tailwindOutput}`);

      // Check if input file exists
      if (!existsSync(tailwindInput)) {
        console.warn(`⚠️  Tailwind input file not found: ${tailwindInput}`);
        console.warn('   Skipping Tailwind processing...');
      } else {
        try {
          // Try to detect Tailwind version
          const { $ } = await import('bun');

          // Check if tailwindcss v4 is installed (uses @tailwindcss/cli package)
          const hasTailwindV4 = existsSync('./node_modules/@tailwindcss/cli');

          if (hasTailwindV4) {
            // Tailwind v4: Use @tailwindcss/cli
            logVerbose('Detected Tailwind CSS v4');
            await $`bunx @tailwindcss/cli -i ${tailwindInput} -o ${tailwindOutput} ${tailwindOptions.split(' ')}`;
          } else {
            // Tailwind v3: Use tailwindcss
            logVerbose('Using Tailwind CSS v3 CLI');
            await $`bunx tailwindcss -i ${tailwindInput} -o ${tailwindOutput} ${tailwindOptions.split(' ')}`;
          }
          logVerbose('✓ Tailwind CSS processed');
        } catch (error: any) {
          // If Tailwind CLI fails, provide helpful error message
          console.warn(`⚠️  Tailwind CSS processing failed: ${error.message}`);
          console.warn('   Note: Tailwind CSS v4 uses @import "tailwindcss" directly in CSS.');
          console.warn('   You can skip the tailwind config option and let Bun handle it automatically.');
          console.warn('   Continuing with build...');
        }
      }
    }

    // Step 2: Create output directory
    log('📁 Creating output directory...');
    await mkdir(outdir, { recursive: true });
    logVerbose(`Directory: ${outdir}`);

    // Step 3: Resolve React paths to ensure single React instance
    const reactPath = resolve('./node_modules/react');
    const reactDomPath = resolve('./node_modules/react-dom');
    logVerbose(`React path: ${reactPath}`);
    logVerbose(`ReactDOM path: ${reactDomPath}`);

    // Step 4: Build React app
    log('📦 Building React app...');
    logVerbose(`Entrypoint: ${entrypoint}`);
    logVerbose(`Output: ${outdir}/${outputFilename}`);
    logVerbose(`Minify: ${minify}`);

    const buildConfig: BunBuildConfig = {
      entrypoints: [entrypoint],
      outdir,
      naming: outputFilename,
      minify,
      target,
      external,
      define,
      loader: {
        ...DEFAULT_LOADERS,
        ...loaders,
      },
      ...customBunConfig,
    };

    const result = await Bun.build(buildConfig);

    if (!result.success) {
      console.error('❌ Build failed');
      for (const message of result.logs) {
        console.error(message);
      }
      throw new Error('Build failed');
    }

    log('✅ Build successful!');
    log(`📦 Output: ${result.outputs.length} file(s) in ${outdir}`);

    // Step 5: Copy to Dioxus assets if path provided
    if (dioxusAssetsPath) {
      log('📋 Copying bundle to Dioxus assets...');
      logVerbose(`Destination: ${dioxusAssetsPath}`);

      await mkdir(dioxusAssetsPath, { recursive: true });

      const { $ } = await import('bun');
      const sourcePath = `${outdir}/${outputFilename}`;
      const destPath = `${dioxusAssetsPath}/${outputFilename}`;

      await $`cp ${sourcePath} ${destPath}`;

      log(`✅ Bundle copied to ${destPath}`);
    }

    log('🎉 Build process complete!');
  } catch (error) {
    console.error('❌ Build process failed:', error);
    throw error;
  }
}

/**
 * Create a custom build configuration with defaults
 *
 * Useful for creating reusable build configurations
 *
 * @param config - Partial build configuration
 * @returns Complete build configuration
 *
 * @example
 * ```typescript
 * const myConfig = createBuildConfig({
 *   dioxusAssetsPath: '../my-app/assets/react',
 *   minify: process.env.NODE_ENV === 'production'
 * });
 *
 * await buildForDioxus(myConfig);
 * ```
 */
export function createBuildConfig(config: DioxusBuildConfig): DioxusBuildConfig {
  return {
    entrypoint: config.entrypoint || './src/index.tsx',
    outdir: config.outdir || './dist',
    outputFilename: config.outputFilename || 'bundle.js',
    dioxusAssetsPath: config.dioxusAssetsPath || '',
    minify: config.minify ?? true,
    target: config.target || 'browser',
    tailwind: config.tailwind,
    loaders: config.loaders || {},
    external: config.external || [],
    define: config.define || {},
    customBunConfig: config.customBunConfig || {},
    verbose: config.verbose ?? false,
  };
}

/**
 * Watch mode for development
 *
 * Watches for file changes and rebuilds automatically
 *
 * @param config - Build configuration options
 *
 * @example
 * ```typescript
 * // watch.ts
 * import { watchForDioxus } from '@deckyfx/dioxus-react-bridge/build';
 *
 * await watchForDioxus({
 *   dioxusAssetsPath: '../my-dioxus-app/assets/react',
 *   verbose: true
 * });
 * ```
 */
export async function watchForDioxus(config: DioxusBuildConfig = {}): Promise<void> {
  console.log('👀 Watch mode enabled...');
  console.log('   Watching for changes...');
  console.log('   Press Ctrl+C to stop\n');

  const { watch } = await import('node:fs');
  const srcDir = dirname(config.entrypoint || './src/index.tsx');

  let isBuilding = false;

  const rebuild = async () => {
    if (isBuilding) return;
    isBuilding = true;

    console.log('\n🔄 Files changed, rebuilding...');
    try {
      await buildForDioxus(config);
    } catch (error) {
      console.error('Build failed:', error);
    } finally {
      isBuilding = false;
    }
  };

  // Initial build
  await rebuild();

  // Watch for changes
  watch(
    srcDir,
    { recursive: true },
    (_eventType: string | null, filename: string | null) => {
      if (filename && !filename.includes('node_modules') && !filename.includes('.processed.')) {
        rebuild();
      }
    }
  );
}
