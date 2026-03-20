/**
 * React Context Provider for Rust IPC
 *
 * Provides access to the unified window.dioxusBridge HTTP-like IPC system
 * and manages event forwarding to the IPCBridge event system.
 */

import React, { createContext, useContext, useEffect, useState } from 'react';
import type { IpcResponse, IpcFetchOptions } from '../types/ipc-types';

/**
 * Context value interface
 */
interface RustIPCContextValue {
  /** Whether window.dioxusBridge is ready */
  isReady: boolean;

  /**
   * HTTP-like fetch for IPC communication
   * @param url - IPC URL (e.g., "ipc://endpoint/path")
   * @param options - Request options (method, headers, body)
   * @returns Promise resolving to IPC response
   */
  fetch: <T = any>(url: string, options?: IpcFetchOptions) => Promise<IpcResponse<T>>;
}

const RustIPCContext = createContext<RustIPCContextValue | null>(null);

/**
 * RustIPCProvider - Wraps the app and provides unified IPC functionality
 *
 * Uses the HTTP-like window.dioxusBridge.fetch() API and intercepts
 * window.dioxusBridge.rustEmit() to forward events to IPCBridge.
 *
 * @example
 * ```tsx
 * <RustIPCProvider>
 *   <App />
 * </RustIPCProvider>
 * ```
 */
export function RustIPCProvider({ children }: { children: React.ReactNode }) {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    // Wait for window.dioxusBridge to be ready
    const checkReady = setInterval(() => {
      if (window.dioxusBridge) {
        console.log('[RustIPCContext] dioxusBridge is ready');
        setIsReady(true);
        clearInterval(checkReady);
      }
    }, 100);

    // Set up rustEmit interceptor that forwards to IPCBridge
    // This allows React components to listen to Rust events via IPCBridge
    const originalRustEmit = window.dioxusBridge?.rustEmit;
    if (window.dioxusBridge) {
      const customRustEmit = (channel: string, data: any) => {
        console.log(`[RustIPCContext] Received: ${channel} – ${JSON.stringify(data)}`);

        // Forward all emissions to IPCBridge for event subscribers
        if (window.dioxusBridge.IPCBridge) {
          window.dioxusBridge.IPCBridge.emit(channel, data);
        }

        // Call original rustEmit if it exists and is different
        if (originalRustEmit && originalRustEmit !== customRustEmit) {
          originalRustEmit(channel, data);
        }
      };

      // Replace rustEmit with our interceptor
      window.dioxusBridge.rustEmit = customRustEmit;
    }

    return () => clearInterval(checkReady);
  }, []);

  /**
   * HTTP-like fetch for IPC communication
   *
   * @param url - IPC URL (e.g., "ipc://calculator/fibonacci?number=10")
   * @param options - Request options (method, headers, body)
   * @returns Promise<IpcResponse<T>> - HTTP-like response with status, headers, body
   *
   * @example
   * ```typescript
   * // GET request
   * const response = await fetch('ipc://calculator/fibonacci?number=10');
   * console.log(response.body.result);
   *
   * // POST request
   * const response = await fetch('ipc://form/submit', {
   *   method: 'POST',
   *   body: { name: 'Alice', email: 'alice@example.com' }
   * });
   * ```
   */
  const fetch = async <T = any>(
    url: string,
    options?: IpcFetchOptions
  ): Promise<IpcResponse<T>> => {
    if (!isReady) {
      throw new Error('RustIPC not ready - window.dioxusBridge not available');
    }

    return window.dioxusBridge.fetch<T>(url, options);
  };

  return (
    <RustIPCContext.Provider value={{ isReady, fetch }}>
      {children}
    </RustIPCContext.Provider>
  );
}

/**
 * Hook to access RustIPC context
 *
 * Provides access to the fetch function for HTTP-like IPC requests.
 *
 * @returns Context value with isReady flag and fetch function
 * @throws Error if used outside RustIPCProvider
 *
 * @example
 * ```tsx
 * function MyComponent() {
 *   const { fetch, isReady } = useRustIPC();
 *
 *   const handleClick = async () => {
 *     const response = await fetch('ipc://calculator/fibonacci?number=10');
 *     console.log(response.body.result);
 *   };
 *
 *   if (!isReady) return <div>Loading...</div>;
 *
 *   return <button onClick={handleClick}>Calculate</button>;
 * }
 * ```
 */
export function useRustIPC() {
  const context = useContext(RustIPCContext);
  if (!context) {
    throw new Error('useRustIPC must be used within RustIPCProvider');
  }
  return context;
}
