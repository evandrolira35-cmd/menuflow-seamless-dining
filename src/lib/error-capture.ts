let lastError: unknown = null;

if (typeof process !== "undefined" && typeof process.on === "function") {
  try {
    process.on("uncaughtException", (err) => { lastError = err; });
    process.on("unhandledRejection", (err) => { lastError = err; });
  } catch {}
}

export function consumeLastCapturedError(): unknown {
  const e = lastError; lastError = null; return e;
}
