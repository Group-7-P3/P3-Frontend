<script lang="ts">
	import { enhance } from '$app/forms';
	import DataTable from '#lib/components/ui/data-table/data-table.svelte';
	import { snakeToTitleCase } from '#lib/utils.ts';
	import { Archive, ArchiveX, HandCoins, Send } from '@lucide/svelte';
	import type { PageData } from './$types';
	import * as AlertDialog from '$lib/components/ui/alert-dialog/index.js';
	import { toast } from 'svelte-sonner';

	let { data }: { data: PageData } = $props();
	const columns = [
		'licenseKey',
		'customerId',
		'type',
		'status',
		// 'invoiceCreatedAt',
		'createdAt',
		'expiresAt'
	];
	let isArchiveDialogOpen = $state(false);
	let isUnarchiveDialogOpen = $state(false);
	let invoiceForm: HTMLFormElement;
	let invoiceLicenseKey: HTMLInputElement;
	let invoiceStatus: HTMLInputElement;
	let archiveForm: HTMLFormElement;
	let archiveLicenseKey: HTMLInputElement;
	let unarchiveForm: HTMLFormElement;
	let unarchiveLicenseKey: HTMLInputElement;

	function getLicenseKey(row: unknown) {
		if (
			typeof row !== 'object' ||
			row === null ||
			!('licenseKey' in row) ||
			typeof row.licenseKey !== 'number' ||
			!Number.isSafeInteger(row.licenseKey) ||
			row.licenseKey <= 0
		) {
			return undefined;
		}

		return row.licenseKey;
	}

	function createInvoice(row: unknown, status: 'sent' | 'paid') {
		const licenseKey = getLicenseKey(row);
		if (licenseKey === undefined) {
			toast.error('Could not identify the subscription for this invoice.');
			return;
		}

		invoiceLicenseKey.value = String(licenseKey);
		invoiceStatus.value = status;
		invoiceForm.requestSubmit();
	}

	function openArchiveDialog(row: unknown) {
		const licenseKey = getLicenseKey(row);
		if (licenseKey === undefined) {
			toast.error('Could not identify the subscription to archive.');
			return;
		}

		archiveLicenseKey.value = String(licenseKey);
		isArchiveDialogOpen = true;
	}

	function openUnarchiveDialog(row: unknown) {
		const licenseKey = getLicenseKey(row);
		if (licenseKey === undefined) {
			toast.error('Could not identify the subscription to archive.');
			return;
		}

		unarchiveLicenseKey.value = String(licenseKey);
		isUnarchiveDialogOpen = true;
	}

	/*
	 * formattedSubs changes data.subs to uppercase
	 */
	const formattedSubs = $derived(
		data.subscriptions.map((sub) => ({
			...sub,
			type: snakeToTitleCase(sub.type),
			status: sub.archived ? 'Archived' : sub.status ? snakeToTitleCase(sub.status) : 'None',
			invoiceCreatedAt: sub.invoiceCreatedAt ?? '—'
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
				{ value: 'none', label: 'None' },
				{ value: 'sent', label: 'Sent' },
				{ value: 'paid', label: 'Paid' },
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
			key: 'managedBy',
			label: 'Managed By',
			type: 'select',
			options: data.groups.map((g) => ({ value: g.name, label: g.name }))
		}
	]}
	actions={[
		{
			key: 'sent',
			label: 'Sent',
			onClick: (row) => createInvoice(row, 'sent'),
			icon: Send,
			disabled: (row) =>
				typeof row === 'object' &&
				row !== null &&
				'status' in row &&
				typeof row.status === 'string' &&
				['sent', 'paid'].includes(row.status.toLowerCase())
		},
		{
			key: 'paid',
			label: 'Paid',
			onClick: (row) => createInvoice(row, 'paid'),
			icon: HandCoins,
			disabled: (row) =>
				typeof row === 'object' &&
				row !== null &&
				'status' in row &&
				typeof row.status === 'string' &&
				row.status.toLowerCase() === 'paid'
		},
		{
			key: 'archive',
			label: 'Archive',
			onClick: openArchiveDialog,
			icon: Archive,
			hide: (row) =>
				typeof row === 'object' &&
				row !== null &&
				'archived' in row &&
				typeof row.archived === 'boolean' &&
				row.archived === false
		},
		{
			key: 'unarchive',
			label: 'Unarchive',
			onClick: openUnarchiveDialog,
			icon: ArchiveX,
			hide: (row) =>
				typeof row === 'object' &&
				row !== null &&
				'archived' in row &&
				typeof row.archived === 'boolean' &&
				row.archived === true
		}
	]}
/>

<form
	bind:this={invoiceForm}
	method="POST"
	action="?/createInvoice"
	class="hidden"
	use:enhance={() =>
		async ({ result, update }) => {
			await update();
			if (result.type === 'success') {
				const status = result.data?.status;
				toast.success(
					`Invoice created with status ${snakeToTitleCase(typeof status === 'string' ? status : '')}.`
				);
			} else if (result.type === 'failure') {
				const message =
					result.data &&
					typeof result.data === 'object' &&
					'message' in result.data &&
					typeof result.data.message === 'string'
						? result.data.message
						: 'Could not create invoice.';
				toast.error(message);
			}
		}}
>
	<input bind:this={invoiceLicenseKey} type="hidden" name="licenseKey" />
	<input bind:this={invoiceStatus} type="hidden" name="status" />
</form>

<form
	bind:this={archiveForm}
	method="POST"
	action="?/archiveSubscription"
	class="hidden"
	use:enhance={() =>
		async ({ result, update }) => {
			await update();
			if (result.type === 'success') {
				toast.success('Subscription archived.');
			} else if (result.type === 'failure') {
				const message =
					result.data &&
					typeof result.data === 'object' &&
					'message' in result.data &&
					typeof result.data.message === 'string'
						? result.data.message
						: 'Could not archive subscription.';
				toast.error(message);
			}
		}}
>
	<input bind:this={archiveLicenseKey} type="hidden" name="licenseKey" />
</form>

<form
	bind:this={unarchiveForm}
	method="POST"
	action="?/unarchiveSubscription"
	class="hidden"
	use:enhance={() =>
		async ({ result, update }) => {
			await update();
			if (result.type === 'success') {
				toast.success('Subscription unarchived.');
			} else if (result.type === 'failure') {
				const message =
					result.data &&
					typeof result.data === 'object' &&
					'message' in result.data &&
					typeof result.data.message === 'string'
						? result.data.message
						: 'Could not unarchive subscription.';
				toast.error(message);
			}
		}}
>
	<input bind:this={unarchiveLicenseKey} type="hidden" name="licenseKey" />
</form>

<AlertDialog.Root open={isArchiveDialogOpen}>
	<AlertDialog.Content>
		<AlertDialog.Header>
			<AlertDialog.Title>Are you absolutely sure?</AlertDialog.Title>
			<AlertDialog.Description>
				Are you sure you want to perform this action? This will archive the subscription.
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
					archiveForm.requestSubmit();
				}}
			>
				Continue
			</AlertDialog.Action>
		</AlertDialog.Footer>
	</AlertDialog.Content>
</AlertDialog.Root>

<AlertDialog.Root open={isUnarchiveDialogOpen}>
	<AlertDialog.Content>
		<AlertDialog.Header>
			<AlertDialog.Title>Are you absolutely sure?</AlertDialog.Title>
			<AlertDialog.Description>
				Are you sure you want to perform this action? This will unarchive the subscription.
			</AlertDialog.Description>
		</AlertDialog.Header>
		<AlertDialog.Footer>
			<AlertDialog.Cancel
				onclick={() => {
					isUnarchiveDialogOpen = false;
				}}
			>
				Cancel
			</AlertDialog.Cancel>
			<AlertDialog.Action
				onclick={() => {
					isUnarchiveDialogOpen = false;
					unarchiveForm.requestSubmit();
				}}
			>
				Continue
			</AlertDialog.Action>
		</AlertDialog.Footer>
	</AlertDialog.Content>
</AlertDialog.Root>
