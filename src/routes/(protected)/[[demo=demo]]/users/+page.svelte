<script lang="ts">
	import NewUserFormDialog from './new-user-form.svelte';
	import DataTable from '#lib/components/ui/data-table/data-table.svelte';
	import type { PageProps } from './$types';
	import { goto } from '$app/navigation';
	import { wordsToTitleCase } from '#lib/utils.ts';
	import { resolve } from '$app/paths';

	let open = $state(false);
	let { data }: PageProps = $props();

	// Find the session, and get the users role
	const role = $derived(data.staff.role);

	const columns = ['id', 'createdAt', 'updatedAt', 'subscriptions', 'status', 'managedBy'];

	const formattedUsers = $derived(
		data.endUsers.map((user) => ({
			...user,
			endUserId: user.id,
			status: user.archived ? 'Archived' : 'Active',
			managedBy: wordsToTitleCase(user.managedBy)
		}))
	);

	type UserRecord = (typeof data.endUsers)[number];

	/**
	 * This very small function is just a link when clicking a row in the user table.
	 */
	async function handleRowClick(user: UserRecord) {
		await goto(
			resolve('/(protected)/[[demo=demo]]/users/[id]', { demo: data.demo, id: String(user.id) })
		);
	}
</script>

<svelte:head>
	<title>End Users</title>
</svelte:head>

<DataTable
	data={formattedUsers}
	{columns}
	totalRows={data.total}
	page={data.page}
	pageSize={data.pageSize}
	filter={data.filter}
	sort={data.sort}
	direction={data.direction}
	route="/(protected)/[[demo=demo]]/users"
	onRowClick={handleRowClick}
	title="End Users"
	onAddClick={role === 'owner' || role === 'admin' ? () => (open = !open) : undefined}
	addLabel="Create End User"
	showArchivedCheckbox
	filters={[
		{ key: 'createdAt', label: 'Created At', type: 'date-range' },
		{ key: 'updatedAt', label: 'Updated At', type: 'date-range' },
		{
			key: 'status',
			label: 'Status',
			type: 'select',
			options: [
				{ value: 'active', label: 'Active' },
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

<NewUserFormDialog {data} bind:open />
