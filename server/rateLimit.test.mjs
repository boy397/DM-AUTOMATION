import assert from 'node:assert/strict';
import { createRateLimiter } from './rateLimit.js';

let now = 1_000_000;
const limiter = createRateLimiter({
    windowMs: 60_000,
    max: 2,
    keyPrefix: 'test',
    nowFn: () => now,
});

function makeRes() {
    const headers = {};
    return {
        statusCode: 200,
        body: null,
        headers,
        setHeader(k, v) { headers[k] = v; },
        status(code) { this.statusCode = code; return this; },
        json(payload) { this.body = payload; return this; },
    };
}

const req = { headers: { 'x-forwarded-for': '203.0.113.10' } };

let nextCalled = 0;
limiter(req, makeRes(), () => { nextCalled += 1; });
limiter(req, makeRes(), () => { nextCalled += 1; });
assert.equal(nextCalled, 2);

const blockedRes = makeRes();
limiter(req, blockedRes, () => { nextCalled += 1; });
assert.equal(nextCalled, 2);
assert.equal(blockedRes.statusCode, 429);
assert.equal(blockedRes.headers['RateLimit-Limit'], '2');
assert.equal(blockedRes.headers['RateLimit-Remaining'], '0');
assert.ok(blockedRes.headers['Retry-After']);

// Advance time past window -> resets cleanly
now += 61_000;
const resetRes = makeRes();
limiter(req, resetRes, () => { nextCalled += 1; });
assert.equal(nextCalled, 3);
assert.equal(resetRes.headers['RateLimit-Remaining'], '1');

console.log('rateLimit unit tests passed');

