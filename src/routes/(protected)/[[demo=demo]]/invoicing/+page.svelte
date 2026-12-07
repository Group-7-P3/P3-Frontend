<script lang="ts">
	import DataTable from '#lib/components/ui/data-table/data-table.svelte';
	import { snakeToTitleCase } from '#lib/utils.ts';
	import { Archive, HandCoins, Send } from '@lucide/svelte';
	import type { PageData } from './$types';
	import * as AlertDialog from '$lib/components/ui/alert-dialog/index.js';

	let { data }: { data: PageData } = $props();
	const columns = ['licenseKey', 'customerId', 'type', 'status', 'createdAt'];
	let isArchiveDialogOpen = $state(false);

	/*
	 * formattedSubs changes data.subs to uppercase
	 */
	const formattedSubs = $derived(
		data.subscriptions.map((sub) => ({
			...sub,
			type: snakeToTitleCase(sub.type),
			status: snakeToTitleCase(sub.status)
		}))
	);
</script>

<svelte:head>
	<title>Invoicing</title>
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
	route="/(protected)/[[demo=demo]]/invoicing"
	title="Subscriptions"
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
			key: 'managedBy',
			label: 'Managed By',
			type: 'select',
			options: data.groups.map((g) => ({ value: g.name, label: g.name }))
		}
	]}
	actions={[
		{ key: 'sent', label: 'Sent', onClick: () => {}, icon: Send },
		{ key: 'paid', label: 'Paid', onClick: () => {}, icon: HandCoins },
		{
			key: 'archive',
			label: 'Archive',
			onClick: () => {
				isArchiveDialogOpen = true;
			},
			icon: Archive
		}
	]}
/>

<AlertDialog.Root open={isArchiveDialogOpen}>
	<AlertDialog.Content>
		<AlertDialog.Header>
			<AlertDialog.Title>Are you absolutely sure?</AlertDialog.Title>
			<AlertDialog.Description>
				This action cannot be undone. This will archive the subscription.
			</AlertDialog.Description>
		</AlertDialog.Header>
		<AlertDialog.Footer>
			<AlertDialog.Cancel
				onclick={() => {
					isArchiveDialogOpen = false;
				}}
			>
				Cancel
			</AlertDialog.Cancel>
			<AlertDialog.Action
				onclick={() => {
					isArchiveDialogOpen = false;
				}}
			>
				Continue
			</AlertDialog.Action>
		</AlertDialog.Footer>
	</AlertDialog.Content>
</AlertDialog.Root>
