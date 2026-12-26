import crypto from 'crypto';

const DEFAULT_MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash-lite';
const POOL_TTL_MS = 30 * 60 * 1000;
const MAX_POOL_ENTRIES = 500;
const BATCH_SIZE = 6;

// In-memory variation pool: 1 Gemini call generates 6 variations, cutting API billing by ~85%.
const replyPool = new Map();

function makePoolKey(userId, baseReply) {
    const hash = crypto.createHash('sha1').update(String(baseReply || '')).digest('hex').slice(0, 12);
    return `${userId || 'anon'}:${hash}`;
}

function prunePoolIfNeeded() {
    if (replyPool.size <= MAX_POOL_ENTRIES) return;
    const oldestKey = replyPool.keys().next().value;
    if (oldestKey) replyPool.delete(oldestKey);
}

function sanitizeReply(text, maxLength = 220) {
    return String(text || '')
        .replace(/^["'`]+|["'`]+$/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, maxLength);
}

/**
 * Generates a batch of natural, anti-spam variations of a public Instagram comment reply
 * using Gemini Flash-Lite with minimal token usage.
 */
async function fetchGeminiVariations({
    apiKey,
    baseReply,
    commentText = '',
    count = BATCH_SIZE,
    fetchFn = fetch,
    timeoutMs = 2500,
}) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(DEFAULT_MODEL)}:generateContent?key=${encodeURIComponent(apiKey)}`;
        const prompt = [
            `Rewrite this Instagram public comment reply into ${count} distinct, natural, friendly variations so it doesn't look like spam.`,
            `Keep the exact same meaning/CTA. Under 120 chars each. No hashtags.`,
            commentText ? `Context comment: "${String(commentText).slice(0, 80)}"` : '',
            `Base reply: "${String(baseReply).slice(0, 180)}"`,
            `Return ONLY a JSON array of ${count} strings.`,
        ].filter(Boolean).join('\n');

        const response = await fetchFn(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify({
                contents: [{ role: 'user', parts: [{ text: prompt }] }],
                generationConfig: {
                    temperature: 0.9,
                    maxOutputTokens: 220,
                    responseMimeType: 'application/json',
                    thinkingConfig: { thinkingBudget: 0 },
                },
            }),
        });

        if (!response.ok) return [];
        const data = await response.json();
        const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
        const parsed = JSON.parse(rawText);
        if (!Array.isArray(parsed)) return [];

        const unique = [];
        const seen = new Set();
        for (const item of parsed) {
            const clean = sanitizeReply(item);
            if (!clean || seen.has(clean.toLowerCase())) continue;
            seen.add(clean.toLowerCase());
            unique.push(clean);
        }
        return unique;
    } catch {
        return [];
    } finally {
        clearTimeout(timer);
    }
}

/**
 * Returns a varied, non-spammy public comment reply for Pro users while minimizing
 * Gemini API calls via batched pool caching. Always falls back to `baseReply`.
 */
export async function getAntiSpamCommentReply({
    userId,
    baseReply,
    commentText = '',
    apiKey = process.env.GEMINI_API_KEY,
    fetchFn = fetch,
    nowMs = Date.now(),
} = {}) {
    const fallback = sanitizeReply(baseReply);
    if (!fallback || !apiKey) return fallback;

    const key = makePoolKey(userId, fallback);
    const existing = replyPool.get(key);

    if (existing && (nowMs - existing.createdAt) < POOL_TTL_MS && existing.cursor < existing.items.length) {
        const nextReply = existing.items[existing.cursor];
        existing.cursor += 1;
        return nextReply;
    }

    const variations = await fetchGeminiVariations({
        apiKey,
        baseReply: fallback,
        commentText,
        fetchFn,
    });

    if (variations.length === 0) return fallback;

    prunePoolIfNeeded();
    replyPool.set(key, {
        items: variations,
        cursor: 1,
        createdAt: nowMs,
    });

    return variations[0];
}

export function clearReplyPoolForTests() {
    replyPool.clear();
}

