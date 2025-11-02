/**
 * dioxus-react-bridge
 *
 * React hooks and components for Dioxus IPC communication.
 * Provides HTTP-like fetch API and event system for React ↔ Rust communication.
 *
 * @example
 * ```tsx
 * import { IPCReady, RustIPCProvider, useRustIPC } from 'dioxus-react-bridge';
 *
 * function App() {
 *   return (
 *     <IPCReady>
 *       <RustIPCProvider>
 *         <MyApp />
 *       </RustIPCProvider>
 *     </IPCReady>
 *   );
 * }
 *
 * function MyApp() {
 *   const { fetch } = useRustIPC();
 *
 *   const handleClick = async () => {
 *     const response = await fetch('ipc://endpoint');
 *     console.log(response.body);
 *   };
 *
 *   return <button onClick={handleClick}>Call Rust</button>;
 * }
 * ```
 */

// ============================================================================
// Components
// ============================================================================

export { IPCReady, useIPCReady } from './components/IPCReady';

// ============================================================================
// Context & Main Hooks
// ============================================================================

export { RustIPCProvider, useRustIPC } from './context/RustIPCContext';

// ============================================================================
// Event Hooks
// ============================================================================

export {
  useRustEventListener,
  useRustEventEmitter,
  useRustEventBridge,
} from './hooks/useRustEventListener';

export { useStreamingTask } from './hooks/useStreamingTask';

// ============================================================================
// Type Exports
// ============================================================================

export type { IpcFetchOptions, IpcResponse, IpcErrorResponse } from './types/ipc-types';
export { isIpcError } from './types/ipc-types';

export type { DioxusBridge, IPCBridgeInstance } from './types/dioxus-bridge.d';

export type {
  StreamingTaskState,
  StreamingProgress,
  StreamingChunk,
  StreamingTaskOptions,
} from './hooks/useStreamingTask';

// ============================================================================
// Side Effects
// ============================================================================

/**
 * Initialize IPCBridge event system
 *
 * This is imported as a side-effect to attach window.dioxusBridge.IPCBridge
 * when the package is loaded. The IPCBridge singleton is created and attached
 * to window.dioxusBridge.IPCBridge for event pub/sub functionality.
 */
import './core/IPCBridge';
