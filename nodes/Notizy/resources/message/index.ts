import type { INodeProperties } from 'n8n-workflow';
import { throwApiError } from '../../../shared/transport';
import { prepareReply, prepareTemplate } from './request';

const showForReply = { resource: ['message'], operation: ['reply'] };
const showForTemplate = { resource: ['message'], operation: ['sendTemplate'] };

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
					output: { postReceive: [throwApiError] },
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
			'The conversation to reply in. After a Notizy Trigger, use the <code>data.conversation_id</code> of the message.',
		hint: "WhatsApp, Messenger and Instagram only take replies within 24 hours of the contact's last message",
		displayOptions: { show: showForReply },
	},
	{
		displayName: 'Message Type',
		name: 'messageType',
		type: 'options',
		options: [
			{ name: 'Audio', value: 'audio' },
			{ name: 'Document', value: 'document' },
			{ name: 'Image', value: 'image' },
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
		displayOptions: { show: { ...showForReply, messageType: ['text'] } },
	},
	{
		displayName: 'File URL',
		name: 'mediaUrl',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'e.g. https://example.com/image.png',
		description: 'A public link to the file',
		displayOptions: {
			show: { ...showForReply, messageType: ['audio', 'document', 'image', 'video'] },
		},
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
];
