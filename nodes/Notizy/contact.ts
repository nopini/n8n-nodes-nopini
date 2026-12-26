export interface ContactChanges {
	name?: string;
	email?: string;
	phone?: string;
	tags?: string[];
	attributes?: Record<string, string>;
}

interface SavedContact {
	tags: string[];
	attributes: Record<string, string>;
}

export const splitTags = (tags: unknown): string[] => [
	...new Set(
		(Array.isArray(tags) ? tags : String(tags ?? '').split(','))
			.map((tag) => String(tag).trim())
			.filter(Boolean),
	),
];

const isEmpty = (value: unknown) => value === undefined || value === null || value === '';

/**
 * The fields filled in on the node. Empty ones are left out: an expression that
 * finds nothing must not erase what the contact has.
 */
export function contactChanges(fields: {
	name?: unknown;
	email?: unknown;
	phone?: unknown;
	tags?: unknown;
	customFields?: { field?: Array<{ name: string; value: unknown }> };
}): ContactChanges {
	const changes: ContactChanges = {};
	for (const key of ['name', 'email', 'phone'] as const) {
		if (!isEmpty(fields[key])) changes[key] = String(fields[key]).trim();
	}
	const tags = splitTags(fields.tags);
	if (tags.length) changes.tags = tags;
	const custom = (fields.customFields?.field ?? []).filter(
		({ name, value }) => name && !isEmpty(value),
	);
	if (custom.length) {
		changes.attributes = Object.fromEntries(
			custom.map(({ name, value }) => [name.trim(), String(value)]),
		);
	}
	return changes;
}

/**
 * The API replaces all tags and custom fields at once, so the new ones are
 * added to those the contact has. Undefined when nothing would change.
 *
 * ponytail: read, then write. A change made elsewhere in between is lost; the
 * API would need a way to add custom fields to fix that.
 */
export function mergeIntoContact(
	contact: SavedContact,
	{ tags = [], attributes = {} }: ContactChanges,
): Partial<SavedContact> | undefined {
	const newTags = tags.filter((tag) => !contact.tags.includes(tag));
	const hasNewValue = Object.entries(attributes).some(
		([name, value]) => contact.attributes[name] !== value,
	);
	if (!newTags.length && !hasNewValue) return undefined;
	return {
		...(newTags.length && { tags: [...contact.tags, ...newTags] }),
		...(hasNewValue && { attributes: { ...contact.attributes, ...attributes } }),
	};
}
