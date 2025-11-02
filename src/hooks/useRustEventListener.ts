/**
 * React hooks for Rust IPC event listening
 *
 * These hooks work with the IPCBridge event system for listening to
 * Rust → React events via window.dioxusBridge.rustEmit().
 *
 * For HTTP-like IPC requests, use useRustIPC() from RustIPCContext instead.
 */

import { useEffect, useState, useCallback } from 'react';

/**
 * Hook for listening to Rust events on a specific channel
 *
 * Subscribes to events emitted by Rust via window.dioxusBridge.rustEmit().
 * Automatically unsubscribes when component unmounts or channel changes.
 *
 * @param channel - Event channel name (e.g., "rust:heartbeat", "notification")
 * @returns Current event data or null
 *
 * @example
 * ```tsx
 * function HeartbeatDisplay() {
 *   const heartbeat = useRustEventListener<{count: number}>('rust:heartbeat');
 *
 *   return <div>Heartbeat: {heartbeat?.count || 'Waiting...'}</div>;
 * }
 * ```
 */
export function useRustEventListener<T = any>(channel: string): T | null {
  const [data, setData] = useState<T | null>(null);

  useEffect(() => {
    if (!window.dioxusBridge?.IPCBridge) {
      console.warn('[useRustEventListener] IPCBridge not available');
      return;
    }

    const subscription = window.dioxusBridge.IPCBridge.on(channel).subscribe({
      next: setData,
      error: (err) =>
        console.error(`[useRustEventListener] Error on ${channel}:`, err),
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [channel]);

  return data;
}

/**
 * Hook for emitting events to a channel
 *
 * Returns a memoized function that emits events through IPCBridge.
 * This is typically used for React → React event communication,
 * not for React → Rust (use fetch from useRustIPC instead).
 *
 * @param channel - Event channel name
 * @returns Emit function
 *
 * @example
 * ```tsx
 * function NotificationSender() {
 *   const emit = useRustEventEmitter<{message: string}>('notification');
 *
 *   return (
 *     <button onClick={() => emit({ message: 'Hello from React!' })}>
 *       Send Notification
 *     </button>
 *   );
 * }
 * ```
 */
export function useRustEventEmitter<T = any>(channel: string): (data: T) => void {
  return useCallback(
    (data: T) => {
      if (window.dioxusBridge?.IPCBridge) {
        window.dioxusBridge.IPCBridge.emit(channel, data);
      } else {
        console.warn('[useRustEventEmitter] IPCBridge not available');
      }
    },
    [channel]
  );
}

/**
 * Hook for bidirectional event communication
 *
 * Provides both send and receive functionality on separate channels.
 * Useful for request/response patterns using events instead of fetch.
 *
 * @param sendChannel - Channel for sending events
 * @param receiveChannel - Channel for receiving events
 * @returns Object with send function, received data, loading and error states
 *
 * @example
 * ```tsx
 * function Calculator() {
 *   const { send, data, loading, error } = useRustEventBridge<
 *     {operation: string; number: number},
 *     {result: number}
 *   >('request:calculate', 'response:calculate');
 *
 *   return (
 *     <div>
 *       <button
 *         onClick={() => send({ operation: 'fibonacci', number: 10 })}
 *         disabled={loading}
 *       >
 *         Calculate
 *       </button>
 *       {loading && <div>Loading...</div>}
 *       {error && <div>Error: {error.message}</div>}
 *       {data && <div>Result: {data.result}</div>}
 *     </div>
 *   );
 * }
 * ```
 */
export function useRustEventBridge<TSend = any, TReceive = any>(
  sendChannel: string,
  receiveChannel: string
) {
  const [data, setData] = useState<TReceive | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  // Subscribe to receive channel
  useEffect(() => {
    if (!window.dioxusBridge?.IPCBridge) {
      console.warn('[useRustEventBridge] IPCBridge not available');
      return;
    }

    const subscription = window.dioxusBridge.IPCBridge.on(receiveChannel).subscribe({
      next: (receivedData) => {
        console.log(
          `[useRustEventBridge] Received on ${receiveChannel}:`,
          receivedData
        );
        setData(receivedData);
        setLoading(false);
        setError(null);
      },
      error: (err) => {
        console.error(`[useRustEventBridge] Error on ${receiveChannel}:`, err);
        setError(err);
        setLoading(false);
      },
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [receiveChannel]);

  // Send function
  const send = useCallback(
    (sendData: TSend) => {
      if (window.dioxusBridge?.IPCBridge) {
        setLoading(true);
        setError(null);
        window.dioxusBridge.IPCBridge.emit(sendChannel, sendData);
      } else {
        console.warn('[useRustEventBridge] IPCBridge not available');
        setError(new Error('IPCBridge not available'));
      }
    },
    [sendChannel]
  );

  return { send, data, error, loading };
}
