import assert from 'node:assert/strict';

process.env.SUPABASE_URL ||= 'https://example.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY ||= 'test-service-role-key';

const { getAllowedCorsOrigins, cors } = await import('./supabaseApi.js');

const allowed = getAllowedCorsOrigins();
assert.ok(allowed.includes('https://www.dmgennie.in'));
assert.ok(allowed.includes('https://dmgennie.in'));

function makeMockRes() {
    const headers = {};
    return {
        headers,
        setHeader(k, v) { headers[k] = v; },
    };
}

// Allowed origin receives Access-Control-Allow-Origin
const okRes = makeMockRes();
cors({ headers: { origin: 'https://www.dmgennie.in' } }, okRes);
assert.equal(okRes.headers['Access-Control-Allow-Origin'], 'https://www.dmgennie.in');
assert.equal(okRes.headers['Vary'], 'Origin');

// Disallowed origin does not receive Access-Control-Allow-Origin
const badRes = makeMockRes();
cors({ headers: { origin: 'https://evil.example.com' } }, badRes);
assert.equal(badRes.headers['Access-Control-Allow-Origin'], undefined);

console.log('corsSecurity unit tests passed');

