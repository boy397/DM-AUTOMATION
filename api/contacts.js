import { supabase, cors, getUser, ensureSettings } from '../server/supabaseApi.js';
import { buildContactsPayload } from '../server/contactsData.js';
import { isProUser, proRequiredPayload } from '../server/billingConfig.js';
import {
    InboxError,
    getInboxAccount,
    listConversations,
    getConversationMessages,
    validateOutgoingMessage,
    sendInboxMessage,
} from '../server/inbox.js';

// Inbox actions share this function (Vercel caps the number of serverless functions).
// /api/inbox[?view=thread&id=…] (GET) and /api/inbox (POST, send) are rewritten here.
async function inboxHandler(req, res, user) {
    if (!['GET', 'POST'].includes(req.method)) return res.status(405).json({ error: 'Method not allowed' });
    try {
        const settings = await ensureSettings(user.id);
        const account = settings ? await getInboxAccount(supabase, settings) : null;
        if (!account) {
            if (req.method === 'POST') return res.status(400).json({ error: 'Connect Instagram to reply to messages.', code: 'not_connected' });
            return res.json({ connected: false, conversations: [], nextCursor: null });
        }

        if (req.method === 'POST') {
            const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
            const outgoing = validateOutgoingMessage(body);
            const message = await sendInboxMessage(account, outgoing);
            return res.json({ message });
        }

        if (String(req.query.view || '') === 'thread') {
            const thread = await getConversationMessages(account, String(req.query.id || ''));
            return res.json({ connected: true, ...thread });
        }

        const after = req.query.after ? String(req.query.after) : undefined;
        const page = await listConversations(account, { after });
        return res.json({ connected: true, ...page });
    } catch (error) {
        if (error instanceof InboxError) return res.status(error.status).json({ error: error.message, code: error.code });
        if (error instanceof SyntaxError) return res.status(400).json({ error: 'Invalid JSON payload' });
        console.error('[inbox] Unexpected error:', error?.message || error);
        return res.status(500).json({ error: 'Unable to load the inbox.' });
    }
}

function csvEscape(value) {
    let text = String(value ?? '');
    // Prevent CSV formula/DDE injection: a leading =, +, -, @, tab or CR makes
    // spreadsheets execute the cell. Prefix a single quote to neutralize it.
    if (/^[=+\-@\t\r]/.test(text)) {
        text = `'${text}`;
    }
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function buildContactsCsv(contacts) {
    const headers = ['Name', 'Username', 'Email', 'Source', 'Relationship', 'Last Interaction', 'Joined Date'];
    const body = contacts.map((contact) => [
        contact.name,
        contact.username,
        contact.email,
        contact.source,
        contact.relationship,
        contact.lastInteractionLabel || contact.lastInteraction,
        contact.joined,
    ].map(csvEscape).join(','));
    return [headers.join(','), ...body].join('\n');
}

export default async function handler(req, res) {
    cors(req, res);
    if (req.method === 'OPTIONS') return res.status(200).end();
    const action = String(req.query.action || 'list');
    if (!['list', 'metrics', 'refresh', 'export', 'inbox'].includes(action)) return res.status(400).json({ error: 'Unsupported contacts action.' });
    if (action === 'inbox') {
        const inboxUser = await getUser(req);
        if (!inboxUser) return res.status(401).json({ error: 'Unauthorized' });
        return inboxHandler(req, res, inboxUser);
    }
    if ((action === 'refresh' && req.method !== 'POST') || (action !== 'refresh' && req.method !== 'GET')) {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    const user = await getUser(req);
    if (!user) return res.status(401).json({ error: 'Unauthorized' });

    try {
        const payload = await buildContactsPayload({ supabase, userId: user.id });
        if (action === 'metrics') return res.json({ metrics: payload.metrics });
        if (action === 'export') {
            await ensureSettings(user.id);
            if (!(await isProUser(supabase, user.id, user))) {
                return res.status(403).json(proRequiredPayload('Upgrade to Pro to export contacts.'));
            }
            res.setHeader('Content-Type', 'text/csv; charset=utf-8');
            res.setHeader('Content-Disposition', 'attachment; filename="dmgennie-contacts.csv"');
            return res.send(buildContactsCsv(payload.contacts));
        }
        return res.json(payload);
    } catch (error) {
        console.error('[contacts] Unable to load contacts:', error?.message || error);
        return res.status(500).json({ error: 'Unable to load contacts.' });
    }
}
