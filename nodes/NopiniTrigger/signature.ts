import { createHmac, timingSafeEqual } from 'node:crypto';

const MAX_AGE_SECONDS = 300;

/** The old header carries the same signature, from before Notizy became Nopini. */
export function signatureHeader(headers: object): unknown {
	const all = headers as Record<string, unknown>;
	return all['x-nopini-signature'] ?? all['x-notizy-signature'];
}

/**
 * Checks the `X-Nopini-Signature` header: `t=<unix seconds>,v1=<hex>`, where the
 * hex is the HMAC-SHA256 of `<t>.<raw body>` with the webhook's secret.
 */
export function isValidSignature(
	header: unknown,
	rawBody: Buffer | string | undefined,
	secret: unknown,
	nowSeconds = Date.now() / 1000,
): boolean {
	if (typeof header !== 'string' || typeof secret !== 'string' || !secret || !rawBody) return false;

	const match = /^t=(\d+),v1=([0-9a-f]{64})$/.exec(header);
	if (!match) return false;
	const [, timestamp, signature] = match;
	if (Math.abs(nowSeconds - Number(timestamp)) > MAX_AGE_SECONDS) return false;

	const expected = createHmac('sha256', secret).update(`${timestamp}.`).update(rawBody).digest();
	return timingSafeEqual(expected, Buffer.from(signature, 'hex'));
}
