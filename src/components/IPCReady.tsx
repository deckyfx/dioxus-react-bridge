/**
 * IPCReady - Suspense-like component for IPC initialization
 *
 * Shows a loading state until the Dioxus bridge is ready.
 * Similar to React Suspense but for IPC communication readiness.
 */

import { useState, useEffect } from 'react';
import type { ReactNode } from 'react';

interface IPCReadyProps {
  /** Content to show when IPC is ready */
  children: ReactNode;

  /** Optional fallback UI while waiting for IPC (default: loading message) */
  fallback?: ReactNode;

  /** Optional callback when IPC becomes ready */
  onReady?: () => void;

  /** Timeout in milliseconds before showing error (default: 10000ms) */
  timeout?: number;
}

/**
 * IPCReady - Suspense-like component that waits for window.dioxusBridge
 *
 * Checks for window.dioxusBridge initialization before rendering children.
 * Provides loading and error states with customizable UI.
 *
 * @example
 * ```tsx
 * <IPCReady fallback={<Spinner />}>
 *   <App />
 * </IPCReady>
 * ```
 */
export function IPCReady({
  children,
  fallback,
  onReady,
  timeout = 10000,
}: IPCReadyProps) {
  const [isReady, setIsReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    let checkInterval: ReturnType<typeof setInterval> | undefined;

    /**
     * Check if window.dioxusBridge is initialized
     */
    const checkIPCReady = (): boolean => {
      const dioxusBridge = (window as any).dioxusBridge;

      if (dioxusBridge) {
        console.log('[IPCReady] IPC system ready (dioxusBridge available)');
      }

      return !!dioxusBridge;
    };

    /**
     * Poll for IPC readiness
     */
    const pollForReady = () => {
      if (checkIPCReady()) {
        setIsReady(true);
        if (onReady) onReady();
        if (checkInterval) clearInterval(checkInterval);
        if (timeoutId) clearTimeout(timeoutId);
      }
    };

    // Initial check
    if (checkIPCReady()) {
      setIsReady(true);
      if (onReady) onReady();
      return;
    }

    // Poll every 100ms
    checkInterval = setInterval(pollForReady, 100);

    // Timeout after specified duration
    timeoutId = setTimeout(() => {
      if (!isReady) {
        const dioxusBridge = (window as any).dioxusBridge;
        const errorMsg = `IPC initialization timeout. dioxusBridge: ${
          dioxusBridge ? '✅' : '❌'
        }`;

        console.error('[IPCReady]', errorMsg);
        setError(errorMsg);
        if (checkInterval) clearInterval(checkInterval);
      }
    }, timeout);

    return () => {
      if (checkInterval) clearInterval(checkInterval);
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [onReady, timeout, isReady]);

  // Error state
  if (error) {
    return (
      <div
        style={{
          padding: '20px',
          margin: '20px',
          backgroundColor: '#ff6b6b',
          color: 'white',
          borderRadius: '8px',
          border: '2px solid #ff5252',
        }}
      >
        <h2>⚠️ IPC Initialization Failed</h2>
        <pre style={{ whiteSpace: 'pre-wrap', fontSize: '14px' }}>{error}</pre>
        <button
          onClick={() => window.location.reload()}
          style={{
            marginTop: '10px',
            padding: '10px 20px',
            backgroundColor: 'white',
            color: '#ff6b6b',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer',
            fontWeight: 'bold',
          }}
        >
          Reload Page
        </button>
      </div>
    );
  }

  // Loading state
  if (!isReady) {
    return (
      <>
        {fallback || (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              minHeight: '200px',
              padding: '20px',
              color: '#61dafb',
            }}
          >
            <div
              style={{
                width: '50px',
                height: '50px',
                border: '4px solid rgba(97, 218, 251, 0.2)',
                borderTop: '4px solid #61dafb',
                borderRadius: '50%',
                animation: 'spin 1s linear infinite',
              }}
            />
            <p style={{ marginTop: '20px', fontSize: '16px' }}>
              Initializing IPC systems...
            </p>
            <style>
              {`
                @keyframes spin {
                  0% { transform: rotate(0deg); }
                  100% { transform: rotate(360deg); }
                }
              `}
            </style>
          </div>
        )}
      </>
    );
  }

  // Ready - render children
  return <>{children}</>;
}

/**
 * Hook to check IPC readiness status
 *
 * Returns the current state of window.dioxusBridge initialization.
 *
 * @returns Object with isReady boolean and error string (if any)
 *
 * @example
 * ```tsx
 * function MyComponent() {
 *   const { isReady, error } = useIPCReady();
 *
 *   if (!isReady) return <Spinner />;
 *   if (error) return <Error message={error} />;
 *   return <App />;
 * }
 * ```
 */
export function useIPCReady() {
  const [isReady, setIsReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const checkIPCReady = () => {
      const dioxusBridge = (window as any).dioxusBridge;
      return !!dioxusBridge;
    };

    if (checkIPCReady()) {
      setIsReady(true);
      return;
    }

    const interval = setInterval(() => {
      if (checkIPCReady()) {
        setIsReady(true);
        clearInterval(interval);
      }
    }, 100);

    const timeout = setTimeout(() => {
      if (!checkIPCReady()) {
        setError('IPC initialization timeout');
        clearInterval(interval);
      }
    }, 10000);

    return () => {
      clearInterval(interval);
      clearTimeout(timeout);
    };
  }, []);

  return { isReady, error };
}
