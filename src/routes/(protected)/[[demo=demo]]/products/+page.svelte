<script lang="ts">
	import DataTable from '#lib/components/ui/data-table/data-table.svelte';
	import NewProductGroupFormDialog from './newProductGroup-form.svelte';
	import { wordsToTitleCase } from '#lib/utils.ts';
	import type { PageData } from './$types';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { authClient } from '$lib/client.ts';

	// A toggle for the dialog box
	let open = $state(false);
	let { data }: { data: PageData } = $props();

	// Find the session, and get the users role
	const session = authClient.useSession();
	const role = $derived($session.data?.user?.role as 'owner' | 'admin' | 'supporter' | 'undefined');
	const columns = ['serialNumber', 'status', 'createdAt', 'updatedAt', 'managedBy'];

	/*
	 * formattedProducts changes data.products to uppercase
	 */
	const formattedProducts = $derived(
		data.products.map((pro) => ({
			...pro,
			status: wordsToTitleCase(pro.status)
		}))
	);

	function handleRowClick(row: (typeof data.products)[number]) {
		goto(
			resolve('/(protected)/[[demo=demo]]/products/[serialNumber]', {
				demo: data.demo,
				serialNumber: String(row.serialNumber)
			})
		);
	}
</script>

<svelte:head>
	<title>Products</title>
</svelte:head>

<DataTable
	data={formattedProducts}
	{columns}
	totalRows={data.total}
	page={data.page}
	pageSize={data.pageSize}
	filter={data.filter}
	sort={data.sort}
	direction={data.direction}
	route="/(protected)/[[demo=demo]]/products"
	onRowClick={handleRowClick}
	title="Products"
	onAddClick={role === 'owner' ? () => (open = !open) : undefined}
	addLabel="Create product type"
	filters={[
		{ key: 'createdAt', label: 'Created At', type: 'date-range' },
		{ key: 'updatedAt', label: 'Updated At', type: 'date-range' },
		{
			key: 'status',
			label: 'Status',
			type: 'select',
			options: [
				{ value: 'active', label: 'Active' },
				{ value: 'inactive', label: 'Inactive' },
				{ value: 'archived', label: 'Archived' }
			]
		},
		{
			key: 'managedBy',
			label: 'Managed By',
			type: 'select',
			options: data.groups.map((g) => ({ value: g.name, label: g.name }))
		}
	]}
/>

<NewProductGroupFormDialog {data} bind:open />
