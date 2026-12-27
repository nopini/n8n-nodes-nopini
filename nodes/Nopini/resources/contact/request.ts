import type {
	IDataObject,
	IExecuteSingleFunctions,
	IHttpRequestOptions,
	IN8nHttpFullResponse,
	INodeExecutionData,
} from 'n8n-workflow';
import { nopiniApiRequest } from '../../../shared/transport';
import { contactChanges, mergeIntoContact, splitTags } from '../../contact';

interface Contact extends IDataObject {
	id: string;
	tags: string[];
	attributes: Record<string, string>;
}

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
	const json = await nopiniApiRequest<Contact>(this, 'PATCH', contactPath(contact.id), {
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
		merged = mergeIntoContact(await nopiniApiRequest<Contact>(this, 'GET', contactPath(id)), added);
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
