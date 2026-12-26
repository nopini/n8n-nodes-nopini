import type {
	DeclarativeRestApiSettings,
	IDataObject,
	IExecutePaginationFunctions,
	IExecuteSingleFunctions,
	INodeExecutionData,
	INodeProperties,
} from 'n8n-workflow';

const PAGE_SIZE = 100;

const pick = ({ json }: INodeExecutionData, fields: string[]): INodeExecutionData => ({
	json: Object.fromEntries(
		fields.filter((field) => json[field] !== undefined).map((field) => [field, json[field]]),
	),
});

/** Keeps only `fields` while Simplify is on. */
export const simplify = (fields: string[]) =>
	async function (
		this: IExecuteSingleFunctions,
		items: INodeExecutionData[],
	): Promise<INodeExecutionData[]> {
		return this.getNodeParameter('simplify') ? items.map((item) => pick(item, fields)) : items;
	};

/** Follows `next_cursor` until the limit or the last page. */
export const getAllPages = (fields: string[]) =>
	async function (
		this: IExecutePaginationFunctions,
		request: DeclarativeRestApiSettings.ResultOptions,
	): Promise<INodeExecutionData[]> {
		const limit = this.getNodeParameter('returnAll')
			? Infinity
			: (this.getNodeParameter('limit') as number);
		const items: INodeExecutionData[] = [];
		let cursor: string | null = null;
		do {
			const [page] = await this.makeRoutingRequest({
				...request,
				options: {
					...request.options,
					qs: {
						...request.options.qs,
						limit: Math.min(PAGE_SIZE, limit - items.length),
						...(cursor && { cursor }),
					},
				},
			});
			const { data, next_cursor } = page.json as {
				data: IDataObject[];
				next_cursor: string | null;
			};
			items.push(...data.map((json) => ({ json })));
			cursor = data.length ? next_cursor : null;
		} while (cursor && items.length < limit);
		return this.getNodeParameter('simplify') ? items.map((item) => pick(item, fields)) : items;
	};

/** Return All, Limit and Simplify, for the Get Many of a resource. */
export const getManyFields = (resource: string): INodeProperties[] => [
	{
		displayName: 'Return All',
		name: 'returnAll',
		type: 'boolean',
		default: false,
		description: 'Whether to return all results or only up to a given limit',
		displayOptions: { show: { resource: [resource], operation: ['getAll'] } },
	},
	{
		displayName: 'Limit',
		name: 'limit',
		type: 'number',
		typeOptions: { minValue: 1 },
		default: 50,
		description: 'Max number of results to return',
		displayOptions: { show: { resource: [resource], operation: ['getAll'], returnAll: [false] } },
	},
	{
		displayName: 'Simplify',
		name: 'simplify',
		type: 'boolean',
		default: true,
		description: 'Whether to return a simplified version of the response instead of the raw data',
		displayOptions: { show: { resource: [resource], operation: ['get', 'getAll'] } },
	},
];
