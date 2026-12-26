import { NodeConnectionTypes, type INodeType, type INodeTypeDescription } from 'n8n-workflow';
import { BASE_URL } from '../shared/transport';
import { getTemplateFields } from './methods/getTemplateFields';
import {
	searchAccounts,
	searchContacts,
	searchMembers,
	searchTemplates,
} from './methods/listSearch';
import { getAccounts } from './methods/loadOptions';
import { accountDescription } from './resources/account';
import { contactDescription } from './resources/contact';
import { conversationDescription } from './resources/conversation';
import { messageDescription } from './resources/message';

export class Notizy implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Notizy',
		name: 'notizy',
		icon: { light: 'file:../../icons/notizy.svg', dark: 'file:../../icons/notizy.dark.svg' },
		group: ['output'],
		version: 1,
		subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
		description: 'Work with your Notizy customer messaging inbox',
		defaults: {
			name: 'Notizy',
		},
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [
			{
				name: 'notizyApi',
				required: true,
			},
		],
		requestDefaults: {
			baseURL: BASE_URL,
			headers: {
				Accept: 'application/json',
				'Content-Type': 'application/json',
			},
		},
		properties: [
			{
				displayName: 'Resource',
				name: 'resource',
				type: 'options',
				noDataExpression: true,
				options: [
					{
						name: 'Account',
						value: 'account',
					},
					{
						name: 'Contact',
						value: 'contact',
					},
					{
						name: 'Conversation',
						value: 'conversation',
					},
					{
						name: 'Message',
						value: 'message',
					},
				],
				default: 'account',
			},
			...accountDescription,
			...contactDescription,
			...conversationDescription,
			...messageDescription,
		],
	};

	methods = {
		listSearch: { searchAccounts, searchContacts, searchMembers, searchTemplates },
		loadOptions: { getAccounts },
		resourceMapping: { getTemplateFields },
	};
}
