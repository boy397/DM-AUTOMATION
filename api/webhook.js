import crypto from 'crypto';
import axios from 'axios';
import { createClient } from '@supabase/supabase-js';
import { getPlanLimitsForState, getSubscriptionState } from '../server/billingConfig.js';
import { matchFlowForEvent } from '../server/flowEngine.js';
import { getAntiSpamCommentReply } from '../server/geminiReplies.js';

const API_VERSION = 'v25.0';
// Meta allows 750 private replies/hour per IG professional account for post/reel comments.
// We stop at 700 to stay safely under the ceiling.
const HOURLY_PRIVATE_REPLY_LIMIT = 700;
// Meta Graph API rate-limit error codes.
const RATE_LIMIT_ERROR_CODES = [4, 17, 32, 613];

// Validates Meta's X-Hub-Signature-256 header against the raw request bytes.
// Meta signs with the app secret; for an Instagram-Login app that value can live
// in INSTAGRAM_CLIENT_SECRET or META_APP_SECRET depending on setup, so we accept a
// signature that matches ANY configured secret. Still fails closed: no secret set,
// missing/malformed signature, or no match all return false.
function isValidMetaSignature(rawBody, signature) {
    if (!rawBody || !signature) return false;
    if (typeof signature !== 'string' || !signature.startsWith('sha256=')) return false;

    const secrets = [process.env.INSTAGRAM_CLIENT_SECRET, process.env.META_APP_SECRET].filter(Boolean);
    if (secrets.length === 0) return false;

    const signatureBuffer = Buffer.from(signature);
    return secrets.some((secret) => {
        const expected = 'sha256=' + crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
        const expectedBuffer = Buffer.from(expected);
        return expectedBuffer.length === signatureBuffer.length
            && crypto.timingSafeEqual(expectedBuffer, signatureBuffer);
    });
}

export const config = {
    // Keep the request stream untouched so Meta signature validation uses the exact bytes sent.
    api: { bodyParser: false }
};

function getSupabase() {
    return createClient(
        process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL,
        process.env.SUPABASE_SERVICE_ROLE_KEY,
        { auth: { persistSession: false } }
    );
}

async function getRawBody(req) {
    if (Buffer.isBuffer(req.body)) return req.body;
    if (typeof req.body === 'string') return Buffer.from(req.body);
    const chunks = [];
    for await (const chunk of req) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    return Buffer.concat(chunks);
}

export default async function handler(req, res) {
    // Webhook verification
    if (req.method === 'GET') {
        const mode = req.query['hub.mode'];
        const token = req.query['hub.verify_token'];
        const challenge = req.query['hub.challenge'];
        const verifyToken = process.env.WEBHOOK_VERIFY_TOKEN;

        // Fail closed: never accept a hardcoded/default token.
        if (verifyToken && mode === 'subscribe' && token === verifyToken) {
            return res.status(200).send(challenge);
        }
        return res.status(403).json({ error: 'Forbidden' });
    }

    if (req.method === 'POST') {
        let rawBody;
        try {
            rawBody = await getRawBody(req);
        } catch (error) {
            console.error('[Webhook] Failed to read raw body:', error?.message || error);
            return res.status(400).send('Bad Request');
        }

        // Verify Meta's signature over the exact raw bytes before trusting any payload.
        // Fail closed: forged or unsigned requests are rejected.
        const signature = req.headers['x-hub-signature-256'];
        if (!isValidMetaSignature(rawBody, signature)) {
            console.warn('[Webhook] Rejected: invalid or missing X-Hub-Signature-256');
            return res.status(401).json({ error: 'Invalid signature' });
        }

        let body;
        try { body = JSON.parse(rawBody.toString('utf8')); } catch { return res.status(400).send('Bad Request'); }

        if (body.object === 'instagram') {
            const supabase = getSupabase();
            for (const entry of body.entry || []) {
                // Incoming Direct Messages arrive as entry.messaging[] (Instagram Login messaging).
                for (const event of entry.messaging || []) {
                    await processMessage(supabase, event, entry.id);
                }
                const changes = entry.changes || [];
                if (!changes.length && entry.field === 'comments' && entry.value) {
                    await processComment(supabase, entry.value, entry.id);
                    continue;
                }
                for (const change of changes) {
                    if (change.field === 'comments') {
                        await processComment(supabase, change.value, entry.id);
                    }
                }
            }
        }

        return res.status(200).send('EVENT_RECEIVED');
    }
    res.status(405).end();
}

async function processComment(supabase, commentValue, igAccountId) {
    // entry.id on Instagram comment webhooks is the business (professional) account id
    // the media belongs to. Match strictly on it — never fall back to "any connected
    // account", which would fire one tenant's triggers/token for another tenant's comments.
    // Only the columns this path reads — keeps tokens/jsonb off the wire on every event.
    const { data: settingsRows } = await supabase
        .from('user_settings')
        .select('user_id,bot_enabled,page_access_token,instagram_account_id,success_public_reply,fallback_public_reply,subscription_plan,subscription_status,current_period_end,has_used_pro_intro_offer,total_dms_sent,total_links_sent,total_public_replies,failed_dms')
        .eq('instagram_account_id', igAccountId)
        .not('page_access_token', 'is', null);

    const settings = settingsRows?.[0];
    if (!settings) {
        console.warn('[processComment] No connected account for this Instagram id; ignoring.');
        return;
    }

    if (!settings.bot_enabled) {
        console.log('[processComment] Bot is disabled');
        return;
    }

    const commentId = commentValue.comment_id || commentValue.id;
    const commentText = (commentValue.text || '').toLowerCase();
    const commenterId = commentValue.from?.id ? String(commentValue.from.id) : null;
    const mediaId = commentValue.media?.id || commentValue.media_id || null;
    const username = commentValue.from?.username || 'unknown';

    // Never self-trigger on comments or public replies posted by the connected account itself.
    if (commenterId && commenterId === String(settings.instagram_account_id)) {
        return;
    }

    console.log(`[processComment] Processing comment id=${commentId}`);

    if (!commentId || !commentText) return;

    const [{ data: triggers }, { data: flows }] = await Promise.all([
        supabase.from('triggers').select('keyword,reply_message,trigger_type').eq('user_id', settings.user_id).eq('enabled', true),
        supabase.from('flows').select('id,enabled,trigger_type,graph').eq('user_id', settings.user_id).eq('enabled', true),
    ]);

    console.log(`[processComment] Active triggers: ${(triggers || []).length}, flows: ${(flows || []).length}`);

    let matched = null;
    for (const trigger of triggers || []) {
        // DM-keyword automations fire on incoming Direct Messages (processMessage), not comments.
        if (trigger.trigger_type === 'DM keyword') continue;
        if (!commentText.includes(trigger.keyword.toLowerCase())) continue;
        matched = {
            keyword: trigger.keyword,
            dmMessage: trigger.reply_message,
            publicReply: settings.success_public_reply || null,
        };
        break;
    }

    if (!matched) {
        matched = matchFlowForEvent(flows, { kind: 'comment', text: commentText, mediaId });
    }

    if (!matched) return;

    console.log(`[processComment] ✅ Matched "${matched.keyword}"`);
    const limitStatus = await getAutomationLimitStatus(supabase, settings);
    if (limitStatus.blocked) {
        await supabase.from('activity_log').insert({
            user_id: settings.user_id,
            username: `@${username}`,
            keyword: matched.keyword,
            trigger_keyword: matched.keyword,
            status: limitStatus.reason,
        });
        console.warn(`[processComment] Blocked by plan limit: ${limitStatus.reason}`);
        return;
    }

    const dmResult = await sendPrivateReply(settings, commentId, matched.dmMessage);
    await recordDmOutcome(supabase, settings, username, matched.keyword, dmResult);

    let publicReplyText = dmResult.ok
        ? (matched.publicReply || settings.success_public_reply)
        : settings.fallback_public_reply;

    if (publicReplyText && dmResult.ok) {
        const subState = getSubscriptionState(null, settings);
        if (subState.limits?.aiComments) {
            publicReplyText = await getAntiSpamCommentReply({
                userId: settings.user_id,
                baseReply: publicReplyText,
                commentText,
            });
        }
    }

    if (publicReplyText) {
        const sentPublic = await sendPublicReply(settings, commentId, publicReplyText);
        if (dmResult.ok && sentPublic) {
            await incrementCounters(supabase, settings, { publicReplies: 1 });
        }
    }
}

// Parses an Instagram messaging event, filtering out echoes (messages we sent) and
// non-text events (reactions, read receipts, deliveries, attachments). Returns null
// when there is nothing to act on. Exported for the self-check in webhook.test.mjs.
export function parseIncomingMessage(event) {
    if (!event || event.message?.is_echo) return null;
    const senderId = event.sender?.id;
    const text = (event.message?.text || '').trim();
    if (!senderId || !text) return null;
    return { senderId, text };
}

async function processMessage(supabase, event, igAccountId) {
    const parsed = parseIncomingMessage(event);
    if (!parsed) return;
    const { senderId, text } = parsed;

    const { data: settingsRows } = await supabase
        .from('user_settings')
        .select('*')
        .eq('instagram_account_id', igAccountId)
        .not('page_access_token', 'is', null);

    const settings = settingsRows?.[0];
    if (!settings) {
        console.warn('[processMessage] No connected account for this Instagram id; ignoring.');
        return;
    }
    if (!settings.bot_enabled) return;
    // Never reply to our own account's messages.
    if (senderId === settings.instagram_account_id) return;

    const messageText = text.toLowerCase();
    const username = event.sender?.username || senderId;

    const [{ data: triggers }, { data: flows }] = await Promise.all([
        supabase.from('triggers').select('keyword,reply_message').eq('user_id', settings.user_id).eq('enabled', true).eq('trigger_type', 'DM keyword'),
        supabase.from('flows').select('id,enabled,trigger_type,graph').eq('user_id', settings.user_id).eq('enabled', true),
    ]);

    console.log(`[processMessage] Active DM triggers: ${(triggers || []).length}, flows: ${(flows || []).length}`);

    let matched = null;
    for (const trigger of triggers || []) {
        if (!messageText.includes(trigger.keyword.toLowerCase())) continue;
        matched = { keyword: trigger.keyword, dmMessage: trigger.reply_message };
        break;
    }
    if (!matched) {
        matched = matchFlowForEvent(flows, { kind: 'dm', text: messageText });
    }
    if (!matched) return;

    console.log(`[processMessage] ✅ Matched DM "${matched.keyword}"`);
    const limitStatus = await getAutomationLimitStatus(supabase, settings);
    if (limitStatus.blocked) {
        await supabase.from('activity_log').insert({
            user_id: settings.user_id, username: `@${username}`,
            keyword: matched.keyword, trigger_keyword: matched.keyword,
            status: limitStatus.reason,
        });
        console.warn(`[processMessage] Blocked by plan limit: ${limitStatus.reason}`);
        return;
    }

    const dmResult = await sendDirectMessage(settings, senderId, matched.dmMessage);
    await recordDmOutcome(supabase, settings, username, matched.keyword, dmResult);
}

async function incrementCounters(supabase, settings, { dms = 0, links = 0, dmsToday = 0, publicReplies = 0, failed = 0 } = {}) {
    const { error } = await supabase.rpc('increment_user_counters', {
        p_user_id: settings.user_id,
        p_dms: dms,
        p_links: links,
        p_dms_today: dmsToday,
        p_public_replies: publicReplies,
        p_failed: failed,
    });
    if (!error) return;

    // Fallback if migration hasn't been applied yet.
    const updates = {};
    if (dms) updates.total_dms_sent = (settings.total_dms_sent || 0) + dms;
    if (links) updates.total_links_sent = (settings.total_links_sent || 0) + links;
    if (dmsToday) updates.dms_sent_today = (settings.dms_sent_today || 0) + dmsToday;
    if (publicReplies) updates.total_public_replies = (settings.total_public_replies || 0) + publicReplies;
    if (failed) updates.failed_dms = (settings.failed_dms || 0) + failed;
    if (Object.keys(updates).length > 0) {
        await supabase.from('user_settings').update(updates).eq('user_id', settings.user_id);
    }
}

// Shared success/failure bookkeeping for a sent (or attempted) DM.
async function recordDmOutcome(supabase, settings, username, keyword, dmResult) {
    if (dmResult.ok) {
        await incrementCounters(supabase, settings, { dms: 1, links: 1, dmsToday: 1 });
        await supabase.from('activity_log').insert({
            user_id: settings.user_id, username: `@${username}`,
            keyword, trigger_keyword: keyword, status: 'sent',
        });
    } else {
        await incrementCounters(supabase, settings, { failed: 1 });
        await supabase.from('activity_log').insert({
            user_id: settings.user_id, username: `@${username}`,
            keyword, trigger_keyword: keyword,
            status: dmResult.rateLimited ? 'rate_limited' : 'failed_dms_closed',
        });
    }
}

async function getAutomationLimitStatus(supabase, settings) {
    const subscription = getSubscriptionState(null, settings);
    const limits = getPlanLimitsForState(subscription);
    const startMonth = new Date();
    startMonth.setUTCDate(1);
    startMonth.setUTCHours(0, 0, 0, 0);
    const startHour = new Date(Date.now() - 60 * 60 * 1000);

    // One RPC (one index scan) instead of three count(*) scans of activity_log.
    // Fails open like the old code did (a null count read as 0).
    const { data, error } = await supabase.rpc('webhook_limit_counts', {
        p_user_id: settings.user_id,
        p_start_month: startMonth.toISOString(),
        p_start_hour: startHour.toISOString(),
    });
    if (error) console.error('[getAutomationLimitStatus] webhook_limit_counts failed:', error.message);
    const counts = data?.[0] || {};

    if ((counts.dms_month || 0) >= limits.dmLimit) {
        return { blocked: true, reason: 'blocked_due_to_dm_limit' };
    }

    // Meta caps private replies at 750/hour per account; back off before we hit it.
    if ((counts.dms_hour || 0) >= HOURLY_PRIVATE_REPLY_LIMIT) {
        return { blocked: true, reason: 'blocked_due_to_rate_limit' };
    }

    if ((counts.leads_month || 0) >= limits.contactLimit) {
        return { blocked: true, reason: 'blocked_due_to_contact_limit' };
    }

    return { blocked: false };
}

async function sendPrivateReply(settings, commentId, message) {
    if (!settings.page_access_token || !settings.instagram_account_id) {
        console.warn('[sendPrivateReply] Missing token or account ID');
        return { ok: false, rateLimited: false };
    }
    try {
        const res = await axios.post(
            `https://graph.instagram.com/${API_VERSION}/${settings.instagram_account_id}/messages`,
            { recipient: { comment_id: commentId }, message: { text: message }, access_token: settings.page_access_token },
            { headers: { 'Content-Type': 'application/json' } }
        );
        console.log('[sendPrivateReply] ✅ DM sent:', res.data.message_id);
        return { ok: true, rateLimited: false };
    } catch (err) {
        const e = err.response?.data?.error || {};
        const rateLimited = RATE_LIMIT_ERROR_CODES.includes(e.code);
        console.error(`[sendPrivateReply] ❌ Failed [${e.code}/${e.error_subcode}]${rateLimited ? ' (rate limited)' : ''}: ${e.message || err.message}`);
        return { ok: false, rateLimited };
    }
}

async function sendDirectMessage(settings, recipientId, message) {
    if (!settings.page_access_token || !settings.instagram_account_id) {
        console.warn('[sendDirectMessage] Missing token or account ID');
        return { ok: false, rateLimited: false };
    }
    try {
        const res = await axios.post(
            `https://graph.instagram.com/${API_VERSION}/${settings.instagram_account_id}/messages`,
            { recipient: { id: recipientId }, message: { text: message }, access_token: settings.page_access_token },
            { headers: { 'Content-Type': 'application/json' } }
        );
        console.log('[sendDirectMessage] ✅ DM sent:', res.data.message_id);
        return { ok: true, rateLimited: false };
    } catch (err) {
        const e = err.response?.data?.error || {};
        const rateLimited = RATE_LIMIT_ERROR_CODES.includes(e.code);
        console.error(`[sendDirectMessage] ❌ Failed [${e.code}/${e.error_subcode}]${rateLimited ? ' (rate limited)' : ''}: ${e.message || err.message}`);
        return { ok: false, rateLimited };
    }
}

async function sendPublicReply(settings, commentId, message) {
    if (!settings.page_access_token) return false;
    try {
        await axios.post(
            `https://graph.instagram.com/${API_VERSION}/${commentId}/replies`,
            { message, access_token: settings.page_access_token },
            { headers: { 'Content-Type': 'application/json' } }
        );
        console.log('[sendPublicReply] ✅ Public reply sent');
        return true;
    } catch (err) {
        console.error('[sendPublicReply] ❌ Failed:', err.response?.data?.error?.message || err.message);
        return false;
    }
}
