import axios from 'axios';
import { API_VERSION, refreshInstagramTokenIfNeeded } from './instagramApi.js';

// Instagram's text message cap for the Send API.
export const MAX_MESSAGE_LENGTH = 1000;
const GRAPH = `https://graph.instagram.com/${API_VERSION}`;
const RATE_LIMIT_ERROR_CODES = [4, 17, 32, 613];
// Meta rejects sends outside the 24-hour customer-service window with code 10 / subcode 2534022.
const OUTSIDE_WINDOW_SUBCODES = [2534022];
const REPLY_WINDOW_MS = 24 * 60 * 60 * 1000;

export class InboxError extends Error {
    constructor(status, message, code = 'inbox_error') {
        super(message);
        this.status = status;
        this.code = code;
    }
}

function graphError(error, fallback) {
    const e = error?.response?.data?.error || {};
    console.error(`[inbox] Graph error [${e.code}/${e.error_subcode}]: ${e.message || error?.message}`);
    if (RATE_LIMIT_ERROR_CODES.includes(e.code)) {
        return new InboxError(429, 'Instagram is rate limiting requests right now. Please try again in a few minutes.', 'rate_limited');
    }
    if (e.code === 190) {
        return new InboxError(401, 'Your Instagram connection has expired. Reconnect Instagram in Settings.', 'token_expired');
    }
    if (e.code === 10 || OUTSIDE_WINDOW_SUBCODES.includes(e.error_subcode)) {
        return new InboxError(422, 'Instagram only allows replies within 24 hours of the person\'s last message.', 'outside_window');
    }
    if (e.code === 200 || e.code === 3) {
        return new InboxError(403, 'DM-GENIE needs message access. Reconnect Instagram and approve message permissions.', 'missing_permission');
    }
    return new InboxError(502, fallback, 'graph_error');
}

// Loads the connected account for a user; returns null when Instagram isn't connected.
export async function getInboxAccount(supabase, settings) {
    const token = await refreshInstagramTokenIfNeeded(supabase, settings);
    const accountId = settings?.instagram_account_id;
    if (!token || !accountId) return null;
    const ownIds = new Set([settings.instagram_account_id, settings.instagram_user_id].filter(Boolean).map(String));
    const ownUsername = String(settings.instagram_username || settings.instagram_handle || '').replace(/^@/, '').toLowerCase();
    return { token, accountId: String(accountId), ownIds, ownUsername };
}

function isOwn(account, party) {
    if (!party) return false;
    if (party.id && account.ownIds.has(String(party.id))) return true;
    return Boolean(account.ownUsername && String(party.username || '').toLowerCase() === account.ownUsername);
}

export function mapMessage(account, raw) {
    const fromMe = isOwn(account, raw.from);
    const text = String(raw.message || '').trim();
    return {
        id: String(raw.id),
        text: text || null,
        // Graph returns no text for attachments, stickers, story replies and reactions.
        kind: text ? 'text' : 'attachment',
        fromMe,
        senderId: raw.from?.id ? String(raw.from.id) : null,
        senderUsername: raw.from?.username || null,
        createdAt: raw.created_time || null,
    };
}

export function mapConversation(account, raw) {
    const participants = raw.participants?.data || [];
    const other = participants.find((p) => !isOwn(account, p)) || participants[0] || {};
    const latest = raw.messages?.data?.[0];
    const lastMessage = latest ? mapMessage(account, latest) : null;
    // The reply window opens on the contact's last message, not ours; with only the newest
    // message in hand we can only say it is open when that message is theirs and recent.
    const lastInboundAt = lastMessage && !lastMessage.fromMe ? lastMessage.createdAt : null;
    return {
        id: String(raw.id),
        participant: {
            id: other.id ? String(other.id) : null,
            username: other.username || null,
        },
        updatedAt: raw.updated_time || lastMessage?.createdAt || null,
        lastMessage,
        lastInboundAt,
    };
}

export function isWithinReplyWindow(lastInboundAt, now = Date.now()) {
    if (!lastInboundAt) return false;
    const at = new Date(lastInboundAt).getTime();
    return !Number.isNaN(at) && now - at < REPLY_WINDOW_MS;
}

export async function listConversations(account, { after } = {}) {
    try {
        const { data } = await axios.get(`${GRAPH}/me/conversations`, {
            params: {
                platform: 'instagram',
                fields: 'participants,updated_time,messages.limit(1){id,message,from,created_time}',
                limit: 25,
                ...(after ? { after } : {}),
                access_token: account.token,
            },
        });
        return {
            conversations: (data?.data || []).map((raw) => mapConversation(account, raw)),
            nextCursor: data?.paging?.next ? data?.paging?.cursors?.after || null : null,
        };
    } catch (error) {
        throw graphError(error, 'Unable to load Instagram conversations.');
    }
}

export async function getConversationMessages(account, conversationId) {
    if (!/^[A-Za-z0-9_\-=:.]+$/.test(String(conversationId || ''))) {
        throw new InboxError(400, 'Invalid conversation id.', 'bad_request');
    }
    try {
        const { data } = await axios.get(`${GRAPH}/${encodeURIComponent(conversationId)}`, {
            params: {
                fields: 'participants,updated_time,messages.limit(50){id,message,from,to,created_time}',
                access_token: account.token,
            },
        });
        const conversation = mapConversation(account, data || {});
        // Graph returns newest first; the thread view reads oldest first.
        const messages = (data?.messages?.data || []).map((raw) => mapMessage(account, raw)).reverse();
        const lastInbound = [...messages].reverse().find((m) => !m.fromMe);
        const lastInboundAt = lastInbound?.createdAt || null;
        return {
            conversation: { ...conversation, lastInboundAt },
            messages,
            canReply: isWithinReplyWindow(lastInboundAt),
        };
    } catch (error) {
        throw graphError(error, 'Unable to load this conversation.');
    }
}

export function validateOutgoingMessage(body) {
    const recipientId = String(body?.recipientId || '').trim();
    const text = String(body?.text || '').trim();
    if (!/^\d+$/.test(recipientId)) throw new InboxError(400, 'A valid recipient is required.', 'bad_request');
    if (!text) throw new InboxError(400, 'Message cannot be empty.', 'bad_request');
    if (text.length > MAX_MESSAGE_LENGTH) {
        throw new InboxError(400, `Messages can be at most ${MAX_MESSAGE_LENGTH} characters.`, 'bad_request');
    }
    return { recipientId, text };
}

export async function sendInboxMessage(account, { recipientId, text }) {
    try {
        const { data } = await axios.post(
            `${GRAPH}/${account.accountId}/messages`,
            { recipient: { id: recipientId }, message: { text }, access_token: account.token },
            { headers: { 'Content-Type': 'application/json' } }
        );
        return {
            id: String(data?.message_id || `local-${Date.now()}`),
            text,
            kind: 'text',
            fromMe: true,
            senderId: account.accountId,
            senderUsername: account.ownUsername || null,
            createdAt: new Date().toISOString(),
        };
    } catch (error) {
        throw graphError(error, 'Instagram did not accept this message. Please try again.');
    }
}
