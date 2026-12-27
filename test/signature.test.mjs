import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { test } from 'node:test';
import { isValidSignature, signatureHeader } from '../nodes/NopiniTrigger/signature.ts';

const secret = 'whsec_test';
const body = '{"event":"message.received","data":{"text":"Halo 👋"}}';
const now = 1_800_000_000;
const sign = (t, b = body, s = secret) =>
	`t=${t},v1=${createHmac('sha256', s).update(`${t}.${b}`).digest('hex')}`;

test('accepts a request signed by Nopini', () => {
	assert.equal(isValidSignature(sign(now), Buffer.from(body), secret, now), true);
	assert.equal(isValidSignature(sign(now - 299), body, secret, now), true);
});

test('reads the new header, or the old one when it comes alone', () => {
	assert.equal(signatureHeader({ 'x-nopini-signature': 'new', 'x-notizy-signature': 'old' }), 'new');
	assert.equal(signatureHeader({ 'x-notizy-signature': 'old' }), 'old');
	assert.equal(signatureHeader({}), undefined);
});

test('rejects anything else', () => {
	assert.equal(isValidSignature(sign(now), body + ' ', secret, now), false, 'changed body');
	assert.equal(
		isValidSignature(sign(now, body, 'other'), body, secret, now),
		false,
		'other secret',
	);
	assert.equal(isValidSignature(sign(now - 301), body, secret, now), false, 'too old');
	assert.equal(isValidSignature(undefined, body, secret, now), false, 'no header');
	assert.equal(isValidSignature('t=1,v1=zz', body, secret, now), false, 'malformed header');
	assert.equal(isValidSignature(sign(now), undefined, secret, now), false, 'no body');
	assert.equal(isValidSignature(sign(now, body, ''), body, undefined, now), false, 'no secret');
});
