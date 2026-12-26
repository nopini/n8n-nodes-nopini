import { createHash } from 'node:crypto';
import {
	NodeApiError,
	NodeOperationError,
	type IDataObject,
	type IExecuteSingleFunctions,
	type IHttpRequestOptions,
	type IN8nHttpFullResponse,
	type INodeExecutionData,
	type JsonObject,
} from 'n8n-workflow';
import { templatePayload } from '../../template';

/**
 * A retry of the same step (Retry On Fail, a timeout) must not send the message
 * twice. The body is in the key too: an AI agent can use the node several times
 * in one step to send different messages.
 */
function withIdempotencyKey(
	context: IExecuteSingleFunctions,
	options: IHttpRequestOptions,
	body: IDataObject,
): IHttpRequestOptions {
	const itemIndex = context.getItemIndex();
	const step = [
		context.getInstanceId(),
		context.getWorkflow().id,
		context.getExecutionId(),
		context.getNode().id,
		context.getWorkflowDataProxy(itemIndex).$runIndex,
		itemIndex,
		body,
	];
	const key = createHash('sha256').update(JSON.stringify(step)).digest('hex');
	return { ...options, body, headers: { ...options.headers, 'Idempotency-Key': key } };
}

export async function prepareTemplate(
	this: IExecuteSingleFunctions,
	options: IHttpRequestOptions,
): Promise<IHttpRequestOptions> {
	const fields = this.getNodeParameter('templateFields', {}) as {
		value?: IDataObject | null;
		schema?: Array<{ id: string; removed?: boolean }>;
	};
	// the form keeps values of a template chosen before: send only its own
	const known = fields.schema?.length
		? new Set(fields.schema.filter(({ removed }) => !removed).map(({ id }) => id))
		: undefined;
	const values = Object.fromEntries(
		Object.entries(fields.value ?? {}).filter(([id]) => !known || known.has(id)),
	);

	let template;
	try {
		template = templatePayload(
			this.getNodeParameter('template', '', { extractValue: true }) as string,
			values,
		);
	} catch (error) {
		throw new NodeOperationError(this.getNode(), error as Error, {
			itemIndex: this.getItemIndex(),
		});
	}
	return withIdempotencyKey(this, options, {
		type: 'template',
		account_id: this.getNodeParameter('accountId', '', { extractValue: true }) as string,
		// people write +62 812-3456-7890, the API takes digits only
		to: String(this.getNodeParameter('to')).replace(/[\s+().-]/g, ''),
		template: template as IDataObject,
	});
}

export async function prepareReply(
	this: IExecuteSingleFunctions,
	options: IHttpRequestOptions,
): Promise<IHttpRequestOptions> {
	const type = this.getNodeParameter('messageType') as string;
	const content: IDataObject =
		type === 'text'
			? { body: this.getNodeParameter('text') as string }
			: {
					url: this.getNodeParameter('mediaUrl') as string,
					...(this.getNodeParameter('mediaOptions', {}) as IDataObject),
				};
	return withIdempotencyKey(this, options, { type, [type]: content });
}

/** Shows Notizy's own reason, such as a missing variable or a closed 24-hour window. */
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
		message: body.message ?? 'Notizy could not process the request',
		description: body.errors?.map(({ field, message }) => `${field}: ${message}`).join('\n'),
		httpCode: String(response.statusCode),
		itemIndex: this.getItemIndex(),
	});
}
