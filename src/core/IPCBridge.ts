/**
 * IPCBridge - Event system for Rust → React communication
 *
 * This is an OPTIONAL event system that provides pub/sub functionality
 * for Rust-initiated events. It complements the main HTTP-like fetch API.
 *
 * Use cases:
 * - Listen for Rust-initiated events (via window.dioxusBridge.rustEmit)
 * - Reactive event streams for real-time updates
 * - Pub/sub patterns for notifications and streaming data
 *
 * The bridge automatically attaches itself to window.dioxusBridge.IPCBridge
 * when the module is imported.
 */

import { EventBridge } from './EventBridge';

/**
 * IPCBridge class - Singleton event system for IPC
 *
 * Uses EventBridge internally for lightweight event handling
 * without RxJS dependency.
 */
class IPCBridge {
  private static instance: IPCBridge;

  /** Internal event bridge for pub/sub functionality */
  private eventBridge = new EventBridge();

  /**
   * Private constructor for singleton pattern
   */
  private constructor() {
    console.log('[IPCBridge] Initialized (Event system ready)');
  }

  /**
   * Get the singleton instance
   * @returns IPCBridge instance
   */
  static getInstance(): IPCBridge {
    if (!IPCBridge.instance) {
      IPCBridge.instance = new IPCBridge();
    }
    return IPCBridge.instance;
  }

  /**
   * Emit an event to a specific channel
   *
   * Called by window.dioxusBridge.rustEmit() when Rust sends events.
   * React components can also use this to emit events locally.
   *
   * @param channel - Event channel name
   * @param data - Event data
   *
   * @example
   * ```typescript
   * // Called by Rust via window.dioxusBridge.rustEmit
   * window.dioxusBridge.IPCBridge.emit('notification', {
   *   type: 'info',
   *   message: 'Task completed!'
   * });
   * ```
   */
  emit(channel: string, data: any): void {
    console.log(`[IPCBridge] Emit → ${channel} – ${JSON.stringify(data)}`);
    this.eventBridge.emit(channel, data);
  }

  /**
   * Listen to events on a specific channel
   *
   * Returns an Observable-compatible object with subscribe() method.
   *
   * @param channel - Channel name to listen to
   * @returns Observable stream of events
   *
   * @example
   * ```typescript
   * // Listen for Rust heartbeat events
   * window.dioxusBridge.IPCBridge.on('rust:heartbeat').subscribe({
   *   next: (data) => console.log('Heartbeat:', data),
   *   error: (err) => console.error('Error:', err)
   * });
   * ```
   */
  on(channel: string) {
    return this.eventBridge.on(channel);
  }

  /**
   * Get the raw event bridge instance
   * (for advanced use cases)
   *
   * @returns EventBridge instance
   */
  getEventBridge(): EventBridge {
    return this.eventBridge;
  }

  /**
   * Get all active event channels
   *
   * @returns Array of channel names with active subscribers
   */
  getActiveChannels(): string[] {
    return this.eventBridge.getActiveChannels();
  }

  /**
   * Get subscriber count for a channel
   *
   * @param channel - Event channel name
   * @returns Number of active subscribers
   */
  getSubscriberCount(channel: string): number {
    return this.eventBridge.getSubscriberCount(channel);
  }
}

// Export singleton instance
export const ipcBridge = IPCBridge.getInstance();

/**
 * Attach IPCBridge to window.dioxusBridge namespace
 *
 * This runs as a side-effect when the module is imported.
 * It waits for window.dioxusBridge to be initialized by Rust
 * before attaching the event system.
 */
if (typeof window !== 'undefined') {
  const attachIPCBridge = () => {
    if (window.dioxusBridge) {
      // Attach to global namespace
      window.dioxusBridge.IPCBridge = ipcBridge;
      console.log('[IPCBridge] Attached to window.dioxusBridge.IPCBridge');
    } else {
      // Retry until dioxusBridge is ready
      // Rust injects window.dioxusBridge before React bundle loads,
      // but we poll just in case of timing issues
      setTimeout(attachIPCBridge, 10);
    }
  };

  attachIPCBridge();
}

// Export for use in React components
export { IPCBridge };
export default ipcBridge;
