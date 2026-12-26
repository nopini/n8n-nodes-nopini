/**
 * Between a template and the form that fills it in. The form is flat, so a
 * field's id says where its value goes: `body_name`, `headerText_1`,
 * `image_url`, `location_latitude`, `buttonUrl_0`, `buttonCoupon_1`.
 */

export interface Template {
	name: string;
	language: string;
	category: string;
	header?: { format: string; text?: string };
	body?: { text: string };
	buttons?: Array<{ type: string; text: string; url?: string; variables: number }>;
}

export interface TemplateField {
	id: string;
	displayName: string;
	required: boolean;
	type: 'string' | 'number';
}

const variablesOf = (text = '') => [
	...new Set([...text.matchAll(/\{\{([^{}]*)\}\}/g)].map((match) => match[1].trim())),
];

export function templateFields({ header, body, buttons = [] }: Template): TemplateField[] {
	const fields: TemplateField[] = [];
	const add = (
		id: string,
		displayName: string,
		required = true,
		type: TemplateField['type'] = 'string',
	) => fields.push({ id, displayName, required, type });

	const format = header?.format.toLowerCase();
	if (format === 'text') {
		for (const name of variablesOf(header?.text)) add(`headerText_${name}`, `Header {{${name}}}`);
	} else if (format === 'image' || format === 'video' || format === 'document') {
		add(`${format}_url`, `Header ${format} URL`);
		if (format === 'document') add('document_filename', 'Header document file name', false);
	} else if (format === 'location') {
		add('location_latitude', 'Header latitude', true, 'number');
		add('location_longitude', 'Header longitude', true, 'number');
		add('location_name', 'Header place name', false);
		add('location_address', 'Header address', false);
	}

	for (const name of variablesOf(body?.text)) add(`body_${name}`, `Body {{${name}}}`);

	buttons.forEach((button, i) => {
		if (button.type === 'COPY_CODE') add(`buttonCoupon_${i}`, 'Coupon code');
		else if (button.variables > 0) add(`buttonUrl_${i}`, `${button.text} link {{1}}`);
	});
	return fields;
}

/** The `template` of POST /v1/whatsapp/messages. */
export function templatePayload(
	template: string,
	values: Record<string, unknown>,
): Record<string, unknown> {
	const separator = template.lastIndexOf(':');
	const name = template.slice(0, separator).trim();
	const language = template.slice(separator + 1).trim();
	if (separator < 1 || !language) {
		throw new Error('Write the template as name:language, for example order_shipped:en_US');
	}

	const groups: Record<string, Record<string, string>> = {};
	for (const [id, value] of Object.entries(values)) {
		if (value === null || value === undefined || value === '') continue;
		const at = id.indexOf('_');
		(groups[id.slice(0, at)] ??= {})[id.slice(at + 1)] = String(value);
	}
	const { headerText, image, video, document, location, body, buttonUrl, buttonCoupon } = groups;

	let header: Record<string, unknown> | undefined;
	if (headerText) header = { type: 'text', values: headerText };
	else if (image) header = { type: 'image', ...image };
	else if (video) header = { type: 'video', ...video };
	else if (document) header = { type: 'document', ...document };
	else if (location) {
		header = {
			type: 'location',
			...location,
			latitude: Number(location.latitude),
			longitude: Number(location.longitude),
		};
	}

	// one entry per button of the template, up to the last one with a value
	const buttons: Array<Record<string, string>> = [];
	const setButton = (index: string, value: Record<string, string>) => {
		while (buttons.length <= Number(index)) buttons.push({});
		buttons[Number(index)] = value;
	};
	for (const [i, url] of Object.entries(buttonUrl ?? {})) setButton(i, { url });
	for (const [i, code] of Object.entries(buttonCoupon ?? {})) setButton(i, { coupon_code: code });

	return {
		name,
		language,
		...(header && { header }),
		...(body && { body }),
		...(buttons.length && { buttons }),
	};
}
