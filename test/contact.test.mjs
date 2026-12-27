import assert from 'node:assert/strict';
import { test } from 'node:test';
import { contactChanges, mergeIntoContact, splitTags } from '../nodes/Nopini/contact.ts';

const contact = { tags: ['vip'], attributes: { plan: 'gold', city: 'Solo' } };

test('empty fields never erase what a contact has', () => {
	assert.deepEqual(
		contactChanges({
			name: '',
			email: null,
			phone: 62812,
			tags: ' , ',
			customFields: { field: [{ name: 'plan', value: '' }] },
		}),
		{ phone: '62812' },
	);
	assert.deepEqual(contactChanges({}), {});
});

test('new tags and custom fields are added to the old ones', () => {
	const changes = contactChanges({
		tags: 'vip, baru,baru',
		customFields: { field: [{ name: 'plan', value: 'silver' }] },
	});
	assert.deepEqual(mergeIntoContact(contact, changes), {
		tags: ['vip', 'baru'],
		attributes: { plan: 'silver', city: 'Solo' },
	});
	assert.equal(
		mergeIntoContact(contact, { tags: ['vip'], attributes: { city: 'Solo' } }),
		undefined,
	);
	assert.deepEqual(mergeIntoContact(contact, { tags: ['a'] }), { tags: ['vip', 'a'] });
});

test('tags come as text or as a list', () => {
	assert.deepEqual(splitTags('a, b ,,a'), ['a', 'b']);
	assert.deepEqual(splitTags(['a', ' b']), ['a', 'b']);
});
