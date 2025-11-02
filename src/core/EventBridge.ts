/**
 * EventBridge - Lightweight event emitter for IPC communication
 *
 * Replaces RxJS with a minimal implementation that provides Observable-compatible API.
 * This saves ~50-80KB from the bundle size while maintaining the same functionality.
 *
 * @example
 * ```typescript
 * const bridge = new EventBridge();
 *
 * // Subscribe to events
 * const subscription = bridge.on('my-channel').subscribe({
 *   next: (data) => console.log('Received:', data),
 *   error: (err) => console.error('Error:', err),
 *   complete: () => console.log('Complete')
 * });
 *
 * // Emit events
 * bridge.emit('my-channel', { message: 'Hello!' });
 *
 * // Unsubscribe
 * subscription.unsubscribe();
 * ```
 */

/**
 * Event handler function type
 */
type EventHandler = (data: any) => void;

/**
 * Error handler function type
 */
type ErrorHandler = (error: any) => void;

/**
 * Complete handler function type
 */
type CompleteHandler = () => void;

/**
 * Observer interface compatible with RxJS Observable.subscribe()
 */
interface Observer {
  /** Called when new data is emitted */
  next: EventHandler;
  /** Called when an error occurs (optional) */
  error?: ErrorHandler;
  /** Called when the stream completes (optional) */
  complete?: CompleteHandler;
}

/**
 * Subscription object returned by subscribe()
 * Compatible with RxJS Subscription interface
 */
interface Subscription {
  /** Unsubscribe from the event channel */
  unsubscribe: () => void;
}

/**
 * Observable-like interface for event channels
 * Provides RxJS-compatible subscribe() method
 */
export interface Observable {
  /** Subscribe to events on this channel */
  subscribe(observer: Observer): Subscription;
}

/**
 * EventBridge - Minimal pub/sub event system
 *
 * Provides a lightweight alternative to RxJS for IPC event handling.
 * Maintains API compatibility with RxJS Observable for easy migration.
 */
export class EventBridge {
  /**
   * Map of channel names to sets of event handlers
   * Each channel can have multiple subscribers
   */
  private listeners = new Map<string, Set<EventHandler>>();

  /**
   * Map of channel names to error handlers
   * Errors are broadcast to all error handlers on a channel
   */
  private errorHandlers = new Map<string, Set<ErrorHandler>>();

  /**
   * Subscribe to events on a specific channel
   *
   * Returns an Observable-compatible object with subscribe() method.
   *
   * @param channel - Event channel name
   * @returns Observable with subscribe method
   *
   * @example
   * ```typescript
   * bridge.on('user-login').subscribe({
   *   next: (user) => console.log('User logged in:', user),
   *   error: (err) => console.error('Login error:', err)
   * });
   * ```
   */
  on(channel: string): Observable {
    return {
      subscribe: (observer: Observer): Subscription => {
        const handler = observer.next;

        // Add data handler
        if (!this.listeners.has(channel)) {
          this.listeners.set(channel, new Set());
        }
        this.listeners.get(channel)!.add(handler);

        // Add error handler if provided
        if (observer.error) {
          if (!this.errorHandlers.has(channel)) {
            this.errorHandlers.set(channel, new Set());
          }
          this.errorHandlers.get(channel)!.add(observer.error);
        }

        // Return subscription object
        return {
          unsubscribe: () => {
            // Remove data handler
            this.listeners.get(channel)?.delete(handler);

            // Remove error handler
            if (observer.error) {
              this.errorHandlers.get(channel)?.delete(observer.error);
            }

            // Clean up empty sets
            if (this.listeners.get(channel)?.size === 0) {
              this.listeners.delete(channel);
            }
            if (this.errorHandlers.get(channel)?.size === 0) {
              this.errorHandlers.delete(channel);
            }
          },
        };
      },
    };
  }

  /**
   * Emit data to all subscribers on a channel
   *
   * @param channel - Event channel name
   * @param data - Data to send to subscribers
   *
   * @example
   * ```typescript
   * bridge.emit('notification', {
   *   type: 'info',
   *   message: 'Task completed!'
   * });
   * ```
   */
  emit(channel: string, data: any): void {
    const handlers = this.listeners.get(channel);
    if (handlers) {
      // Call each handler with the data
      handlers.forEach((handler) => {
        try {
          handler(data);
        } catch (error) {
          // If handler throws, emit to error handlers
          this.emitError(channel, error);
        }
      });
    }
  }

  /**
   * Emit an error to all error handlers on a channel
   *
   * @param channel - Event channel name
   * @param error - Error to send to error handlers
   *
   * @example
   * ```typescript
   * bridge.emitError('api-call', new Error('Network timeout'));
   * ```
   */
  emitError(channel: string, error: any): void {
    const errorHandlers = this.errorHandlers.get(channel);
    if (errorHandlers) {
      errorHandlers.forEach((handler) => {
        try {
          handler(error);
        } catch (err) {
          // Prevent infinite error loops
          console.error('[EventBridge] Error in error handler:', err);
        }
      });
    }
  }

  /**
   * Get all active channels
   *
   * @returns Array of channel names with active subscribers
   */
  getActiveChannels(): string[] {
    return Array.from(this.listeners.keys());
  }

  /**
   * Get subscriber count for a channel
   *
   * @param channel - Event channel name
   * @returns Number of active subscribers
   */
  getSubscriberCount(channel: string): number {
    return this.listeners.get(channel)?.size || 0;
  }

  /**
   * Clear all subscribers from a channel
   *
   * @param channel - Event channel name
   */
  clearChannel(channel: string): void {
    this.listeners.delete(channel);
    this.errorHandlers.delete(channel);
  }

  /**
   * Clear all subscribers from all channels
   */
  clearAll(): void {
    this.listeners.clear();
    this.errorHandlers.clear();
  }
}
