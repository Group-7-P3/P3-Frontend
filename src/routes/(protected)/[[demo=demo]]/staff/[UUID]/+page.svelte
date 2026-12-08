<script lang="ts">
	import type { PageData } from './$types';
	import * as Card from '$lib/components/ui/card/index.js';
	import { Button } from '$lib/components/ui/button/index.js';
	import DataTableDate from '$lib/components/ui/data-table/data-table-date.svelte';
	import * as Tooltip from '$lib/components/ui/tooltip/index.js';
	import { Input } from '$lib/components/ui/input/index.js';
	import * as Field from '$lib/components/ui/field/index.js';
	import { Copy } from '@lucide/svelte';
	import { toast } from 'svelte-sonner';
	import * as Select from '$lib/components/ui/select/index.js';
	import * as AlertDialog from '$lib/components/ui/alert-dialog/index.js';
	import Separator from '#lib/components/ui/separator/separator.svelte';
	import { snakeToTitleCase } from '#lib/utils.ts';
	import EmailForm from '#lib/components/ui/email-form.svelte';
	import PasswordForm from '#lib/components/ui/password-form.svelte';
	import { resolve } from '$app/paths';
	import BackButton from '#lib/components/ui/back-button.svelte';
	import { enhance } from '$app/forms';
	import GroupCombobox from '$lib/components/ui/group-combobox.svelte';

	let { data, form }: { data: PageData; form: { error?: string; success?: boolean } | null } =
		$props();

	// svelte-ignore state_referenced_locally
	const currentUser = data.staffUser;
	const staff = $derived(data.staff);

	// Local form state initialized from data so editing doesn't mutate the left display card prematurely
	// svelte-ignore state_referenced_locally
	let editName = $state(data.staff.name ?? '');
	// svelte-ignore state_referenced_locally
	let editRole = $state(data.staff.role ?? '');
	// svelte-ignore state_referenced_locally
	let editGroup = $state(data.staff.group ?? '');

	let clientError = $state<string | null>(null);
	let staffNameError = $derived(clientError ?? form?.error ?? null);

	let formElement = $state<HTMLFormElement | null>(null);
	let confirmDialogOpen = $state(false);

	function validateStaffName(): boolean {
		const trimmed = editName.trim();

		if (!trimmed) {
			clientError = 'Please enter a name';
			return false;
		}

		if (/\d/.test(trimmed)) {
			clientError = 'Names cannot contain numbers';
			return false;
		}

		if (!/^[A-Za-zÀ-ÖØ-öø-ÿ '-]+$/.test(trimmed)) {
			clientError = 'Names cannot contain special characters';
			return false;
		}

		clientError = null;
		return true;
	}

	function openConfirmDialog() {
		if (!validateStaffName()) return;
		confirmDialogOpen = true;
	}

	function submitEdits() {
		confirmDialogOpen = false;
		formElement?.requestSubmit();
	}

	let showableStaffUUID = $derived(staff.id.slice(0, 8) + '. . .');
</script>

<svelte:head>
	<title>Staff ({staff.name})</title>
</svelte:head>

<div class="w-full space-y-6 text-left">
	<BackButton
		defaultTitle="Staff"
		defaultHref={resolve('/(protected)/[[demo=demo]]/staff', { demo: data.demo })}
	/>

	<div class="container mx-auto space-y-6">
		<div class="grid grid-cols-1 gap-6 md:grid-cols-5">
			<!-- Staff information -->
			<Card.Root class="md:col-span-2">
				<Card.Header>
					<Card.Title>Information for: {staff.name}</Card.Title>
				</Card.Header>
				<Card.Content class="space-y-0">
					<!-- Email -->
					<div class="flex items-center justify-between border-b py-2 last:border-0">
						<dt class="text-sm font-normal text-muted-foreground">Email</dt>
						<dd class="group text-sm font-medium text-foreground">
							<Button
								variant="ghost"
								size="icon-xs"
								class="h-6 w-6 shrink-0 opacity-0 transition-opacity group-hover:opacity-100"
								onclick={async (e) => {
									e.stopPropagation();
									try {
										await navigator.clipboard.writeText(staff.email);
										toast.success('Successfully copied to clipboard.');
									} catch {
										toast.error('Failed to copy to clipboard! Check browser permissions.');
									}
								}}
							>
								<Copy class="h-3 w-3" />
							</Button>
							{staff.email}
						</dd>
					</div>
					<!-- Role -->
					<div class="flex items-center justify-between border-b py-2 last:border-0">
						<dt class="text-sm font-normal text-muted-foreground">Role</dt>
						<dd class="text-sm font-medium text-foreground">
							{snakeToTitleCase(staff.role)}
						</dd>
					</div>

					<!-- Group -->
					<div class="flex items-center justify-between border-b py-2 last:border-0">
						<dt class="text-sm font-normal text-muted-foreground">Distributor group</dt>
						<dd class="text-sm font-medium text-foreground">
							{staff.group}
						</dd>
					</div>

					<!-- Created at -->
					<div class="flex items-center justify-between border-b py-2 last:border-0">
						<dt class="text-sm font-normal text-muted-foreground">Creation date</dt>
						<dd class="text-sm font-medium text-foreground">
							<DataTableDate value={staff.createdAt} />
						</dd>
					</div>
					<!-- UserID -->
					<div class="flex items-center justify-between border-b py-2 last:border-0">
						<dt class="text-sm font-normal text-muted-foreground">Staff id</dt>
						<div class="group flex items-center gap-1">
							<Button
								variant="ghost"
								size="icon-xs"
								class="h-6 w-6 shrink-0 opacity-0 transition-opacity group-hover:opacity-100"
								onclick={async (e) => {
									e.stopPropagation();
									try {
										await navigator.clipboard.writeText(staff.id);
										toast.success('Successfully copied to clipboard.');
									} catch {
										toast.error('Failed to copy to clipboard! Check browser permissions.');
									}
								}}
							>
								<Copy class="h-3 w-3" />
							</Button>
							<Tooltip.Root disableHoverableContent>
								<Tooltip.Trigger
									class="cursor-default text-sm font-medium text-foreground underline decoration-dotted underline-offset-4"
								>
									{showableStaffUUID}
								</Tooltip.Trigger>
								<Tooltip.Content class="pointer-events-none">
									<p>{staff.id}</p>
								</Tooltip.Content>
							</Tooltip.Root>
						</div>
					</div>
				</Card.Content>
			</Card.Root>

			<!-- Edit Staff -->
			<Card.Root class="md:col-span-3">
				<Card.Header>
					<Card.Title>Edit Staff</Card.Title>
				</Card.Header>
				<Card.Content>
					<form
						bind:this={formElement}
						method="POST"
						use:enhance={() =>
							async ({ result, update }) => {
								await update();

								if (result.type === 'success') {
									editName = '';
									editRole = data.staff.role ?? '';
									editGroup = data.staff.group ?? '';
								}
							}}
					>
						<dl class="grid gap-4">
							<!-- Staff name -->
							<div class="flex items-center justify-between gap-4">
								<dt class="text-sm font-normal text-muted-foreground">Name</dt>
								<dd class="w-56">
									<Field.Field>
										<Input
											id="name"
											name="name"
											type="text"
											bind:value={editName}
											oninput={() => {
												validateStaffName();
											}}
										/>
										{#if staffNameError}
											<Field.Error>{staffNameError}</Field.Error>
										{/if}
									</Field.Field>
								</dd>
							</div>

							{#if currentUser.role === 'owner' && data.staff.role !== 'owner'}
								<Separator />

								<!-- Role -->
								<div class="flex items-center justify-between gap-4">
									<dt class="text-sm font-normal text-muted-foreground">Role</dt>
									<dd class="w-56">
										<Select.Root type="single" name="role" bind:value={editRole}>
											<Select.Trigger class="w-full">
												{snakeToTitleCase(editRole)}
											</Select.Trigger>
											<Select.Content>
												<Select.Item value="supporter" label="Supporter">Supporter</Select.Item>
												<Select.Item value="admin" label="Admin">Admin</Select.Item>
											</Select.Content>
										</Select.Root>
									</dd>
								</div>

								<Separator />

								<!-- Group -->
								<div class="flex items-center justify-between gap-4">
									<dt class="text-sm font-normal text-muted-foreground">Distributor group</dt>

									<dd class="w-56">
										<Field.Field class="gap-1">
											<GroupCombobox groups={data.groups} bind:value={editGroup} />
											<input type="hidden" name="group" value={editGroup} />
										</Field.Field>
									</dd>
								</div>
							{:else}
								<input type="hidden" name="role" value={data.staff.role} />
								<input type="hidden" name="group" value={data.staff.group} />
							{/if}
						</dl>
					</form>
				</Card.Content>
				<Card.Footer class="flex items-center gap-2">
					<Button type="button" variant="outline" onclick={openConfirmDialog}>Confirm Edits</Button>
				</Card.Footer>
			</Card.Root>

			<div class="md:col-span-5">
				<div class="flex gap-6">
					<EmailForm {staff} />
					<PasswordForm {staff} />
				</div>
			</div>
		</div>
	</div>
</div>

<!-- Confirm Edits Dialog -->
<AlertDialog.Root bind:open={confirmDialogOpen}>
	<AlertDialog.Content>
		<AlertDialog.Header>
			<AlertDialog.Title>Confirm staff changes?</AlertDialog.Title>
			<AlertDialog.Description>This action will update this staff.</AlertDialog.Description>
		</AlertDialog.Header>
		<AlertDialog.Footer>
			<AlertDialog.Cancel type="button">Cancel</AlertDialog.Cancel>
			<AlertDialog.Action variant="outline" type="button" onclick={submitEdits}>
				Confirm changes
			</AlertDialog.Action>
		</AlertDialog.Footer>
	</AlertDialog.Content>
</AlertDialog.Root>
