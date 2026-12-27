import type { ILoadOptionsFunctions, ResourceMapperFields } from 'n8n-workflow';
import { templateFields } from '../template';
import { getTemplates } from './listSearch';

export async function getTemplateFields(
	this: ILoadOptionsFunctions,
): Promise<ResourceMapperFields> {
	const chosen = this.getCurrentNodeParameter('template', { extractValue: true });
	const template = (await getTemplates(this)).find(
		({ name, language }) => `${name}:${language}` === chosen,
	);
	if (!template) return { fields: [], emptyFieldsNotice: 'Choose an approved template first' };
	return {
		fields: templateFields(template).map((field) => ({
			...field,
			display: true,
			defaultMatch: false,
			canBeUsedToMatch: false,
		})),
		emptyFieldsNotice: 'This template has nothing to fill in',
	};
}
