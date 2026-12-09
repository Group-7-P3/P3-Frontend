<script lang="ts">
	import DataTable from '#lib/components/ui/data-table/data-table.svelte';
	import NewDistributorDialog from './new-distributor-group.svelte';
	import type { PageProps } from './$types';
	import { authClient } from '$lib/client.ts';

	let open = $state(false);

	// Find the session and get the user's role
	const session = authClient.useSession();
	const role = $derived($session.data?.user?.role as 'owner' | 'admin' | 'supporter' | 'undefined');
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
	onAddClick={role === 'owner' ? () => (open = !open) : undefined}
	addLabel=" Create distributor group"
	route="/(protected)/[[demo=demo]]/distributor-groups"
	title="Distributor Groups"
/>

<NewDistributorDialog bind:open />
