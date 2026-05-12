// Browser-safe no-op shim for @tanstack/start-storage-context.
// The real module uses AsyncLocalStorage from node:async_hooks which is
// Node-only. On the client, these functions are never actually invoked
// (TanStack Start's isomorphic fn stubs route server calls server-side only).
export function getStartContext() {
  return undefined;
}

export async function runWithStartContext(_context, fn) {
  return fn();
}
