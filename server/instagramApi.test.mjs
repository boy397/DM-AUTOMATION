import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
    extractSignedRequest,
    isValidInstagramRedirectUri,
    verifyMetaSignedRequest,
} from './instagramApi.js';

// 1. Redirect URI validation
assert.equal(isValidInstagramRedirectUri('https://dm-gennie-in.vercel.app/auth/instagram/callback'), true);
assert.equal(isValidInstagramRedirectUri('https://dmgennie.in/auth/instagram/callback'), true);
assert.equal(isValidInstagramRedirectUri('https://www.dmgennie.in/auth/instagram/callback'), true);
assert.equal(isValidInstagramRedirectUri('https://evil.example.com/auth/instagram/callback'), false);
assert.equal(isValidInstagramRedirectUri(''), false);

// 2. Meta signed_request verification
const secret = 'test_meta_app_secret';
const payload = { user_id: '17841400000000000', algorithm: 'HMAC-SHA256', issued_at: 1700000000 };
const encodedPayload = Buffer.from(JSON.stringify(payload)).toString('base64url');
const sig = crypto.createHmac('sha256', secret).update(encodedPayload).digest('base64url');
const signedRequest = `${sig}.${encodedPayload}`;

const verified = verifyMetaSignedRequest(signedRequest, [secret]);
assert.equal(verified?.user_id, '17841400000000000');
assert.equal(verifyMetaSignedRequest(signedRequest, ['wrong_secret']), null);
assert.equal(verifyMetaSignedRequest('invalid.payload', [secret]), null);

// 3. signed_request extraction from body / form-urlencoded / query
assert.equal(extractSignedRequest({ body: { signed_request: 'abc.def' } }), 'abc.def');
assert.equal(extractSignedRequest({ body: 'signed_request=abc.def&extra=1' }), 'abc.def');
assert.equal(extractSignedRequest({ query: { signed_request: 'xyz.123' } }), 'xyz.123');

console.log('instagramApi unit tests passed');

