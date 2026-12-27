import assert from 'node:assert/strict';
import { test } from 'node:test';
import { interactiveContent } from '../nodes/Nopini/interactive.ts';

test('buttons, with a header and footer', () => {
	assert.deepEqual(
		interactiveContent('buttons', {
			text: 'Jadi pesan?',
			buttons: { button: [{ title: 'Ya ' }, { title: 2 }] },
			options: { header: 'Pesanan', footer: 'Toko' },
		}),
		{
			body: 'Jadi pesan?',
			action: { type: 'button', buttons: ['Ya', '2'] },
			header: { type: 'text', text: 'Pesanan' },
			footer: 'Toko',
		},
	);
});

test('a list and a link button leave out what is empty', () => {
	assert.deepEqual(
		interactiveContent('list', {
			text: 'Pilih',
			menuButton: 'Menu',
			menuOptions: {
				option: [
					{ title: 'A', description: 'a' },
					{ title: 'B', description: '' },
				],
			},
			options: { footer: '' },
		}),
		{
			body: 'Pilih',
			action: {
				type: 'list',
				button: 'Menu',
				sections: [{ rows: [{ title: 'A', description: 'a' }, { title: 'B' }] }],
			},
		},
	);
	assert.deepEqual(
		interactiveContent('linkButton', { text: 'Bayar', linkButton: 'Buka', linkUrl: 'https://x.id' })
			.action,
		{ type: 'cta_url', button: 'Buka', url: 'https://x.id' },
	);
});
