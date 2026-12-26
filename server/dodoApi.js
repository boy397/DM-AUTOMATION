import crypto from 'crypto';

function getDodoBaseUrl(environment = 'live_mode') {
    return environment === 'test_mode'
        ? 'https://test.dodopayments.com'
        : 'https://live.dodopayments.com';
}

async function dodoRequest(method, path, { apiKey, environment = 'live_mode', body = null } = {}) {
    const headers = {
        Authorization: `Bearer ${apiKey}`,
    };
    if (body !== null) {
        headers['Content-Type'] = 'application/json';
    }

    const response = await fetch(`${getDodoBaseUrl(environment)}${path}`, {
        method,
        headers,
        body: body !== null ? JSON.stringify(body) : undefined,
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
        const message = data?.message || data?.error?.message || `Dodo Payments API error (${response.status})`;
        const err = new Error(message);
        err.statusCode = response.status;
        err.dodoError = data;
        throw err;
    }

    return data;
}

/**
 * Creates a Dodo Payments Checkout Session for an international USD Pro subscription.
 */
export async function createDodoCheckoutSession({
    apiKey,
    environment = 'live_mode',
    productId,
    userId,
    email,
    name = '',
    billingCycle = 'monthly',
    discountCode = '',
    returnUrl,
}) {
    const payload = {
        product_cart: [{ product_id: productId, quantity: 1 }],
        return_url: returnUrl,
        metadata: {
            user_id: userId,
            plan: 'pro',
            currency: 'USD',
            billing_cycle: billingCycle,
            intro_offer: discountCode ? 'true' : 'false',
        },
    };

    if (email) {
        payload.customer = {
            email,
            ...(name ? { name } : {}),
        };
    }
    if (discountCode) {
        payload.discount_code = discountCode;
    }

    return dodoRequest('POST', '/checkouts', { apiKey, environment, body: payload });
}

/**
 * Retrieves a Dodo Payments Checkout Session by session ID.
 */
export async function fetchDodoCheckoutSession({ apiKey, environment = 'live_mode', sessionId }) {
    return dodoRequest('GET', `/checkouts/${encodeURIComponent(sessionId)}`, { apiKey, environment });
}

/**
 * Cancels a Dodo Payments subscription.
 */
export async function cancelDodoSubscription({ apiKey, environment = 'live_mode', subscriptionId }) {
    return dodoRequest('PATCH', `/subscriptions/${encodeURIComponent(subscriptionId)}`, {
        apiKey,
        environment,
        body: { status: 'cancelled' },
    });
}

/**
 * Updates a Dodo Payments recurring product price (amount in USD, converted to cents).
 */
export async function updateDodoProductPrice({
    apiKey,
    environment = 'live_mode',
    productId,
    usdAmount,
    billingCycle = 'monthly',
}) {
    if (!apiKey || !productId) {
        return { synced: false, skipped: true, reason: 'Missing Dodo API key or product ID' };
    }
    const priceCents = Math.round(Number(usdAmount) * 100);
    if (!Number.isFinite(priceCents) || priceCents <= 0) {
        throw new Error('Invalid USD amount for Dodo product');
    }

    const isAnnual = billingCycle === 'annual';
    const body = {
        price: {
            type: 'recurring_price',
            currency: 'USD',
            price: priceCents,
            discount: 0,
            purchasing_power_parity: false,
            payment_frequency_count: 1,
            payment_frequency_interval: isAnnual ? 'Year' : 'Month',
            subscription_period_count: 1,
            subscription_period_interval: isAnnual ? 'Year' : 'Month',
        },
    };

    const data = await dodoRequest('PATCH', `/products/${encodeURIComponent(productId)}`, {
        apiKey,
        environment,
        body,
    });
    return { synced: true, product: data };
}

/**
 * Verifies Dodo Payments' Standard Webhooks signature (`webhook-id`,
 * `webhook-timestamp`, `webhook-signature`) using timing-safe HMAC-SHA256.
 */
export function verifyDodoWebhookSignature(rawBody, headers = {}, webhookKey, toleranceSeconds = 300) {
    if (!rawBody || !webhookKey) return false;

    const webhookId = headers['webhook-id'] || headers['Webhook-Id'];
    const webhookTimestamp = headers['webhook-timestamp'] || headers['Webhook-Timestamp'];
    const webhookSignature = headers['webhook-signature'] || headers['Webhook-Signature'];

    if (!webhookId || !webhookTimestamp || !webhookSignature) return false;

    const ageSeconds = Math.abs(Math.floor(Date.now() / 1000) - Number(webhookTimestamp));
    if (!Number.isFinite(ageSeconds) || ageSeconds > toleranceSeconds) return false;

    const rawSecret = String(webhookKey).startsWith('whsec_')
        ? String(webhookKey).slice('whsec_'.length)
        : String(webhookKey);

    let keyBytes;
    try {
        keyBytes = Buffer.from(rawSecret, 'base64');
    } catch {
        return false;
    }

    const payload = Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : String(rawBody);
    const signedContent = `${webhookId}.${webhookTimestamp}.${payload}`;
    const expectedBase64 = crypto.createHmac('sha256', keyBytes).update(signedContent).digest('base64');
    const expectedBuffer = Buffer.from(expectedBase64);

    // Header format: "v1,<base64sig> v1,<base64sig2>"
    const signatures = String(webhookSignature)
        .split(' ')
        .map((entry) => entry.trim())
        .filter((entry) => entry.startsWith('v1,'))
        .map((entry) => entry.slice(3));

    if (signatures.length === 0) return false;

    return signatures.some((sig) => {
        const sigBuffer = Buffer.from(sig);
        return sigBuffer.length === expectedBuffer.length && crypto.timingSafeEqual(sigBuffer, expectedBuffer);
    });
}

