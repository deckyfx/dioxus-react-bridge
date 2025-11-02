/**
 * Dioxus Bridge Type Definitions
 *
 * Global type definitions for the Dioxus IPC bridge system.
 * These types extend the Window interface to provide type-safe access
 * to the dioxus communication channel.
 *
 * The bridge is injected by the Rust side before the React bundle loads.
 */

import type { IpcFetchOptions, IpcResponse } from './ipc-types';

/**
 * IPCBridge interface for the optional event system
 * Attached to window.dioxusBridge.IPCBridge by the React package
 */
export interface IPCBridgeInstance {
  /**
   * Emit an event to a specific channel
   * @param channel - Event channel name
   * @param data - Event data
   */
  emit(channel: string, data: any): void;

  /**
   * Subscribe to events on a specific channel
   * @param channel - Event channel name
   * @returns Observable-compatible object with subscribe method
   */
  on(channel: string): {
    subscribe(observer: { next: (data: any) => void; error?: (err: any) => void }): {
      unsubscribe(): void;
    };
  };

  /**
   * Get the raw event stream (for advanced use cases)
   */
  getEventStream?: () => any;
}

/**
 * Main Dioxus Bridge interface
 * Provides HTTP-like fetch API and event emission capabilities
 */
export interface DioxusBridge {
  /**
   * HTTP-like fetch for IPC communication
   *
   * @param url - IPC URL (e.g., "ipc://endpoint/path")
   * @param options - Request options (method, headers, body)
   * @returns Promise resolving to IPC response
   *
   * @example
   * ```typescript
   * const response = await window.dioxusBridge.fetch('ipc://calculator/fibonacci?number=10');
   * console.log(response.body.result);
   * ```
   */
  fetch<T = any>(url: string, options?: IpcFetchOptions): Promise<IpcResponse<T>>;

  /**
   * Emit an event from Rust to React
   *
   * This is called by Rust via eval to send events to the React side.
   * The React package intercepts this and forwards to IPCBridge.
   *
   * @param channel - Event channel name
   * @param data - Event data
   *
   * @internal Called by Rust, not typically used directly in React code
   */
  rustEmit(channel: string, data: any): void;

  /**
   * Internal callback storage for request/response correlation
   * Maps request IDs to Promise resolve/reject functions
   *
   * @internal Managed by the bridge, not for direct use
   */
  callbacks: Map<
    number,
    {
      resolve: (response: IpcResponse) => void;
      reject: (error: Error) => void;
    }
  >;

  /**
   * Direct IPC interface for low-level communication
   */
  ipc: {
    /**
     * Send raw data through the IPC channel
     * @param data - Data to send
     */
    send(data: any): void;

    /**
     * Check if IPCBridge event system is available
     * @returns true if IPCBridge is attached
     */
    hasIPCBridge(): boolean;
  };

  /**
   * Low-level send wrapper
   * @param data - Data to send through IPC
   */
  send(data: any): void;

  /**
   * Optional IPCBridge event system
   * Attached by the React package for pub/sub event handling
   */
  IPCBridge?: IPCBridgeInstance;
}

/**
 * Extend the global Window interface
 */
declare global {
  interface Window {
    /**
     * The main Dioxus IPC bridge
     * Injected by Rust before React bundle loads
     *
     * @example
     * ```typescript
     * // HTTP-like fetch
     * const response = await window.dioxusBridge.fetch('ipc://endpoint');
     *
     * // Event subscription (requires React package)
     * window.dioxusBridge.IPCBridge?.on('rust:event').subscribe({
     *   next: (data) => console.log(data)
     * });
     * ```
     */
    dioxusBridge: DioxusBridge;
  }
}

export {};
