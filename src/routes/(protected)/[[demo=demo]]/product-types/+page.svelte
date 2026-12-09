<script lang="ts">
	import NewProductGroupFormDialog from './new-product-type-form.svelte';
	import DataTable from '#lib/components/ui/data-table/data-table.svelte';
	import type { PageProps } from './$types';
	import { authClient } from '$lib/client.ts';
	import { snakeToTitleCase } from '#lib/utils.ts';

	// A toggle for the dialog box
	let open = $state(false);
	let { data }: PageProps = $props();

	// Find the session and get the user's role
	const session = authClient.useSession();
	const role = $derived($session.data?.user?.role as 'owner' | 'admin' | 'supporter' | 'undefined');
	const columns = ['id', 'type'];
	type ProductRow = (typeof data.productTypes)[number];

	/*
	 * formattedProducts changes data.products to uppercase
	 */
	const formattedProductTypes: ProductRow[] = $derived(
		data.productTypes.map((pt) => ({
			...pt,
			type: snakeToTitleCase(pt.type)
		}))
	);
</script>

<svelte:head>
	<title>Products</title>
</svelte:head>

<DataTable
	data={formattedProductTypes}
	{columns}
	totalRows={data.total}
	page={data.page}
	pageSize={data.pageSize}
	filter={data.filter}
	sort={data.sort}
	direction={data.direction}
	route="/(protected)/[[demo=demo]]/product-types"
	title="Products"
	onAddClick={role === 'owner' ? () => (open = !open) : undefined}
	addLabel="Create Product Type"
/>

<NewProductGroupFormDialog {data} bind:open />
