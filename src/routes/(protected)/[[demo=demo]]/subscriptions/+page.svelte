<script lang="ts">
	import NewSubscriptionFormDialog from './new-subscription-form.svelte';
	import DataTable from '#lib/components/ui/data-table/data-table.svelte';
	import { wordsToTitleCase } from '#lib/utils.ts';
	import type { PageProps } from './$types';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';

	// A toggle for the dialog box
	let open = $state(false);
	let { data }: PageProps = $props();

	const role = $derived(data.staff.role);

	const columns = [
		'id',
		'licenseKey',
		'customerId',
		'endUserId',
		'type',
		'createdAt',
		'updatedAt',
		'expiresAt',
		'status',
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
			autoRenew: wordsToTitleCase(sub.autoRenew.toString()),
			status: sub.archived
				? 'Archived'
				: sub.expiresAt !== null && new Date(sub.expiresAt).getTime() < Date.now()
					? 'Inactive'
					: 'Active'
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
	onAddClick={role === 'owner' || role === 'admin' || role === 'supporter'
		? () => (open = !open)
		: undefined}
	addLabel="Create Subscription"
	showArchivedCheckbox
	filters={[
		{ key: 'createdAt', label: 'Created At', type: 'date-range' },
		{ key: 'updatedAt', label: 'Updated At', type: 'date-range' },
		{ key: 'expiresAt', label: 'Expires At', type: 'date-range' },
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

<NewSubscriptionFormDialog bind:open />
