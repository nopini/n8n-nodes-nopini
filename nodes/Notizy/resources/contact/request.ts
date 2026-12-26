import type {
	DeclarativeRestApiSettings,
	IDataObject,
	IExecutePaginationFunctions,
	IExecuteSingleFunctions,
	IHttpRequestOptions,
	IN8nHttpFullResponse,
	INodeExecutionData,
} from 'n8n-workflow';
import { notizyApiRequest } from '../../../shared/transport';
import { contactChanges, mergeIntoContact, splitTags } from '../../contact';

interface Contact extends IDataObject {
	id: string;
	tags: string[];
	attributes: Record<string, string>;
}

const PAGE_SIZE = 100;

const changesOf = (context: IExecuteSingleFunctions) =>
	contactChanges(context.getNodeParameter('contactFields', {}) as object);

const contactPath = (id: string) => `/v1/contacts/${encodeURIComponent(id)}`;

export async function prepareUpsert(
	this: IExecuteSingleFunctions,
	options: IHttpRequestOptions,
): Promise<IHttpRequestOptions> {
	const { name, email } = changesOf(this);
	const phone = String(this.getNodeParameter('phone')).trim();
	return { ...options, body: { phone, name, email } };
}

/** Tags and custom fields need the saved contact, which the first request returns. */
export async function addTagsAndCustomFields(
	this: IExecuteSingleFunctions,
	items: INodeExecutionData[],
	response: IN8nHttpFullResponse,
): Promise<INodeExecutionData[]> {
	const contact = response.body as unknown as Contact;
	const changes = mergeIntoContact(contact, changesOf(this));
	if (!changes) return items;
	const json = await notizyApiRequest<Contact>(this, 'PATCH', contactPath(contact.id), {
		body: changes,
	});
	return [{ json }];
}

export async function prepareUpdate(
	this: IExecuteSingleFunctions,
	options: IHttpRequestOptions,
): Promise<IHttpRequestOptions> {
	const { name, email, phone, ...added } = changesOf(this);
	let merged: IDataObject | undefined;
	if (added.tags || added.attributes) {
		const id = this.getNodeParameter('contactId', '', { extractValue: true }) as string;
		merged = mergeIntoContact(await notizyApiRequest<Contact>(this, 'GET', contactPath(id)), added);
	}
	return { ...options, body: { name, email, phone, ...merged } };
}

export async function prepareTags(
	this: IExecuteSingleFunctions,
	options: IHttpRequestOptions,
): Promise<IHttpRequestOptions> {
	const action = this.getNodeParameter('operation') === 'addTags' ? 'add' : 'remove';
	return { ...options, body: { [action]: splitTags(this.getNodeParameter('tags')) } };
}

/** Follows `next_cursor` until the limit or the last page. */
export async function getAllPages(
	this: IExecutePaginationFunctions,
	request: DeclarativeRestApiSettings.ResultOptions,
): Promise<INodeExecutionData[]> {
	const limit = this.getNodeParameter('returnAll')
		? Infinity
		: (this.getNodeParameter('limit') as number);
	const contacts: INodeExecutionData[] = [];
	let cursor: string | null = null;
	do {
		const [page] = await this.makeRoutingRequest({
			...request,
			options: {
				...request.options,
				qs: {
					...request.options.qs,
					limit: Math.min(PAGE_SIZE, limit - contacts.length),
					...(cursor && { cursor }),
				},
			},
		});
		const { data, next_cursor } = page.json as { data: Contact[]; next_cursor: string | null };
		contacts.push(...data.map((json) => ({ json })));
		cursor = data.length ? next_cursor : null;
	} while (cursor && contacts.length < limit);
	return this.getNodeParameter('simplify') ? contacts.map(simplified) : contacts;
}

const SIMPLE_FIELDS = [
	'id',
	'name',
	'phone',
	'username',
	'email',
	'tags',
	'attributes',
	'subscribed',
	'last_inbound_at',
	'created_at',
];

const simplified = ({ json }: INodeExecutionData): INodeExecutionData => ({
	json: Object.fromEntries(SIMPLE_FIELDS.map((field) => [field, json[field]])),
});

export async function simplifyContact(
	this: IExecuteSingleFunctions,
	items: INodeExecutionData[],
): Promise<INodeExecutionData[]> {
	return this.getNodeParameter('simplify') ? items.map(simplified) : items;
}
