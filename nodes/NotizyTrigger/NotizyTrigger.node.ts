import {
	NodeApiError,
	NodeConnectionTypes,
	type IDataObject,
	type IHookFunctions,
	type IHttpRequestMethods,
	type INodeType,
	type INodeTypeDescription,
	type IWebhookFunctions,
	type IWebhookResponseData,
	type JsonObject,
} from 'n8n-workflow';
import { isValidSignature } from './signature';

interface NotizyWebhook {
	id: string;
	url: string;
	events: string[];
	active: boolean;
	secret: string;
}

async function webhooksRequest<T>(
	context: IHookFunctions,
	method: IHttpRequestMethods,
	path = '',
	body?: IDataObject,
): Promise<T> {
	try {
		return (await context.helpers.httpRequestWithAuthentication.call(context, 'notizyApi', {
			method,
			url: `https://api.notizy.id/v1/webhooks${path}`,
			body,
			json: true,
		})) as T;
	} catch (error) {
		throw new NodeApiError(context.getNode(), error as JsonObject);
	}
}

/** This node's webhooks in Notizy: n8n gives every trigger its own URL. */
async function findOwnWebhooks(context: IHookFunctions): Promise<NotizyWebhook[]> {
	const url = context.getNodeWebhookUrl('default');
	const { data } = await webhooksRequest<{ data: NotizyWebhook[] }>(context, 'GET');
	return data.filter((webhook) => webhook.url === url);
}

async function deleteOwnWebhooks(context: IHookFunctions): Promise<void> {
	for (const { id } of await findOwnWebhooks(context)) {
		await webhooksRequest(context, 'DELETE', `/${encodeURIComponent(id)}`);
	}
	delete context.getWorkflowStaticData('node').webhookSecret;
}

export class NotizyTrigger implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Notizy Trigger',
		name: 'notizyTrigger',
		icon: { light: 'file:../../icons/notizy.svg', dark: 'file:../../icons/notizy.dark.svg' },
		group: ['trigger'],
		version: 1,
		subtitle: '={{$parameter["events"].join(", ")}}',
		description: 'Starts the workflow when something happens in Notizy, such as a new message',
		defaults: {
			name: 'Notizy Trigger',
		},
		inputs: [],
		outputs: [NodeConnectionTypes.Main],
		credentials: [
			{
				name: 'notizyApi',
				required: true,
			},
		],
		webhooks: [
			{
				name: 'default',
				httpMethod: 'POST',
				responseMode: 'onReceived',
				path: 'webhook',
			},
		],
		properties: [
			{
				displayName: 'Events',
				name: 'events',
				type: 'multiOptions',
				required: true,
				default: ['message.received'],
				description: 'The events that start the workflow',
				options: [
					{
						name: 'Broadcast Completed',
						value: 'broadcast.completed',
						description: 'A broadcast was sent to all its recipients',
					},
					{
						name: 'Call Ended',
						value: 'call.ended',
						description: 'A call ended or was never answered',
					},
					{
						name: 'Call Started',
						value: 'call.started',
						description: 'A call started ringing',
					},
					{
						name: 'Contact Created',
						value: 'contact.created',
						description: 'A contact was added',
					},
					{
						name: 'Contact Deleted',
						value: 'contact.deleted',
						description: 'A contact was deleted',
					},
					{
						name: 'Contact Updated',
						value: 'contact.updated',
						description: 'A contact was changed, including its tags',
					},
					{
						name: 'Conversation AI Disabled',
						value: 'conversation.ai_disabled',
						description: 'The AI agent stopped answering a conversation',
					},
					{
						name: 'Conversation AI Enabled',
						value: 'conversation.ai_enabled',
						description: 'The AI agent started answering a conversation',
					},
					{
						name: 'Conversation Assigned',
						value: 'conversation.assigned',
						description: 'A conversation was assigned to a team member',
					},
					{
						name: 'Conversation Reopened',
						value: 'conversation.reopened',
						description: 'A resolved conversation was opened again',
					},
					{
						name: 'Conversation Resolved',
						value: 'conversation.resolved',
						description: 'A conversation was marked as resolved',
					},
					{
						name: 'Conversation Unassigned',
						value: 'conversation.unassigned',
						description: 'A conversation no longer has an assigned team member',
					},
					{
						name: 'Message Delivered',
						value: 'message.delivered',
						description: 'A message reached the contact',
					},
					{
						name: 'Message Failed',
						value: 'message.failed',
						description: 'A message could not be sent',
					},
					{
						name: 'Message Read',
						value: 'message.read',
						description: 'The contact read a message',
					},
					{
						name: 'Message Received',
						value: 'message.received',
						description: 'A contact sent a message, on any channel',
					},
					{
						name: 'Message Sent',
						value: 'message.sent',
						description: 'A message was sent to a contact by your team, the AI agent or the API',
					},
				],
			},
		],
	};

	webhookMethods = {
		default: {
			async checkExists(this: IHookFunctions): Promise<boolean> {
				const events = (this.getNodeParameter('events') as string[]).slice().sort().join();
				const [webhook, ...others] = await findOwnWebhooks(this);
				if (webhook?.active && !others.length && webhook.events.slice().sort().join() === events) {
					this.getWorkflowStaticData('node').webhookSecret = webhook.secret;
					return true;
				}
				// left over from other settings: create() makes the right one
				await deleteOwnWebhooks(this);
				return false;
			},

			async create(this: IHookFunctions): Promise<boolean> {
				const webhook = await webhooksRequest<NotizyWebhook>(this, 'POST', '', {
					url: this.getNodeWebhookUrl('default'),
					events: this.getNodeParameter('events') as string[],
				});
				this.getWorkflowStaticData('node').webhookSecret = webhook.secret;
				return true;
			},

			async delete(this: IHookFunctions): Promise<boolean> {
				await deleteOwnWebhooks(this);
				return true;
			},
		},
	};

	async webhook(this: IWebhookFunctions): Promise<IWebhookResponseData> {
		const valid = isValidSignature(
			this.getHeaderData()['x-notizy-signature'],
			this.getRequestObject().rawBody,
			this.getWorkflowStaticData('node').webhookSecret,
		);
		if (!valid) {
			this.getResponseObject().status(401).send('Invalid signature').end();
			return { noWebhookResponse: true };
		}

		const event = this.getBodyData();
		// "Send test" in the dashboard only checks the connection: it has no real data
		if (event.event === 'webhook.test') return { webhookResponse: 'OK' };

		return { workflowData: [this.helpers.returnJsonArray(event)] };
	}
}
