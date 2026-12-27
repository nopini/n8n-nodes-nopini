import type {
	IAuthenticateGeneric,
	ICredentialTestRequest,
	ICredentialType,
	Icon,
	INodeProperties,
} from 'n8n-workflow';

export class NopiniApi implements ICredentialType {
	name = 'nopiniApi';

	displayName = 'Nopini API';

	icon: Icon = { light: 'file:../icons/nopini.svg', dark: 'file:../icons/nopini.dark.svg' };

	documentationUrl = 'https://github.com/nopini/n8n-nodes-nopini#credentials';

	properties: INodeProperties[] = [
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			required: true,
			default: '',
			description: 'Create one in the Nopini dashboard under Settings > API & Webhooks',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				'x-api-key': '={{$credentials.apiKey}}',
			},
		},
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL: 'https://api.nopini.com',
			url: '/v1/accounts',
		},
	};
}
