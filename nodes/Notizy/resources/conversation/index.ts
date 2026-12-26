import type { IDataObject, INodeProperties, INodePropertyOptions } from 'n8n-workflow';
import { getAllPages, getManyFields, simplify } from '../../../shared/getMany';
import { throwApiError } from '../../../shared/transport';

const show = (...operation: string[]) => ({ show: { resource: ['conversation'], operation } });

const conversationUrl = '=/v1/conversations/{{ encodeURIComponent($parameter.conversationId) }}';

const simpleFields = [
	'id',
	'channel',
	'account_id',
	'contact',
	'status',
	'ai_enabled',
	'assigned_to',
	'created_at',
];

/** The API answers each of these with the conversation as it is after the change. */
const change = (path: string, body?: IDataObject): INodePropertyOptions['routing'] => ({
	request: {
		method: 'POST',
		url: `${conversationUrl}/${path}`,
		body,
		ignoreHttpStatusErrors: true,
	},
	output: { postReceive: [throwApiError] },
});

export const conversationDescription: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['conversation'] } },
		options: [
			{
				name: 'Add Note',
				value: 'addNote',
				action: 'Add note to conversation',
				description: 'Add an internal note that only your team sees',
				routing: change('notes'),
			},
			{
				name: 'Assign',
				value: 'assign',
				action: 'Assign conversation',
				description: 'Hand a conversation to a team member. They are notified and the AI stops.',
				routing: change('assign'),
			},
			{
				name: 'Disable AI',
				value: 'disableAi',
				action: 'Disable AI in conversation',
				description: 'Stop the AI from answering and hand the conversation to your team',
				routing: change('ai', { enabled: false }),
			},
			{
				name: 'Enable AI',
				value: 'enableAi',
				action: 'Enable AI in conversation',
				description: 'Give the conversation back to the AI',
				routing: change('ai', { enabled: true }),
			},
			{
				name: 'Get',
				value: 'get',
				action: 'Get conversation',
				description: 'Retrieve a conversation: its contact, status and who handles it',
				routing: {
					request: { method: 'GET', url: conversationUrl, ignoreHttpStatusErrors: true },
					output: { postReceive: [throwApiError, simplify(simpleFields)] },
				},
			},
			{
				name: 'Get Many',
				value: 'getAll',
				action: 'Get many conversations',
				description: 'Retrieve a list of conversations, newest first',
				routing: {
					request: { method: 'GET', url: '/v1/conversations', ignoreHttpStatusErrors: true },
					send: { paginate: true },
					operations: { pagination: getAllPages(simpleFields) },
					output: { postReceive: [throwApiError] },
				},
			},
			{
				name: 'Reopen',
				value: 'reopen',
				action: 'Reopen conversation',
				description: 'Open a resolved conversation again',
				routing: change('reopen'),
			},
			{
				name: 'Resolve',
				value: 'resolve',
				action: 'Resolve conversation',
				description: 'Close a conversation. A new message from the contact reopens it.',
				routing: change('resolve'),
			},
			{
				name: 'Unassign',
				value: 'unassign',
				action: 'Unassign conversation',
				description: 'Take a conversation away from its team member',
				routing: change('assign', { user_id: null }),
			},
		],
		default: 'get',
	},
	{
		displayName: 'Conversation ID',
		name: 'conversationId',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'e.g. {{ $json.data.conversation_id }}',
		description:
			'After a Notizy Trigger, use the <code>data.conversation_id</code> of the message. Message operations return it as <code>conversation_id</code>.',
		displayOptions: show(
			'addNote',
			'assign',
			'disableAi',
			'enableAi',
			'get',
			'reopen',
			'resolve',
			'unassign',
		),
	},
	{
		displayName: 'Note',
		name: 'note',
		type: 'string',
		typeOptions: { rows: 4 },
		required: true,
		default: '',
		placeholder: 'e.g. Asked for a refund of order 1234',
		displayOptions: show('addNote'),
		routing: { send: { type: 'body', property: 'content' } },
	},
	{
		displayName: 'Assign To',
		name: 'userId',
		type: 'resourceLocator',
		default: { mode: 'list', value: '' },
		required: true,
		description: 'A team member who can work on the account of this conversation',
		displayOptions: show('assign'),
		modes: [
			{
				displayName: 'From List',
				name: 'list',
				type: 'list',
				typeOptions: { searchListMethod: 'searchMembers', searchable: true },
			},
			{
				displayName: 'By ID',
				name: 'id',
				type: 'string',
				hint: 'The ID of the team member',
			},
		],
		routing: { send: { type: 'body', property: 'user_id' } },
	},
	...getManyFields('conversation'),
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: show('getAll'),
		options: [
			{
				displayName: 'Account Name or ID',
				name: 'account_id',
				type: 'options',
				typeOptions: { loadOptionsMethod: 'getAccounts' },
				default: '',
				description:
					'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
				routing: {
					send: { type: 'query', property: 'account_id', value: '={{ $value || undefined }}' },
				},
			},
			{
				displayName: 'Contact ID',
				name: 'contact_id',
				type: 'string',
				default: '',
				description: 'The ID that the Contact operations return',
				routing: {
					send: { type: 'query', property: 'contact_id', value: '={{ $value || undefined }}' },
				},
			},
			{
				displayName: 'Status',
				name: 'status',
				type: 'options',
				options: [
					{
						name: 'Assigned',
						value: 'ASSIGNED',
						description: 'With a team member',
					},
					{
						name: 'Resolved',
						value: 'RESOLVED',
						description: 'Closed',
					},
					{
						name: 'Unassigned',
						value: 'UNASSIGNED',
						description: 'With the AI, or waiting for a team member',
					},
				],
				default: 'UNASSIGNED',
				routing: { send: { type: 'query', property: 'status' } },
			},
		],
	},
];
