import type { INodeProperties, INodePropertyOptions } from 'n8n-workflow';
import { getAllPages, getManyFields, simplify } from '../../../shared/getMany';
import { throwApiError } from '../../../shared/transport';
import { addTagsAndCustomFields, prepareTags, prepareUpdate, prepareUpsert } from './request';

const show = (...operation: string[]) => ({ show: { resource: ['contact'], operation } });

const contactUrl = '=/v1/contacts/{{ encodeURIComponent($parameter.contactId) }}';

const simpleFields = [
	'id',
	'name',
	'phone',
	'username',
	'email',
	'tags',
	'attributes',
	'subscribed',
	'last_inbound_at',
	'created_at',
];

const setOptOut = (opted_out: boolean): INodePropertyOptions['routing'] => ({
	request: {
		method: 'POST',
		url: `${contactUrl}/opt-out`,
		body: { opted_out },
		ignoreHttpStatusErrors: true,
	},
	output: { postReceive: [throwApiError] },
});

const contactFields: INodeProperties[] = [
	{
		displayName: 'Custom Fields',
		name: 'customFields',
		type: 'fixedCollection',
		typeOptions: { multipleValues: true },
		placeholder: 'Add Custom Field',
		default: {},
		description: 'Other custom fields of the contact stay as they are',
		options: [
			{
				displayName: 'Field',
				name: 'field',
				values: [
					{
						displayName: 'Name',
						name: 'name',
						type: 'string',
						default: '',
						placeholder: 'e.g. plan',
					},
					{
						displayName: 'Value',
						name: 'value',
						type: 'string',
						default: '',
						placeholder: 'e.g. gold',
					},
				],
			},
		],
	},
	{
		displayName: 'Email',
		name: 'email',
		type: 'string',
		placeholder: 'e.g. nathan@example.com',
		default: '',
	},
	{
		displayName: 'Name',
		name: 'name',
		type: 'string',
		placeholder: 'e.g. Nathan Smith',
		default: '',
	},
	{
		displayName: 'Tags to Add',
		name: 'tags',
		type: 'string',
		placeholder: 'e.g. customer, vip',
		default: '',
		description: 'Separate several tags with commas. The contact keeps the tags it has.',
	},
];

export const contactDescription: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['contact'] } },
		options: [
			{
				name: 'Add Tags',
				value: 'addTags',
				action: 'Add tags to contact',
				description: 'Add tags to a contact, next to the ones it has',
				routing: {
					request: { method: 'POST', url: `${contactUrl}/tags`, ignoreHttpStatusErrors: true },
					send: { preSend: [prepareTags] },
					output: { postReceive: [throwApiError] },
				},
			},
			{
				name: 'Create or Update',
				value: 'upsert',
				action: 'Create or update contact',
				description:
					'Create a new contact, or update the current one if it already exists (upsert)',
				routing: {
					request: { method: 'POST', url: '/v1/contacts', ignoreHttpStatusErrors: true },
					send: { preSend: [prepareUpsert] },
					output: { postReceive: [throwApiError, addTagsAndCustomFields] },
				},
			},
			{
				name: 'Delete',
				value: 'delete',
				action: 'Delete contact',
				description: 'Delete a contact permanently',
				routing: {
					request: { method: 'DELETE', url: contactUrl, ignoreHttpStatusErrors: true },
					output: { postReceive: [throwApiError] },
				},
			},
			{
				name: 'Get',
				value: 'get',
				action: 'Get contact',
				description: 'Retrieve a contact',
				routing: {
					request: { method: 'GET', url: contactUrl, ignoreHttpStatusErrors: true },
					output: { postReceive: [throwApiError, simplify(simpleFields)] },
				},
			},
			{
				name: 'Get Many',
				value: 'getAll',
				action: 'Get many contacts',
				description: 'Retrieve a list of contacts, or search them',
				routing: {
					request: { method: 'GET', url: '/v1/contacts', ignoreHttpStatusErrors: true },
					send: { paginate: true },
					operations: { pagination: getAllPages(simpleFields) },
					output: { postReceive: [throwApiError] },
				},
			},
			{
				name: 'Remove Tags',
				value: 'removeTags',
				action: 'Remove tags from contact',
				description: 'Remove tags from a contact',
				routing: {
					request: { method: 'POST', url: `${contactUrl}/tags`, ignoreHttpStatusErrors: true },
					send: { preSend: [prepareTags] },
					output: { postReceive: [throwApiError] },
				},
			},
			{
				name: 'Subscribe',
				value: 'subscribe',
				action: 'Subscribe contact to broadcasts',
				description: 'Let a contact receive broadcasts again',
				routing: setOptOut(false),
			},
			{
				name: 'Unsubscribe',
				value: 'unsubscribe',
				action: 'Unsubscribe contact from broadcasts',
				description: 'Stop broadcasts to a contact',
				routing: setOptOut(true),
			},
			{
				name: 'Update',
				value: 'update',
				action: 'Update contact',
				description: 'Update a contact by its ID',
				routing: {
					request: { method: 'PATCH', url: contactUrl, ignoreHttpStatusErrors: true },
					send: { preSend: [prepareUpdate] },
					output: { postReceive: [throwApiError] },
				},
			},
		],
		default: 'upsert',
	},
	{
		displayName: 'Contact',
		name: 'contactId',
		type: 'resourceLocator',
		default: { mode: 'list', value: '' },
		required: true,
		displayOptions: show(
			'addTags',
			'delete',
			'get',
			'removeTags',
			'subscribe',
			'unsubscribe',
			'update',
		),
		modes: [
			{
				displayName: 'From List',
				name: 'list',
				type: 'list',
				typeOptions: { searchListMethod: 'searchContacts', searchable: true },
			},
			{
				displayName: 'By ID',
				name: 'id',
				type: 'string',
				hint: 'The ID that Create or Update and Get Many return',
			},
		],
	},
	{
		displayName: 'Tags',
		name: 'tags',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'e.g. customer, vip',
		description: 'Separate several tags with commas',
		displayOptions: show('addTags', 'removeTags'),
	},
	{
		displayName: 'Phone',
		name: 'phone',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'e.g. 6281234567890',
		description: 'The phone number of the contact, with its country code',
		displayOptions: show('upsert'),
	},
	{
		displayName: 'Additional Fields',
		name: 'contactFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		description: 'Empty fields are left unchanged',
		displayOptions: show('upsert'),
		options: contactFields,
	},
	{
		displayName: 'Update Fields',
		name: 'contactFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		description: 'Empty fields are left unchanged',
		displayOptions: show('update'),
		options: [
			...contactFields.slice(0, 3),
			{
				displayName: 'Phone',
				name: 'phone',
				type: 'string',
				placeholder: 'e.g. 6281234567890',
				default: '',
			},
			contactFields[3],
		],
	},
	...getManyFields('contact'),
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: show('getAll'),
		options: [
			{
				displayName: 'Search',
				name: 'search',
				type: 'string',
				default: '',
				placeholder: 'e.g. Nathan',
				description: 'Part of the name, phone number or email',
				routing: {
					send: { type: 'query', property: 'search', value: '={{ $value || undefined }}' },
				},
			},
			{
				displayName: 'Subscribed',
				name: 'subscribed',
				type: 'boolean',
				default: true,
				description: 'Whether to return contacts that receive broadcasts, or those that opted out',
				routing: {
					send: { type: 'query', property: 'subscribed', value: '={{ String($value) }}' },
				},
			},
			{
				displayName: 'Tags',
				name: 'tags',
				type: 'string',
				default: '',
				placeholder: 'e.g. customer, vip',
				description: 'Contacts with any of these tags, separated by commas',
				routing: { send: { type: 'query', property: 'tags', value: '={{ $value || undefined }}' } },
			},
		],
	},
];
