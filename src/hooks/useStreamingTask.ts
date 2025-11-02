/**
 * React hook for long-running streaming tasks with progress tracking
 *
 * Combines HTTP-like fetch for initiation with event streaming for progress
 * updates and chunked data transfer.
 *
 * @example
 * ```tsx
 * function VideoProcessor() {
 *   const { start, progress, chunks, result, error, isRunning } = useStreamingTask<VideoResult>({
 *     onProgress: (data) => console.log('Progress:', data.percent),
 *     onChunk: (chunk) => console.log('Received chunk:', chunk.index),
 *     onComplete: (result) => console.log('Done:', result),
 *   });
 *
 *   const handleProcess = () => {
 *     start('ipc://process/video', {
 *       method: 'POST',
 *       body: { videoId: '123', quality: 'hd' }
 *     });
 *   };
 *
 *   return (
 *     <div>
 *       <button onClick={handleProcess} disabled={isRunning}>
 *         Process Video
 *       </button>
 *       {isRunning && <Progress value={progress?.percent} />}
 *       {result && <VideoPlayer data={result} />}
 *     </div>
 *   );
 * }
 * ```
 */

import { useState, useCallback, useEffect, useRef } from 'react';
import { useRustIPC } from '../context/RustIPCContext';

/**
 * Progress update structure
 */
export interface StreamingProgress {
  /** Progress percentage (0-100) */
  percent: number;

  /** Optional progress message */
  message?: string;

  /** Current item/step number */
  current?: number;

  /** Total items/steps */
  total?: number;

  /** Estimated time remaining in seconds */
  eta?: number;
}

/**
 * Data chunk structure for large transfers
 */
export interface StreamingChunk {
  /** Chunk index (0-based) */
  index: number;

  /** Chunk data (base64 encoded or plain text) */
  data: string;

  /** Total number of chunks (optional) */
  totalChunks?: number;
}

/**
 * Options for streaming task
 */
export interface StreamingTaskOptions<TResult = any> {
  /** Called on progress updates */
  onProgress?: (progress: StreamingProgress) => void;

  /** Called on chunk received */
  onChunk?: (chunk: StreamingChunk) => void;

  /** Called on task completion */
  onComplete?: (result: TResult) => void;

  /** Called on task error */
  onError?: (error: Error) => void;

  /** Auto-reassemble chunks into final result (default: true) */
  autoReassemble?: boolean;
}

/**
 * Streaming task state and controls
 */
export interface StreamingTaskState<TResult = any> {
  /** Current task ID (if running) */
  taskId: string | null;

  /** Whether task is currently running */
  isRunning: boolean;

  /** Latest progress update */
  progress: StreamingProgress | null;

  /** Received data chunks (in order) */
  chunks: StreamingChunk[];

  /** Final result (when complete) */
  result: TResult | null;

  /** Error (if any) */
  error: Error | null;

  /** Start a streaming task */
  start: (url: string, options?: any) => Promise<void>;

  /** Cancel the current task */
  cancel: () => void;

  /** Reset state */
  reset: () => void;
}

/**
 * Hook for managing long-running streaming tasks
 *
 * Handles task initiation, progress tracking, chunked data transfer,
 * and completion/error handling through IPC events.
 *
 * @param options - Streaming task options
 * @returns Task state and control functions
 */
export function useStreamingTask<TResult = any>(
  options: StreamingTaskOptions<TResult> = {}
): StreamingTaskState<TResult> {
  const { fetch } = useRustIPC();
  const [taskId, setTaskId] = useState<string | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [progress, setProgress] = useState<StreamingProgress | null>(null);
  const [chunks, setChunks] = useState<StreamingChunk[]>([]);
  const [result, setResult] = useState<TResult | null>(null);
  const [error, setError] = useState<Error | null>(null);

  const subscriptionsRef = useRef<Array<{ unsubscribe: () => void }>>([]);
  const chunksMapRef = useRef<Map<number, StreamingChunk>>(new Map());

  const { onProgress, onChunk, onComplete, onError, autoReassemble = true } =
    options;

  // Cleanup subscriptions
  const cleanup = useCallback(() => {
    subscriptionsRef.current.forEach((sub) => sub.unsubscribe());
    subscriptionsRef.current = [];
    chunksMapRef.current.clear();
  }, []);

  // Subscribe to task events
  const subscribe = useCallback(
    (currentTaskId: string) => {
      if (!window.dioxusBridge?.IPCBridge) {
        console.warn('[useStreamingTask] IPCBridge not available');
        return;
      }

      cleanup();

      // Subscribe to progress events
      const progressSub = window.dioxusBridge.IPCBridge.on(
        `task:${currentTaskId}:progress`
      ).subscribe({
        next: (data: StreamingProgress) => {
          console.log('[useStreamingTask] Progress:', data);
          setProgress(data);
          if (onProgress) onProgress(data);
        },
        error: (err: any) =>
          console.error('[useStreamingTask] Progress error:', err),
      });

      // Subscribe to chunk events
      const chunkSub = window.dioxusBridge.IPCBridge.on(
        `task:${currentTaskId}:chunk`
      ).subscribe({
        next: (chunk: StreamingChunk) => {
          console.log('[useStreamingTask] Chunk received:', chunk.index);

          // Store chunk in order
          chunksMapRef.current.set(chunk.index, chunk);
          setChunks(
            Array.from(chunksMapRef.current.values()).sort(
              (a, b) => a.index - b.index
            )
          );

          if (onChunk) onChunk(chunk);
        },
        error: (err: any) =>
          console.error('[useStreamingTask] Chunk error:', err),
      });

      // Subscribe to completion event
      const completeSub = window.dioxusBridge.IPCBridge.on(
        `task:${currentTaskId}:complete`
      ).subscribe({
        next: (data: any) => {
          console.log('[useStreamingTask] Task complete:', data);

          let finalResult: TResult;

          // If auto-reassemble is enabled and we have chunks, reassemble them
          if (autoReassemble && chunksMapRef.current.size > 0) {
            const orderedChunks = Array.from(chunksMapRef.current.values()).sort(
              (a, b) => a.index - b.index
            );

            // Reassemble chunks (assumes base64 or text chunks)
            const reassembled = orderedChunks.map((c) => c.data).join('');
            finalResult = (data.result || reassembled) as TResult;
          } else {
            finalResult = data.result as TResult;
          }

          setResult(finalResult);
          setIsRunning(false);
          setProgress({ percent: 100, message: 'Complete' });

          if (onComplete) onComplete(finalResult);
          cleanup();
        },
        error: (err: any) =>
          console.error('[useStreamingTask] Complete error:', err),
      });

      // Subscribe to error event
      const errorSub = window.dioxusBridge.IPCBridge.on(
        `task:${currentTaskId}:error`
      ).subscribe({
        next: (data: any) => {
          console.error('[useStreamingTask] Task error:', data);
          const taskError = new Error(data.message || 'Task failed');
          setError(taskError);
          setIsRunning(false);

          if (onError) onError(taskError);
          cleanup();
        },
        error: (err: any) =>
          console.error('[useStreamingTask] Error event error:', err),
      });

      subscriptionsRef.current = [progressSub, chunkSub, completeSub, errorSub];
    },
    [cleanup, onProgress, onChunk, onComplete, onError, autoReassemble]
  );

  // Start a streaming task
  const start = useCallback(
    async (url: string, fetchOptions?: any) => {
      try {
        setIsRunning(true);
        setError(null);
        setProgress(null);
        setChunks([]);
        setResult(null);
        chunksMapRef.current.clear();

        // Initiate the task via fetch
        const response = await fetch<{ task_id: string; message?: string }>(
          url,
          fetchOptions
        );

        if (response.status !== 200 && response.status !== 202) {
          throw new Error(response.body.message || 'Failed to start task');
        }

        const newTaskId = response.body.task_id;
        setTaskId(newTaskId);

        // Subscribe to task events
        subscribe(newTaskId);
      } catch (err) {
        const taskError = err instanceof Error ? err : new Error(String(err));
        setError(taskError);
        setIsRunning(false);
        if (onError) onError(taskError);
      }
    },
    [fetch, subscribe, onError]
  );

  // Cancel the current task
  const cancel = useCallback(() => {
    if (taskId) {
      // Send cancel request to Rust
      fetch(`ipc://task/${taskId}/cancel`, { method: 'POST' }).catch(
        console.error
      );
    }

    setIsRunning(false);
    cleanup();
  }, [taskId, fetch, cleanup]);

  // Reset state
  const reset = useCallback(() => {
    setTaskId(null);
    setIsRunning(false);
    setProgress(null);
    setChunks([]);
    setResult(null);
    setError(null);
    cleanup();
  }, [cleanup]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      cleanup();
    };
  }, [cleanup]);

  return {
    taskId,
    isRunning,
    progress,
    chunks,
    result,
    error,
    start,
    cancel,
    reset,
  };
}
