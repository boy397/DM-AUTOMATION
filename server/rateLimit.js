/**
 * Extracts a client IP address from Express/Vercel requests.
 */
export function getClientIp(req) {
    const forwarded = req.headers?.['x-forwarded-for'];
    if (typeof forwarded === 'string' && forwarded.trim()) {
        return forwarded.split(',')[0].trim();
    }
    const realIp = req.headers?.['x-real-ip'];
    if (typeof realIp === 'string' && realIp.trim()) {
        return realIp.trim();
    }
    return req.ip || req.socket?.remoteAddress || 'unknown';
}

/**
 * Creates a lightweight in-memory fixed-window rate limiter middleware.
 */
export function createRateLimiter({
    windowMs = 60_000,
    max = 120,
    keyPrefix = 'api',
    skip = null,
    message = 'Too many requests. Please try again later.',
    nowFn = () => Date.now(),
} = {}) {
    const store = new Map();

    // Periodically prune expired buckets so memory stays bounded.
    const cleanupTimer = setInterval(() => {
        const now = nowFn();
        for (const [key, entry] of store.entries()) {
            if (entry.resetAt <= now) {
                store.delete(key);
            }
        }
    }, Math.max(windowMs, 30_000));
    cleanupTimer.unref?.();

    return function rateLimitMiddleware(req, res, next) {
        if (typeof skip === 'function' && skip(req)) {
            return next();
        }

        const now = nowFn();
        const ip = getClientIp(req);
        const bucketKey = `${keyPrefix}:${ip}`;
        let entry = store.get(bucketKey);

        if (!entry || entry.resetAt <= now) {
            entry = { count: 0, resetAt: now + windowMs };
            store.set(bucketKey, entry);
        }

        entry.count += 1;
        const remaining = Math.max(0, max - entry.count);
        const resetSeconds = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));

        res.setHeader('RateLimit-Limit', String(max));
        res.setHeader('RateLimit-Remaining', String(remaining));
        res.setHeader('RateLimit-Reset', String(resetSeconds));

        if (entry.count > max) {
            res.setHeader('Retry-After', String(resetSeconds));
            return res.status(429).json({
                error: message,
                retryAfterSeconds: resetSeconds,
            });
        }

        return next();
    };
}

