import {
	NodeApiError,
	type IDataObject,
	type IExecuteSingleFunctions,
	type IHookFunctions,
	type IHttpRequestMethods,
	type ILoadOptionsFunctions,
	type IN8nHttpFullResponse,
	type INodeExecutionData,
	type JsonObject,
} from 'n8n-workflow';

export const BASE_URL = 'https://api.nopini.com';

export async function nopiniApiRequest<T>(
	context: IHookFunctions | ILoadOptionsFunctions | IExecuteSingleFunctions,
	method: IHttpRequestMethods,
	path: string,
	{ body, qs }: { body?: IDataObject | FormData; qs?: IDataObject } = {},
): Promise<T> {
	try {
		return (await context.helpers.httpRequestWithAuthentication.call(context, 'nopiniApi', {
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

/** Puts a file on Nopini's public file storage, to send it by link. */
export async function uploadFile(
	context: IExecuteSingleFunctions,
	accountId: string,
	file: { data: Buffer; name: string; mimeType: string },
): Promise<{ url: string; media_id?: string }> {
	const body = new FormData();
	body.append('account_id', accountId);
	body.append('file', new Blob([file.data], { type: file.mimeType }), file.name);
	return await nopiniApiRequest(context, 'POST', '/v1/media', { body });
}

/** Shows Nopini's own reason, such as a missing variable or a closed 24-hour window. */
export async function throwApiError(
	this: IExecuteSingleFunctions,
	items: INodeExecutionData[],
	response: IN8nHttpFullResponse,
): Promise<INodeExecutionData[]> {
	if (response.statusCode < 400) return items;
	const body = (response.body ?? {}) as {
		message?: string;
		errors?: Array<{ field: string; message: string }>;
	};
	throw new NodeApiError(this.getNode(), body as JsonObject, {
		message: body.message ?? 'Nopini could not process the request',
		description: body.errors?.map(({ field, message }) => `${field}: ${message}`).join('\n'),
		httpCode: String(response.statusCode),
		itemIndex: this.getItemIndex(),
	});
}
