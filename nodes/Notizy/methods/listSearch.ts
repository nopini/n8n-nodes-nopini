import type { ILoadOptionsFunctions, INodeListSearchResult } from 'n8n-workflow';
import { notizyApiRequest } from '../../shared/transport';
import type { Template } from '../template';

const matching = (results: INodeListSearchResult['results'], filter = '') => ({
	results: results.filter(({ name }) => name.toLowerCase().includes(filter.toLowerCase())),
});

export async function searchAccounts(
	this: ILoadOptionsFunctions,
	filter?: string,
): Promise<INodeListSearchResult> {
	const { data } = await notizyApiRequest<{
		data: Array<{ id: string; display_name: string | null; display_phone_number: string }>;
	}>(this, 'GET', '/v1/whatsapp/accounts');
	return matching(
		data.map(({ id, display_name, display_phone_number }) => ({
			name: display_name ? `${display_name} (${display_phone_number})` : display_phone_number,
			value: id,
		})),
		filter,
	);
}

/** The approved templates the chosen account can send. */
export async function getTemplates(context: ILoadOptionsFunctions): Promise<Template[]> {
	const accountId = context.getCurrentNodeParameter('accountId', { extractValue: true });
	if (!accountId) return [];
	const { data } = await notizyApiRequest<{ data: Template[] }>(
		context,
		'GET',
		'/v1/whatsapp/templates',
		{ qs: { account_id: accountId } },
	);
	return data;
}

export async function searchTemplates(
	this: ILoadOptionsFunctions,
	filter?: string,
): Promise<INodeListSearchResult> {
	return matching(
		(await getTemplates(this)).map(({ name, language, category }) => ({
			name: `${name} (${language}, ${category.toLowerCase()})`,
			value: `${name}:${language}`,
		})),
		filter,
	);
}

export async function searchContacts(
	this: ILoadOptionsFunctions,
	filter?: string,
	cursor?: string,
): Promise<INodeListSearchResult> {
	const page = await notizyApiRequest<{
		data: Array<{ id: string; name: string | null; phone: string | null; username: string | null }>;
		next_cursor: string | null;
	}>(this, 'GET', '/v1/contacts', {
		qs: { limit: 100, ...(filter && { search: filter }), ...(cursor && { cursor }) },
	});
	return {
		results: page.data.map(({ id, name, phone, username }) => {
			const address = phone ?? username;
			return {
				name: name && address ? `${name} (${address})` : (name ?? address ?? id),
				value: id,
			};
		}),
		paginationToken: page.next_cursor ?? undefined,
	};
}

export async function searchMembers(
	this: ILoadOptionsFunctions,
	filter?: string,
): Promise<INodeListSearchResult> {
	const { data } = await notizyApiRequest<{
		data: Array<{ id: string; name: string | null; email: string; status: string }>;
	}>(this, 'GET', '/v1/members');
	return matching(
		data
			.filter(({ status }) => status === 'ACTIVE')
			.map(({ id, name, email }) => ({ name: name ? `${name} (${email})` : email, value: id })),
		filter,
	);
}
