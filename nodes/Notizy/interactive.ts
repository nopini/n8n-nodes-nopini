export interface InteractiveForm {
	text: unknown;
	buttons?: { button?: Array<{ title: unknown }> };
	menuButton?: unknown;
	menuOptions?: { option?: Array<{ title: unknown; description?: unknown }> };
	linkButton?: unknown;
	linkUrl?: unknown;
	options?: { header?: unknown; footer?: unknown };
}

const text = (value: unknown) => String(value ?? '').trim();

function action(type: string, form: InteractiveForm) {
	if (type === 'buttons') {
		return { type: 'button', buttons: (form.buttons?.button ?? []).map((b) => text(b.title)) };
	}
	if (type === 'linkButton') {
		return { type: 'cta_url', button: text(form.linkButton), url: text(form.linkUrl) };
	}
	const rows = (form.menuOptions?.option ?? []).map(({ title, description }) => ({
		title: text(title),
		...(text(description) && { description: text(description) }),
	}));
	return { type: 'list', button: text(form.menuButton), sections: [{ rows }] };
}

/** What the API takes for buttons, a list of options, or a button that opens a link. */
export function interactiveContent(type: string, form: InteractiveForm) {
	const header = text(form.options?.header);
	const footer = text(form.options?.footer);
	return {
		body: text(form.text),
		action: action(type, form),
		...(header && { header: { type: 'text', text: header } }),
		...(footer && { footer }),
	};
}
