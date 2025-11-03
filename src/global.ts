/**
 * Global Type Declarations Module
 *
 * This module enables importing global type declarations as a side-effect.
 * When you import this module, TypeScript will load the global.d.ts file
 * and make window.dioxusBridge and related types available.
 *
 * @example
 * ```typescript
 * import '@deckyfx/dioxus-react-bridge/global';
 *
 * // Now you can use window.dioxusBridge with full type safety
 * const response = await window.dioxusBridge.request({
 *   method: 'POST',
 *   path: '/api/greeting',
 * });
 * ```
 */

// This file serves as an entry point for the global types
// The actual type declarations are in global.d.ts
// This allows users to import the types as a module

export {};
