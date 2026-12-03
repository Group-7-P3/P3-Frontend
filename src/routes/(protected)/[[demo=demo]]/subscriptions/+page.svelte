<script lang="ts">
	import NewSubscriptionFormDialog from './newSubscription-form.svelte';
	import DataTable from '#lib/components/ui/data-table/data-table.svelte';
	import { wordsToTitleCase } from '#lib/utils.ts';
	import type { PageData } from './$types';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { authClient } from '$lib/client.ts';
	import { roles } from '#lib/types.ts';
	
	// A toggle for the dialog box
	let open = $state(false);
	let { data }: { data: PageData } = $props();

	// Find the session, and get the users role
	const session = authClient.useSession();
	const role = $derived($session.data?.user?.role as (typeof roles)[number] | undefined);

	const columns = [
		'licenseKey',
		'customerId',
		'userId',
		'type',
		'createdAt',
		'updatedAt',
		'expiresAt',
		'autoRenew',
		'devices',
		'managedBy'
	];

	/*
	 * formattedSubs changes data.subs to uppercase
	 */
	const formattedSubs = $derived(
		data.subscriptions.map((sub) => ({
			...sub,
			type: wordsToTitleCase(sub.type),
			autoRenew: wordsToTitleCase(sub.autoRenew.toString())
		}))
	);

	type FormattedSub = (typeof formattedSubs)[number];

	function handleRowClick(row: FormattedSub) {
		goto(
			resolve('/(protected)/[[demo=demo]]/subscriptions/[licenseKey]', {
				demo: data.demo,
				licenseKey: String(row.licenseKey)
			})
		);
	}
</script>

<svelte:head>
	<title>Subscriptions</title>
</svelte:head>

<DataTable
	data={formattedSubs}
	{columns}
	totalRows={data.total}
	page={data.page}
	pageSize={data.pageSize}
	filter={data.filter}
	sort={data.sort}
	direction={data.direction}
	route="/(protected)/[[demo=demo]]/subscriptions"
	onRowClick={handleRowClick}
	title="Subscriptions"
	onAddClick={role === 'owner' || role === 'admin' ? () => (open = !open) : undefined}
	addLabel="Create subscription"
	filters={[
		{ key: 'createdAt', label: 'Created At', type: 'date-range' },
		{ key: 'updatedAt', label: 'Updated At', type: 'date-range' },
		{ key: 'expiresAt', label: 'Expires At', type: 'date-range' },
		{
			key: 'type',
			label: 'Type',
			type: 'select',
			options: [
				{ value: 'home', label: 'Home' },
				{ value: 'home+', label: 'Home+' },
				{ value: 'pro', label: 'Pro' },
				{ value: 'pro+', label: 'Pro+' }
			]
		},
		{
			key: 'autoRenew',
			label: 'Auto Renew',
			type: 'select',
			options: [
				{ value: 'true', label: 'True' },
				{ value: 'false', label: 'False' }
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

<NewSubscriptionFormDialog {data} bind:open />