import assert from 'node:assert/strict';
import { clearReplyPoolForTests, getAntiSpamCommentReply } from './geminiReplies.js';

clearReplyPoolForTests();

let fetchCount = 0;
const mockFetch = async () => {
    fetchCount += 1;
    return {
        ok: true,
        json: async () => ({
            candidates: [{
                content: {
                    parts: [{
                        text: JSON.stringify([
                            'Sent it over! Check your DMs 📩',
                            'Just dropped the link in your inbox!',
                            'Check your DMs — just sent it to you ✨',
                            'All yours! Sent it in a DM.',
                        ]),
                    }],
                },
            }],
        }),
    };
};

// 4 consecutive comments should make only 1 Gemini API call and return 4 distinct replies.
const seen = [];
for (let i = 0; i < 4; i++) {
    const reply = await getAntiSpamCommentReply({
        userId: 'user_pro_1',
        baseReply: 'Check your DMs!',
        commentText: 'Link please',
        apiKey: 'test-gemini-key',
        fetchFn: mockFetch,
    });
    seen.push(reply);
}

assert.equal(fetchCount, 1, 'Pool should serve 4 comments with 1 Gemini call');
assert.equal(new Set(seen).size, 4, 'All 4 replies should be distinct');

// Error / timeout should gracefully fall back to baseReply.
const fallbackReply = await getAntiSpamCommentReply({
    userId: 'user_pro_2',
    baseReply: 'Check your DMs!',
    apiKey: 'test-gemini-key',
    fetchFn: async () => { throw new Error('network timeout'); },
});
assert.equal(fallbackReply, 'Check your DMs!');

console.log('geminiReplies unit tests passed');

