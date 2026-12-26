import type { ILoadOptionsFunctions, INodePropertyOptions } from 'n8n-workflow';
import { notizyApiRequest } from '../../shared/transport';

/** The accounts of every channel. */
export async function getAccounts(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
	const { data } = await notizyApiRequest<{
		data: Array<{ id: string; channel: string; name: string | null }>;
	}>(this, 'GET', '/v1/accounts');
	return data.map(({ id, channel, name }) => ({ name: `${name ?? id} (${channel})`, value: id }));
}
