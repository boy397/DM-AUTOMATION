import assert from 'node:assert/strict';
import { mapConversation, mapMessage, isWithinReplyWindow, validateOutgoingMessage, InboxError } from './inbox.js';

const account = { token: 't', accountId: '1789', ownIds: new Set(['1789', '555']), ownUsername: 'mybrand' };

// Direction: by id, then by username
assert.equal(mapMessage(account, { id: 'm1', message: 'hi', from: { id: '1789' } }).fromMe, true);
assert.equal(mapMessage(account, { id: 'm2', message: 'hi', from: { id: '9', username: 'MyBrand' } }).fromMe, true);
assert.equal(mapMessage(account, { id: 'm3', message: 'yo', from: { id: '42', username: 'fan' } }).fromMe, false);
assert.equal(mapMessage(account, { id: 'm4', message: '', from: { id: '42' } }).kind, 'attachment');

// Conversation picks the other participant and the reply window anchor
const convo = mapConversation(account, {
    id: 'c1',
    updated_time: '2026-12-29T10:00:00+0000',
    participants: { data: [{ id: '1789', username: 'mybrand' }, { id: '42', username: 'fan' }] },
    messages: { data: [{ id: 'm9', message: 'price?', from: { id: '42', username: 'fan' }, created_time: '2026-12-29T10:00:00+0000' }] },
});
assert.deepEqual(convo.participant, { id: '42', username: 'fan' });
assert.equal(convo.lastInboundAt, '2026-12-29T10:00:00+0000');

const now = Date.parse('2026-12-29T12:00:00Z');
assert.equal(isWithinReplyWindow('2026-12-29T10:00:00Z', now), true);
assert.equal(isWithinReplyWindow('2026-12-27T10:00:00Z', now), false);
assert.equal(isWithinReplyWindow(null, now), false);

// Outgoing validation
assert.deepEqual(validateOutgoingMessage({ recipientId: '42', text: '  hello ' }), { recipientId: '42', text: 'hello' });
assert.throws(() => validateOutgoingMessage({ recipientId: 'abc', text: 'x' }), InboxError);
assert.throws(() => validateOutgoingMessage({ recipientId: '42', text: '   ' }), InboxError);
assert.throws(() => validateOutgoingMessage({ recipientId: '42', text: 'x'.repeat(1001) }), InboxError);

console.log('inbox tests passed');
