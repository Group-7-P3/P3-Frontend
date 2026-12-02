<script lang="ts">
	import { Dialog, DialogContent, DialogHeader, DialogTitle } from '$lib/components/ui/dialog';
	import * as Field from '$lib/components/ui/field/index.js';
	import { Input } from '$lib/components/ui/input/index.js';
	import Button from '$lib/components/ui/button/button.svelte';
	import { authClient } from '$lib/client.ts';
	import XIcon from '@lucide/svelte/icons/x';
	import * as AlertDialog from '$lib/components/ui/alert-dialog/index.js';
	import { buttonVariants } from '$lib/components/ui/button/index.js';
	import type { PageData } from './$types';
	import { enhance } from '$app/forms';
	import { toast } from 'svelte-sonner';
	import * as Select from '$lib/components/ui/select/index.ts';

	let { data, open = $bindable(false) }: { data: PageData; open: boolean } = $props();

	const session = authClient.useSession();
	const role = $derived($session.data?.user?.role as 'owner' | 'admin' | 'supporter');
	const staffGroup = $derived(($session.data?.user as { group?: string } | undefined)?.group ?? '');

	let userId = $state('');
	let managedBy = $state('');
	let dialogOpen = $state(false);

	// Admins can only add suers to their own group
	$effect(() => {
		if (role === 'admin' && staffGroup) {
			managedBy = staffGroup;
		}
	});

	function formTouched() {
		const distributorChanged = role === 'owner' && managedBy.trim() !== '';
		return userId.trim() !== '' || distributorChanged;
	}

	// Omit "are you sure?" dialog box, if form is not touched, and the escape key is pressed.
	function handleCloseDialogEscape(event: KeyboardEvent) {
		if (formTouched()) {
			event.preventDefault();
			dialogOpen = true;
		}
	}

	// Omit "are you sure?" dialog box, if form is not touched, and form is closed using close button.
	function handleCloseDialogClick() {
		if (formTouched()) {
			dialogOpen = true;
		} else {
			open = false;
		}
	}
</script>

<Dialog bind:open>
	<DialogContent
		class="gap-2 sm:max-w-xl"
		interactOutsideBehavior="ignore"
		onEscapeKeydown={handleCloseDialogEscape}
		showCloseButton={false}
	>
		<form
			method="POST"
			action="?/createUser"
			class="flex flex-col gap-4"
			use:enhance={() => {
				return async ({ result, update }) => {
					if (result.type === 'success') {
						toast.success('User has been created');
						open = false;

						userId = '';
						managedBy = '';

						await update();
					} else if (result.type === 'failure') {
						toast.error((result.data?.message as string) ?? 'Failed to create user.');
					}
				};
			}}
		>
			<!-- Closure X in corner -->
			<Button
				type="button"
				variant="ghost"
				class="absolute top-4 right-4"
				size="icon-sm"
				onclick={() => {
					handleCloseDialogClick();
				}}
			>
				<XIcon />
				<span class="sr-only">Close</span>
			</Button>
			<DialogHeader>
				<DialogTitle class="text-center text-2xl">Create a new user</DialogTitle>
			</DialogHeader>

			<Field.Set>
				<Field.Group class="gap-4">
					<!------ Field 1: User ID ------>
					<Field.Field class="gap-1">
						<Field.Label for="userID">User ID</Field.Label>
						<Input
							type="number"
							id="userID"
							name="id"
							placeholder="Write a new user ID"
							bind:value={userId}
						/>
					</Field.Field>

					<!------ Field 2: Distributor ------>
					<Field.Field class="gap-1">
						<Field.Label for="managedBy">Distributor</Field.Label>
						{#if role === 'admin'}
							<Input type="text" id="managedBy" value={staffGroup} />
							<input type="hidden" name="managedBy" value={staffGroup} disabled />
							<p class="text-xs text-muted-foreground">
								Admins can only create users in their own distributor group.
							</p>
						{:else}
							<Select.Root type="single" name="managedBy" bind:value={managedBy}>
								<Select.Trigger id="managedBy" class="w-full">
									<Select.Value placeholder="Select a distributor" />
								</Select.Trigger>
								<Select.Content>
									{#each data.distributors as distributor (distributor)}
										<Select.Item value={distributor} label={distributor}>
											{distributor}
										</Select.Item>
									{/each}
								</Select.Content>
							</Select.Root>
						{/if}
					</Field.Field>

					<!------ Sumbit ------>
					{#if role === 'owner' || role === 'admin'}
						<Button type="submit">Create a new user</Button>
					{/if}
				</Field.Group>
			</Field.Set>
		</form>
	</DialogContent>
</Dialog>

<AlertDialog.Root bind:open={dialogOpen}>
	<AlertDialog.Content>
		<AlertDialog.Header>
			<AlertDialog.Title>Proceed?</AlertDialog.Title>
			<AlertDialog.Description>
				Are you sure you want to close the form? <br />
				All unsaved changes will be lost.
			</AlertDialog.Description>
		</AlertDialog.Header>
		<AlertDialog.Footer>
			<AlertDialog.Cancel type="button" onclick={() => (dialogOpen = false)}>
				Cancel
			</AlertDialog.Cancel>
			<AlertDialog.Action
				type="button"
				class={buttonVariants({ variant: 'destructive' })}
				onclick={() => {
					dialogOpen = false;
					open = false;
				}}
			>
				Continue
			</AlertDialog.Action>
		</AlertDialog.Footer>
	</AlertDialog.Content>
</AlertDialog.Root>
