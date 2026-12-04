import type { NextFunction, Request, Response } from 'express';

interface RateBucket {
  timestamps: number[];
}

interface LimiterOptions {
  windowMs: number;
  maxRequests: number;
  message: string;
  keyFn?: (req: Request) => string;
}

const activeStores: Array<Map<string, RateBucket>> = [];

export function createRateLimiter(options: LimiterOptions) {
  const store = new Map<string, RateBucket>();
  activeStores.push(store);

  return (req: Request, res: Response, next: NextFunction): void => {
    const now = Date.now();
    const cutoff = now - options.windowMs;
    const key = options.keyFn ? options.keyFn(req) : req.ip || 'unknown';

    const existing = store.get(key);
    const recent = existing ? existing.timestamps.filter((ts) => ts > cutoff) : [];

    if (recent.length >= options.maxRequests) {
      const oldest = recent[0] ?? now;
      const retryAfterSec = Math.max(1, Math.ceil((oldest + options.windowMs - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({
        error: options.message,
      });
      return;
    }

    recent.push(now);
    store.set(key, { timestamps: recent });

    // Opportunistically prune stale entries to keep memory bounded
    if (store.size > 1000) {
      for (const [k, bucket] of store.entries()) {
        const active = bucket.timestamps.filter((ts) => ts > cutoff);
        if (active.length === 0) {
          store.delete(k);
        } else {
          store.set(k, { timestamps: active });
        }
      }
    }

    next();
  };
}

export function resetAllRateLimiters(): void {
  for (const store of activeStores) {
    store.clear();
  }
}
