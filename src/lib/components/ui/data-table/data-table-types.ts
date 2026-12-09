import type { LucideIcon } from '@lucide/svelte';
import type { RowData } from '@tanstack/svelte-table';

export type PaginatedBase =
	| '/(protected)/[[demo=demo]]/users'
	| '/(protected)/[[demo=demo]]/products'
	| '/(protected)/[[demo=demo]]/product-types'
	| '/(protected)/[[demo=demo]]/subscriptions'
	| '/(protected)/[[demo=demo]]/staff'
	| '/(protected)/[[demo=demo]]/distributor-groups'
	| '/(protected)/[[demo=demo]]/logs'
	| '/(protected)/[[demo=demo]]/invoicing';
export type PaginatedRoute =
	| `/(protected)/[[demo=demo]]/users?${string}`
	| `/(protected)/[[demo=demo]]/products?${string}`
	| `/(protected)/[[demo=demo]]/product-types?${string}`
	| `/(protected)/[[demo=demo]]/subscriptions?${string}`
	| `/(protected)/[[demo=demo]]/staff?${string}`
	| `/(protected)/[[demo=demo]]/distributor-groups?${string}`
	| `/(protected)/[[demo=demo]]/logs?${string}`
	| `/(protected)/[[demo=demo]]/invoicing?${string}`;
export type DataTableFilterType = {
	key: string;
	label: string;
	type: 'date-range' | 'select';
	options?: { label: string; value: string }[];
};
export type DataTableActionType = {
	key: string;
	label: string;
	onClick: (row: RowData) => void;
	icon?: LucideIcon;
	disabled?: (row: RowData) => boolean;
	hide?: (row: RowData) => boolean;
};
