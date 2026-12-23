import { ENABLE_DEBUG_LOGS } from "@/config/env";

/**
 * Controlled Logger VORFÍNE:
 * - Mematikan log debug/info secara otomatis di build produksi.
 * - Menyensor pola sensitif (token, JWT, password, secret, apiKey) agar tidak bocor ke log.
 */

const SENSITIVE_KEY_PATTERN =
  /password|token|secret|authorization|apikey|anonkey|service_role/i;

const redactString = (value: string): string => {
  return value
    .replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, "[REDACTED_JWT]")
    .replace(/sb_secret_[A-Za-z0-9_-]+/g, "[REDACTED_SECRET]");
};

const sanitizeValue = (input: unknown, depth = 0): unknown => {
  if (depth > 3) return "[Truncated]";
  if (typeof input === "string") return redactString(input);
  if (input instanceof Error) {
    return ENABLE_DEBUG_LOGS
      ? { name: input.name, message: redactString(input.message) }
      : redactString(input.message);
  }
  if (Array.isArray(input)) {
    return input.slice(0, 10).map((item) => sanitizeValue(item, depth + 1));
  }
  if (input && typeof input === "object") {
    const out: Record<string, unknown> = {};
    Object.entries(input as Record<string, unknown>).forEach(([k, v]) => {
      if (SENSITIVE_KEY_PATTERN.test(k)) {
        out[k] = "[REDACTED]";
      } else {
        out[k] = sanitizeValue(v, depth + 1);
      }
    });
    return out;
  }
  return input;
};

const sanitizeArgs = (args: unknown[]): unknown[] =>
  args.map((arg) => sanitizeValue(arg));

export const logger = {
  debug: (...args: unknown[]) => {
    if (!ENABLE_DEBUG_LOGS) return;
    console.log("[VORFÍNE DEBUG]", ...sanitizeArgs(args));
  },
  info: (...args: unknown[]) => {
    if (!ENABLE_DEBUG_LOGS) return;
    console.info("[VORFÍNE INFO]", ...sanitizeArgs(args));
  },
  warn: (...args: unknown[]) => {
    console.warn("[VORFÍNE WARN]", ...sanitizeArgs(args));
  },
  error: (...args: unknown[]) => {
    console.error("[VORFÍNE ERROR]", ...sanitizeArgs(args));
  },
};

export default logger;
