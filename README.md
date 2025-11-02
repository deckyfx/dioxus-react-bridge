# dioxus-react-bridge

React hooks and components for seamless IPC communication with Dioxus Rust backend.

[![npm version](https://img.shields.io/npm/v/dioxus-react-bridge.svg)](https://www.npmjs.com/package/dioxus-react-bridge)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](https://opensource.org/licenses/MIT)

## Features

- ✅ **HTTP-like IPC API** - Request/response pattern with methods, URLs, headers, bodies
- ✅ **Event Streaming** - Real-time events from Rust → React with pub/sub pattern
- ✅ **Streaming Tasks** - Progress tracking and chunked data transfer for long-running operations
- ✅ **Zero Runtime Dependencies** - Lightweight EventEmitter replaces RxJS (~50-80KB saved)
- ✅ **TypeScript First** - Full type safety with comprehensive type definitions
- ✅ **React Hooks** - Idiomatic React patterns with hooks for all IPC operations
- ✅ **Platform Agnostic** - Works on desktop (webview), web (WASM), and mobile

## Installation

```bash
# Using bun
bun add dioxus-react-bridge react react-dom

# Using npm
npm install dioxus-react-bridge react react-dom

# Using yarn
yarn add dioxus-react-bridge react react-dom
```

## Quick Start

### 1. Wrap Your App

```tsx
import { IPCReady, RustIPCProvider } from 'dioxus-react-bridge';

function App() {
  return (
    <IPCReady>
      <RustIPCProvider>
        <MyApp />
      </RustIPCProvider>
    </IPCReady>
  );
}
```

### 2. Make IPC Calls

```tsx
import { useRustIPC } from 'dioxus-react-bridge';

function Calculator() {
  const { fetch } = useRustIPC();
  const [result, setResult] = useState(null);

  const calculateFibonacci = async () => {
    const response = await fetch('ipc://calculator/fibonacci?number=10');
    setResult(response.body.result);
  };

  return (
    <div>
      <button onClick={calculateFibonacci}>Calculate</button>
      {result && <div>Result: {result}</div>}
    </div>
  );
}
```

### 3. Listen to Rust Events

```tsx
import { useRustEventListener } from 'dioxus-react-bridge';

function HeartbeatMonitor() {
  const heartbeat = useRustEventListener<{ count: number }>('rust:heartbeat');

  return <div>Heartbeat: {heartbeat?.count || 'Waiting...'}</div>;
}
```

## Complete Workflow Guide

### Step 1: Create Dioxus App

```bash
dx new my-app
cd my-app
```

### Step 2: Add Rust Crates

Add to `Cargo.toml`:

```toml
[dependencies]
dioxus = "0.7.0"
dioxus-ipc-bridge = { path = "../dioxus-ipc-bridge" }
dioxus-ipc-bridge-macros = { path = "../dioxus-ipc-bridge-macros" }
dioxus-react-integration = { path = "../dioxus-react-integration" }
serde = { version = "1.0", features = ["derive"] }
serde_json = "1.0"
```

### Step 3: Set Up Rust Side

```rust
use dioxus::prelude::*;
use dioxus_ipc_bridge::prelude::*;

fn main() {
    // Initialize IPC bridge
    let bridge = IpcBridge::builder()
        .timeout(std::time::Duration::from_secs(30))
        .build();

    bridge.initialize();

    // Launch Dioxus app
    dioxus::launch(app);
}

fn app() -> Element {
    rsx! {
        // Your Dioxus UI
        ReactContainer {
            bundle: asset!("/assets/react/bundle.js"),
            mount_id: "react-root"
        }
    }
}
```

### Step 4: Create React App

```bash
# Initialize bun project
mkdir react-app && cd react-app
bun init

# Install dependencies
bun add react react-dom dioxus-react-bridge

# Install dev dependencies
bun add -d @types/react @types/react-dom typescript
```

### Step 5: Write React App

Create `src/index.tsx`:

```tsx
import React from 'react';
import { createRoot } from 'react-dom/client';
import { IPCReady, RustIPCProvider, useRustIPC } from 'dioxus-react-bridge';

function App() {
  const { fetch } = useRustIPC();
  const [result, setResult] = useState(null);

  const handleClick = async () => {
    const response = await fetch('ipc://endpoint');
    setResult(response.body);
  };

  return (
    <div>
      <button onClick={handleClick}>Call Rust</button>
      {result && <div>{JSON.stringify(result)}</div>}
    </div>
  );
}

const root = document.getElementById('react-root');
if (root) {
  createRoot(root).render(
    <IPCReady>
      <RustIPCProvider>
        <App />
      </RustIPCProvider>
    </IPCReady>
  );
}
```

### Step 6: Build React Bundle

Create `build.ts`:

```typescript
import { readFileSync, writeFileSync } from 'fs';

// Bundle with Bun
const result = await Bun.build({
  entrypoints: ['./src/index.tsx'],
  outdir: './dist',
  minify: true,
  target: 'browser',
  loader: {
    '.png': 'dataurl',
    '.svg': 'dataurl',
    '.css': 'text',
  },
});

console.log('✓ React app bundled successfully');
```

Run build:

```bash
bun run build.ts
```

### Step 7: Copy Bundle to Dioxus

```bash
# Copy the bundle to Dioxus assets
cp react-app/dist/index.js ../my-app/assets/react/bundle.js
```

### Step 8: Run Your App

```bash
cd my-app
dx serve
```

## API Reference

### Components

#### `<IPCReady>`

Suspense-like component that waits for `window.dioxusBridge` to be initialized.

```tsx
<IPCReady
  fallback={<Spinner />}
  onReady={() => console.log('IPC ready!')}
  timeout={10000}
>
  <App />
</IPCReady>
```

**Props:**
- `fallback?: ReactNode` - Custom loading UI
- `onReady?: () => void` - Callback when IPC is ready
- `timeout?: number` - Timeout in ms (default: 10000)

#### `<RustIPCProvider>`

Context provider for IPC functionality.

```tsx
<RustIPCProvider>
  <App />
</RustIPCProvider>
```

### Hooks

#### `useRustIPC()`

Main hook for HTTP-like IPC requests.

```tsx
const { fetch, isReady } = useRustIPC();

// GET request
const response = await fetch('ipc://endpoint');

// POST request
const response = await fetch('ipc://endpoint', {
  method: 'POST',
  body: { key: 'value' }
});
```

**Returns:**
- `fetch<T>(url, options?)` - HTTP-like fetch function
- `isReady: boolean` - Whether IPC is ready

#### `useRustEventListener(channel)`

Listen to events from Rust.

```tsx
const heartbeat = useRustEventListener<{ count: number }>('rust:heartbeat');
```

**Parameters:**
- `channel: string` - Event channel name

**Returns:**
- `T | null` - Latest event data

#### `useRustEventEmitter(channel)`

Emit events to a channel.

```tsx
const emit = useRustEventEmitter<{ message: string }>('notification');

emit({ message: 'Hello!' });
```

**Parameters:**
- `channel: string` - Event channel name

**Returns:**
- `(data: T) => void` - Emit function

#### `useStreamingTask(options)`

Manage long-running streaming tasks with progress tracking.

```tsx
const { start, progress, result, isRunning, cancel } = useStreamingTask({
  onProgress: (p) => console.log(`Progress: ${p.percent}%`),
  onComplete: (result) => console.log('Done!', result),
});

// Start task
await start('ipc://process/video', {
  method: 'POST',
  body: { videoId: '123' }
});
```

**Options:**
- `onProgress?: (progress) => void`
- `onChunk?: (chunk) => void`
- `onComplete?: (result) => void`
- `onError?: (error) => void`
- `autoReassemble?: boolean`

**Returns:**
- `taskId: string | null`
- `isRunning: boolean`
- `progress: StreamingProgress | null`
- `chunks: StreamingChunk[]`
- `result: T | null`
- `error: Error | null`
- `start: (url, options) => Promise<void>`
- `cancel: () => void`
- `reset: () => void`

### Type Exports

```typescript
import type {
  IpcFetchOptions,
  IpcResponse,
  IpcErrorResponse,
  StreamingProgress,
  StreamingChunk,
  StreamingTaskOptions,
  StreamingTaskState,
  DioxusBridge,
} from 'dioxus-react-bridge';
```

## Architecture

```
┌─────────────────────────────────────┐
│   React App (Your Code)             │
│   - useRustIPC(), useRustEventListener │
└──────────────┬──────────────────────┘
               │
┌──────────────▼──────────────────────┐
│   dioxus-react-bridge (This Package)│
│   - HTTP-like fetch wrapper         │
│   - Event system (EventBridge)      │
│   - React hooks and components      │
└──────────────┬──────────────────────┘
               │
┌──────────────▼──────────────────────┐
│   window.dioxusBridge (Injected)    │
│   - Native Dioxus IPC channel       │
│   - Injected by Rust before React   │
└──────────────┬──────────────────────┘
               │
┌──────────────▼──────────────────────┐
│   Rust Backend (Dioxus + IPC Bridge)│
│   - Route handlers                  │
│   - Event emission                  │
│   - Business logic                  │
└─────────────────────────────────────┘
```

## Bundle Size

This package has **ZERO runtime dependencies** except for React peer dependencies.

- **RxJS removed**: Saved ~50-80KB (replaced with 2KB EventEmitter)
- **Minified**: ~8KB
- **Gzipped**: ~3KB

## Browser Support

- Chrome/Edge 90+
- Firefox 88+
- Safari 14+

## Contributing

Contributions welcome! Please open an issue or PR.

## License

MIT © 2025 dioxus-react-bridge contributors

## Related Projects

- [Dioxus](https://github.com/DioxusLabs/dioxus) - Rust UI framework
- [dioxus-ipc-bridge](https://github.com/your-username/dioxus-ipc-bridge) - Rust side of IPC bridge
- [dioxus-react-integration](https://github.com/your-username/dioxus-react-integration) - React container component

## Support

- GitHub Issues: [Report bugs](https://github.com/your-username/dioxus-react-bridge/issues)
- Discussions: [Ask questions](https://github.com/your-username/dioxus-react-bridge/discussions)
