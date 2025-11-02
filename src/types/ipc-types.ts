/**
 * Type definitions for HTTP-like IPC communication
 *
 * These types define the structure of requests and responses
 * for the Dioxus IPC bridge system.
 */

/**
 * HTTP-like IPC request options
 *
 * @example
 * ```typescript
 * const options: IpcFetchOptions = {
 *   method: 'POST',
 *   headers: { 'Content-Type': 'application/json' },
 *   body: { name: 'Alice', email: 'alice@example.com' }
 * };
 * ```
 */
export interface IpcFetchOptions {
  /** HTTP method: GET, POST, PUT, DELETE */
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';

  /** Request headers */
  headers?: Record<string, string>;

  /** Request body (will be JSON-serialized) */
  body?: any;
}

/**
 * HTTP-like IPC response
 *
 * @template T - Type of the response body
 *
 * @example
 * ```typescript
 * interface User {
 *   id: number;
 *   name: string;
 * }
 *
 * const response: IpcResponse<User> = await fetch('ipc://users/123');
 * if (response.status === 200) {
 *   console.log(response.body.name);
 * }
 * ```
 */
export interface IpcResponse<T = any> {
  /** HTTP status code (200, 404, 500, etc.) */
  status: number;

  /** Response headers */
  headers: Record<string, string>;

  /** Response body */
  body: T;
}

/**
 * Standard error response body
 *
 * @example
 * ```typescript
 * const response = await fetch('ipc://invalid');
 * if (isIpcError(response)) {
 *   console.error(response.body.error, response.body.message);
 * }
 * ```
 */
export interface IpcErrorResponse {
  /** Error type/category */
  error: string;

  /** Human-readable error message */
  message: string;

  /** Additional error details (optional) */
  details?: any;
}

/**
 * Type guard to check if a response is an error
 *
 * @param response - IPC response to check
 * @returns true if response is an error (status >= 400)
 *
 * @example
 * ```typescript
 * const response = await fetch('ipc://endpoint');
 * if (isIpcError(response)) {
 *   console.error('Error:', response.body.message);
 * } else {
 *   console.log('Success:', response.body);
 * }
 * ```
 */
export function isIpcError(
  response: IpcResponse
): response is IpcResponse<IpcErrorResponse> {
  return response.status >= 400 && 'error' in response.body;
}
