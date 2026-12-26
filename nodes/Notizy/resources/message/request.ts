import { createHash } from 'node:crypto';
import {
	NodeOperationError,
	type IDataObject,
	type IExecuteSingleFunctions,
	type IHttpRequestOptions,
	type IN8nHttpFullResponse,
	type INodeExecutionData,
} from 'n8n-workflow';
import { notizyApiRequest, uploadFile } from '../../../shared/transport';
import { interactiveContent, type InteractiveForm } from '../../interactive';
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
	identity: unknown = body,
): IHttpRequestOptions {
	const itemIndex = context.getItemIndex();
	const step = [
		context.getInstanceId(),
		context.getWorkflow().id,
		context.getExecutionId(),
		context.getNode().id,
		context.getWorkflowDataProxy(itemIndex).$runIndex,
		itemIndex,
		identity,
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

const FILE_TYPES = ['audio', 'document', 'image', 'video'];

const isFileFromInput = (context: IExecuteSingleFunctions) =>
	FILE_TYPES.includes(context.getNodeParameter('messageType') as string) &&
	context.getNodeParameter('fileSource', 'url') === 'binary';

export async function prepareReply(
	this: IExecuteSingleFunctions,
	options: IHttpRequestOptions,
): Promise<IHttpRequestOptions> {
	const type = this.getNodeParameter('messageType') as string;
	if (type === 'text') {
		return withIdempotencyKey(this, options, {
			type,
			text: { body: this.getNodeParameter('text') as string },
		});
	}
	if (!FILE_TYPES.includes(type)) {
		const form = {
			text: this.getNodeParameter('text'),
			buttons: this.getNodeParameter('buttons', {}),
			menuButton: this.getNodeParameter('menuButton', ''),
			menuOptions: this.getNodeParameter('menuOptions', {}),
			linkButton: this.getNodeParameter('linkButton', ''),
			linkUrl: this.getNodeParameter('linkUrl', ''),
			options: this.getNodeParameter('interactiveOptions', {}),
		} as InteractiveForm;
		return withIdempotencyKey(this, options, {
			type: 'interactive',
			interactive: interactiveContent(type, form),
		});
	}
	const extra = Object.fromEntries(
		Object.entries(this.getNodeParameter('mediaOptions', {}) as IDataObject).filter(
			([, value]) => value,
		),
	);
	if (!isFileFromInput(this)) {
		return withIdempotencyKey(this, options, {
			type,
			[type]: { url: this.getNodeParameter('mediaUrl') as string, ...extra },
		});
	}

	const field = this.getNodeParameter('binaryPropertyName') as string;
	const { fileName, mimeType } = this.helpers.assertBinaryData(field);
	const data = await this.helpers.getBinaryDataBuffer(field);
	const conversationId = this.getNodeParameter('conversationId') as string;
	const { account_id } = await notizyApiRequest<{ account_id: string }>(
		this,
		'GET',
		`/v1/conversations/${encodeURIComponent(conversationId)}`,
	);
	const file = await uploadFile(this, account_id, { data, mimeType, name: fileName ?? 'file' });
	const content = {
		...(type === 'document' && fileName && { filename: fileName }),
		...extra,
	};
	return withIdempotencyKey(
		this,
		options,
		{ type, [type]: { ...file, ...content } },
		// every upload has a new link: the file itself tells a retry apart
		{ type, content, file: createHash('sha256').update(data).digest('hex') },
	);
}

/** A retry uploads the file again, so the API sees the same key with another link. */
export async function explainRepeatedFile(
	this: IExecuteSingleFunctions,
	items: INodeExecutionData[],
	response: IN8nHttpFullResponse,
): Promise<INodeExecutionData[]> {
	if (response.statusCode === 409 && isFileFromInput(this)) {
		throw new NodeOperationError(
			this.getNode(),
			'An earlier try of this step already sent this file',
			{
				itemIndex: this.getItemIndex(),
				description: 'The contact gets it once. It was not sent again.',
			},
		);
	}
	return items;
}

const LOCAL_DATE = /^\d{4}-\d\d-\d\d([T ]\d\d:\d\d(:\d\d(\.\d+)?)?)?$/;

/** The date picker gives no time zone: such a date is in the workflow's. */
export async function prepareDates(
	this: IExecuteSingleFunctions,
	options: IHttpRequestOptions,
): Promise<IHttpRequestOptions> {
	const filters = this.getNodeParameter('filters', {}) as Record<string, string | Date | undefined>;
	const qs: IDataObject = { ...options.qs };
	for (const name of ['since', 'until']) {
		const value = filters[name];
		if (!value) continue;
		// only a value of this exact form goes into an expression
		const date =
			typeof value === 'string' && LOCAL_DATE.test(value)
				? (this.evaluateExpression(
						`{{ DateTime.fromISO('${value.replace(' ', 'T')}').toMillis() }}`,
						this.getItemIndex(),
					) as number)
				: value;
		const time = new Date(date);
		if (Number.isNaN(time.getTime())) {
			throw new NodeOperationError(this.getNode(), `"${String(value)}" is not a date`, {
				itemIndex: this.getItemIndex(),
				description: 'Use a date such as 2026-01-31T09:00:00',
			});
		}
		qs[name] = time.toISOString();
	}
	return { ...options, qs };
}
