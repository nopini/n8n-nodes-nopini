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
