import type { INodeProperties } from 'n8n-workflow';
import { getAllPages, getManyFields } from '../../../shared/getMany';
import { throwApiError } from '../../../shared/transport';
import { explainRepeatedFile, prepareDates, prepareReply, prepareTemplate } from './request';

const showForReply = { resource: ['message'], operation: ['reply'] };
const showForTemplate = { resource: ['message'], operation: ['sendTemplate'] };
const showForFile = { ...showForReply, messageType: ['audio', 'document', 'image', 'video'] };

const simpleFields = [
	'id',
	'conversation_id',
	'direction',
	'type',
	'text',
	'media_url',
	'status',
	'sent_by',
	'created_at',
];

const filterValue = '={{ $value || undefined }}';

export const messageDescription: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: {
			show: {
				resource: ['message'],
			},
		},
		options: [
			{
				name: 'Get Many',
				value: 'getAll',
				action: 'Get many messages',
				description: 'Retrieve the messages of a conversation, or of all, newest first',
				routing: {
					request: { method: 'GET', url: '/v1/messages', ignoreHttpStatusErrors: true },
					send: { paginate: true, preSend: [prepareDates] },
					operations: { pagination: getAllPages(simpleFields) },
					output: { postReceive: [throwApiError] },
				},
			},
			{
				name: 'Reply',
				value: 'reply',
				action: 'Reply in conversation',
				description: 'Send a message in an existing conversation, on any channel',
				routing: {
					request: {
						method: 'POST',
						url: '=/v1/conversations/{{ encodeURIComponent($parameter.conversationId) }}/messages',
						ignoreHttpStatusErrors: true,
					},
					send: { preSend: [prepareReply] },
					output: { postReceive: [explainRepeatedFile, throwApiError] },
				},
			},
			{
				name: 'Send Template',
				value: 'sendTemplate',
				action: 'Send template message',
				description: 'Send an approved WhatsApp template to a phone number, at any time',
				routing: {
					request: {
						method: 'POST',
						url: '/v1/whatsapp/messages',
						ignoreHttpStatusErrors: true,
					},
					send: { preSend: [prepareTemplate] },
					output: { postReceive: [throwApiError] },
				},
			},
		],
		default: 'reply',
	},

	// ----------------------------------
	//         message: reply
	// ----------------------------------
	{
		displayName: 'Conversation ID',
		name: 'conversationId',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'e.g. {{ $json.data.conversation_id }}',
		description:
			'The conversation to reply in. After a Nopini Trigger, use the <code>data.conversation_id</code> of the message.',
		hint: "WhatsApp, Messenger and Instagram only take replies within 24 hours of the contact's last message",
		displayOptions: { show: showForReply },
	},
	{
		displayName: 'Message Type',
		name: 'messageType',
		type: 'options',
		options: [
			{ name: 'Audio', value: 'audio' },
			{
				name: 'Buttons',
				value: 'buttons',
				description: 'A question with up to 3 answers to tap (WhatsApp and Telegram)',
			},
			{ name: 'Document', value: 'document' },
			{ name: 'Image', value: 'image' },
			{
				name: 'Link Button',
				value: 'linkButton',
				description: 'A text with a button that opens a link (WhatsApp and Telegram)',
			},
			{
				name: 'List',
				value: 'list',
				description: 'A menu with up to 10 options to choose from (WhatsApp and Telegram)',
			},
			{ name: 'Text', value: 'text' },
			{ name: 'Video', value: 'video' },
		],
		default: 'text',
		displayOptions: { show: showForReply },
	},
	{
		displayName: 'Text',
		name: 'text',
		type: 'string',
		typeOptions: { rows: 4 },
		required: true,
		default: '',
		placeholder: 'e.g. Hi, thanks for your message!',
		displayOptions: {
			show: { ...showForReply, messageType: ['buttons', 'linkButton', 'list', 'text'] },
		},
	},
	{
		displayName: 'Buttons',
		name: 'buttons',
		type: 'fixedCollection',
		typeOptions: { multipleValues: true, sortable: true },
		placeholder: 'Add Button',
		required: true,
		default: { button: [{ title: '' }] },
		description: 'A tap comes back as a received message with the text of the button',
		displayOptions: { show: { ...showForReply, messageType: ['buttons'] } },
		options: [
			{
				displayName: 'Button',
				name: 'button',
				values: [
					{
						displayName: 'Text',
						name: 'title',
						type: 'string',
						default: '',
						placeholder: 'e.g. Yes',
						description: 'Up to 20 characters',
					},
				],
			},
		],
	},
	{
		displayName: 'Menu Button',
		name: 'menuButton',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'e.g. See options',
		description: 'The button that opens the list, up to 20 characters',
		displayOptions: { show: { ...showForReply, messageType: ['list'] } },
	},
	{
		displayName: 'List Options',
		name: 'menuOptions',
		type: 'fixedCollection',
		typeOptions: { multipleValues: true, sortable: true },
		placeholder: 'Add List Option',
		required: true,
		default: { option: [{ title: '', description: '' }] },
		description: 'A choice comes back as a received message with the title of the option',
		displayOptions: { show: { ...showForReply, messageType: ['list'] } },
		options: [
			{
				displayName: 'Option',
				name: 'option',
				values: [
					{
						displayName: 'Title',
						name: 'title',
						type: 'string',
						default: '',
						placeholder: 'e.g. Track my order',
						description: 'Up to 24 characters',
					},
					{
						displayName: 'Description',
						name: 'description',
						type: 'string',
						default: '',
						description: 'Up to 72 characters',
					},
				],
			},
		],
	},
	{
		displayName: 'Button Text',
		name: 'linkButton',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'e.g. Pay now',
		description: 'Up to 20 characters',
		displayOptions: { show: { ...showForReply, messageType: ['linkButton'] } },
	},
	{
		displayName: 'Link',
		name: 'linkUrl',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'e.g. https://example.com/invoice/1234',
		displayOptions: { show: { ...showForReply, messageType: ['linkButton'] } },
	},
	{
		displayName: 'Options',
		name: 'interactiveOptions',
		type: 'collection',
		placeholder: 'Add option',
		default: {},
		displayOptions: { show: { ...showForReply, messageType: ['buttons', 'linkButton', 'list'] } },
		options: [
			{
				displayName: 'Footer',
				name: 'footer',
				type: 'string',
				default: '',
				description: 'Small text under the message, up to 60 characters',
			},
			{
				displayName: 'Header',
				name: 'header',
				type: 'string',
				default: '',
				description: 'Bold text above the message, up to 60 characters',
			},
		],
	},
	{
		displayName: 'File Source',
		name: 'fileSource',
		type: 'options',
		options: [
			{
				name: 'Input Data',
				value: 'binary',
				description: 'A file from an earlier node',
			},
			{
				name: 'URL',
				value: 'url',
				description: 'A public link to the file',
			},
		],
		default: 'url',
		displayOptions: { show: showForFile },
	},
	{
		displayName: 'Input Data Field Name',
		name: 'binaryPropertyName',
		type: 'string',
		required: true,
		default: 'data',
		hint: 'The name of the input field containing the file to send',
		displayOptions: { show: { ...showForFile, fileSource: ['binary'] } },
	},
	{
		displayName: 'File URL',
		name: 'mediaUrl',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'e.g. https://example.com/image.png',
		description: 'A public link to the file',
		displayOptions: { show: { ...showForFile, fileSource: ['url'] } },
	},
	{
		displayName: 'Options',
		name: 'mediaOptions',
		type: 'collection',
		placeholder: 'Add option',
		default: {},
		displayOptions: { show: { ...showForReply, messageType: ['image', 'video'] } },
		options: [
			{
				displayName: 'Caption',
				name: 'caption',
				type: 'string',
				default: '',
				description: 'Text shown under the file',
			},
		],
	},
	{
		displayName: 'Options',
		name: 'mediaOptions',
		type: 'collection',
		placeholder: 'Add option',
		default: {},
		displayOptions: { show: { ...showForReply, messageType: ['document'] } },
		options: [
			{
				displayName: 'Caption',
				name: 'caption',
				type: 'string',
				default: '',
				description: 'Text shown under the file',
			},
			{
				displayName: 'File Name',
				name: 'filename',
				type: 'string',
				default: '',
				placeholder: 'e.g. invoice.pdf',
				description: 'The name the contact sees',
			},
		],
	},

	// ----------------------------------
	//         message: sendTemplate
	// ----------------------------------
	{
		displayName: 'From',
		name: 'accountId',
		type: 'resourceLocator',
		default: { mode: 'list', value: '' },
		required: true,
		description: 'The WhatsApp number to send from',
		displayOptions: { show: showForTemplate },
		modes: [
			{
				displayName: 'From List',
				name: 'list',
				type: 'list',
				typeOptions: { searchListMethod: 'searchAccounts', searchable: true },
			},
			{
				displayName: 'By ID',
				name: 'id',
				type: 'string',
				hint: 'The account ID, as Account > Get Many returns it',
			},
		],
	},
	{
		displayName: 'To',
		name: 'to',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'e.g. 6281234567890',
		description: 'The phone number of the contact, with its country code',
		displayOptions: { show: showForTemplate },
	},
	{
		displayName: 'Template',
		name: 'template',
		type: 'resourceLocator',
		default: { mode: 'list', value: '' },
		required: true,
		description: 'An approved WhatsApp template',
		typeOptions: { loadOptionsDependsOn: ['accountId.value'] },
		displayOptions: { show: showForTemplate },
		modes: [
			{
				displayName: 'From List',
				name: 'list',
				type: 'list',
				typeOptions: { searchListMethod: 'searchTemplates', searchable: true },
			},
			{
				displayName: 'By Name and Language',
				name: 'name',
				type: 'string',
				placeholder: 'e.g. order_shipped:en_US',
			},
		],
	},
	{
		displayName: 'Template Fields',
		name: 'templateFields',
		type: 'resourceMapper',
		noDataExpression: true,
		default: { mappingMode: 'defineBelow', value: null },
		displayOptions: { show: showForTemplate },
		typeOptions: {
			loadOptionsDependsOn: ['accountId.value', 'template.value'],
			resourceMapper: {
				resourceMapperMethod: 'getTemplateFields',
				mode: 'add',
				fieldWords: { singular: 'field', plural: 'fields' },
				addAllFields: true,
				supportAutoMap: false,
			},
		},
	},

	// ----------------------------------
	//         message: getAll
	// ----------------------------------
	...getManyFields('message'),
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: { show: { resource: ['message'], operation: ['getAll'] } },
		options: [
			{
				displayName: 'Conversation ID',
				name: 'conversation_id',
				type: 'string',
				default: '',
				placeholder: 'e.g. {{ $json.data.conversation_id }}',
				routing: { send: { type: 'query', property: 'conversation_id', value: filterValue } },
			},
			{
				displayName: 'Created After',
				name: 'since',
				type: 'dateTime',
				default: '',
			},
			{
				displayName: 'Created Before',
				name: 'until',
				type: 'dateTime',
				default: '',
			},
			{
				displayName: 'Direction',
				name: 'direction',
				type: 'options',
				options: [
					{ name: 'Received', value: 'inbound' },
					{ name: 'Sent', value: 'outbound' },
				],
				default: 'inbound',
				routing: { send: { type: 'query', property: 'direction' } },
			},
		],
	},
];
