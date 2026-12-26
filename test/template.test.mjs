import assert from 'node:assert/strict';
import { test } from 'node:test';
import { templateFields, templatePayload } from '../nodes/Notizy/template.ts';

const ids = (template) => templateFields(template).map(({ id }) => id);

test('asks for every value the template needs', () => {
	assert.deepEqual(
		ids({
			header: { format: 'DOCUMENT' },
			body: { text: 'Hi {{1}}, order {{2}} for {{1}}' },
			buttons: [
				{ type: 'QUICK_REPLY', text: 'Thanks', variables: 0 },
				{ type: 'URL', text: 'Track', url: 'https://x.id/{{1}}', variables: 1 },
				{ type: 'COPY_CODE', text: 'Copy', variables: 0 },
			],
		}),
		['document_url', 'document_filename', 'body_1', 'body_2', 'buttonUrl_1', 'buttonCoupon_2'],
	);
	assert.deepEqual(ids({ header: { format: 'TEXT', text: 'For {{first_name}}' } }), [
		'headerText_first_name',
	]);
	assert.deepEqual(ids({ body: { text: 'No variables' } }), []);
});

test('puts every value where the API expects it', () => {
	assert.deepEqual(
		templatePayload('order_shipped:en_US', {
			document_url: 'https://x.id/a.pdf',
			document_filename: '',
			body_1: 'Budi',
			body_first_name: 12,
			buttonUrl_1: 'A1',
			buttonCoupon_2: 'HEMAT',
		}),
		{
			name: 'order_shipped',
			language: 'en_US',
			header: { type: 'document', url: 'https://x.id/a.pdf' },
			body: { 1: 'Budi', first_name: '12' },
			buttons: [{}, { url: 'A1' }, { coupon_code: 'HEMAT' }],
		},
	);
	assert.deepEqual(
		templatePayload('visit:id', { location_latitude: 0, location_longitude: '106.8' }).header,
		{ type: 'location', latitude: 0, longitude: 106.8 },
	);
	assert.deepEqual(templatePayload('hello:id', {}), { name: 'hello', language: 'id' });
	assert.throws(() => templatePayload('hello', {}), /name:language/);
});
