<script lang="ts">
	import DataTable from '#lib/components/ui/data-table/data-table.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const columns = ['name'];
</script>

<svelte:head>
	<title>Distributor Groups</title>
</svelte:head>

<DataTable
	data={data.groups}
	{columns}
	totalRows={data.total}
	page={data.page}
	pageSize={data.pageSize}
	filter={data.filter}
	sort={data.sort}
	direction={data.direction}
	route="/(protected)/[[demo=demo]]/distributor-groups"
	title="Distributor Groups"
/>