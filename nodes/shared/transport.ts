import {
	NodeApiError,
	type IDataObject,
	type IHookFunctions,
	type IHttpRequestMethods,
	type ILoadOptionsFunctions,
	type JsonObject,
} from 'n8n-workflow';

export const BASE_URL = 'https://api.notizy.id';

export async function notizyApiRequest<T>(
	context: IHookFunctions | ILoadOptionsFunctions,
	method: IHttpRequestMethods,
	path: string,
	{ body, qs }: { body?: IDataObject; qs?: IDataObject } = {},
): Promise<T> {
	try {
		return (await context.helpers.httpRequestWithAuthentication.call(context, 'notizyApi', {
			method,
			url: `${BASE_URL}${path}`,
			body,
			qs,
			json: true,
		})) as T;
	} catch (error) {
		throw new NodeApiError(context.getNode(), error as JsonObject);
	}
}
