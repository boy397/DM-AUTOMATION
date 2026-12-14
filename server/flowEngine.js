/**
 * Evaluates a saved visual Flow Builder graph against an incoming comment or DM event.
 * Pure, dependency-free so it can run in serverless webhooks and unit tests alike.
 */

function normalizeKeywords(data = {}) {
    if (Array.isArray(data.keywords)) {
        return data.keywords.map((k) => String(k || '').trim().toLowerCase()).filter(Boolean);
    }
    const raw = String(data.keyword || data.keywordsText || '').trim();
    if (!raw) return [];
    return raw.split(',').map((k) => k.trim().toLowerCase()).filter(Boolean);
}

function matchesKeywordList(text, keywords, matchMode = 'contains') {
    if (!keywords.length) return false;
    const normalized = String(text || '').toLowerCase();
    if (matchMode === 'exact') {
        return keywords.some((kw) => normalized.trim() === kw);
    }
    return keywords.some((kw) => normalized.includes(kw));
}

function collectReachableNodes(graph, startNodeId) {
    const nodes = Array.isArray(graph?.nodes) ? graph.nodes : [];
    const edges = Array.isArray(graph?.edges) ? graph.edges : [];
    const byId = new Map(nodes.map((n) => [n.id, n]));
    const visited = new Set([startNodeId]);
    const queue = [startNodeId];
    const ordered = [];

    while (queue.length > 0) {
        const current = queue.shift();
        const outgoing = edges.filter((e) => e.source === current);
        for (const edge of outgoing) {
            if (!edge.target || visited.has(edge.target)) continue;
            visited.add(edge.target);
            const targetNode = byId.get(edge.target);
            if (targetNode) {
                ordered.push(targetNode);
                queue.push(edge.target);
            }
        }
    }

    return ordered;
}

function buildReplyTextFromNode(node) {
    const data = node?.data || {};
    const message = String(data.message || data.text || data.replyMessage || '').trim();
    const linkUrl = String(data.url || data.linkUrl || data.buttonUrl || '').trim();
    const buttonLabel = String(data.buttonLabel || data.ctaLabel || '').trim();

    if (!message && !linkUrl) return '';
    if (linkUrl && !message.includes(linkUrl)) {
        const prefix = buttonLabel ? `${buttonLabel}: ` : '';
        return message ? `${message}\n\n${prefix}${linkUrl}` : `${prefix}${linkUrl}`;
    }
    return message;
}

/**
 * Finds the first enabled flow matching the incoming event (`kind: 'comment' | 'dm'`)
 * and returns `{ flowId, keyword, dmMessage, publicReply }` or `null`.
 */
export function matchFlowForEvent(flows, { kind, text, mediaId = null }) {
    for (const flow of flows || []) {
        if (!flow?.enabled || !flow.graph) continue;
        const nodes = Array.isArray(flow.graph.nodes) ? flow.graph.nodes : [];

        const triggerNodes = nodes.filter((n) => {
            const type = String(n.type || n.data?.kind || '').toLowerCase();
            return type.includes('trigger') || n.data?.triggerType || n.data?.keyword || n.data?.keywords;
        });

        for (const trigger of triggerNodes) {
            const data = trigger.data || {};
            const flowTriggerType = String(flow.trigger_type || data.triggerType || '').toLowerCase();
            const isDmFlow = flowTriggerType.includes('dm');
            if (kind === 'comment' && isDmFlow) continue;
            if (kind === 'dm' && !isDmFlow) continue;

            // Optional post/reel targeting
            const targetMediaId = data.mediaId || data.postId || null;
            if (kind === 'comment' && targetMediaId && mediaId && String(targetMediaId) !== String(mediaId)) {
                continue;
            }

            const keywords = normalizeKeywords(data);
            if (!matchesKeywordList(text, keywords, data.matchMode)) continue;

            const downstream = collectReachableNodes(flow.graph, trigger.id);
            const messages = [];
            let publicReply = String(data.publicReply || '').trim() || null;

            for (const node of downstream) {
                const nodeType = String(node.type || node.data?.kind || '').toLowerCase();
                if (nodeType.includes('public') || nodeType.includes('comment_reply')) {
                    const reply = String(node.data?.message || node.data?.text || '').trim();
                    if (reply) publicReply = reply;
                    continue;
                }
                const built = buildReplyTextFromNode(node);
                if (built) messages.push(built);
            }

            const dmMessage = messages[0] || String(data.replyMessage || '').trim();
            if (!dmMessage) continue;

            return {
                flowId: flow.id,
                keyword: keywords[0],
                dmMessage,
                publicReply,
            };
        }
    }

    return null;
}

