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
	import GroupCombobox from '$lib/components/ui/group-combobox.svelte';
	import * as Select from '$lib/components/ui/select/index.js';
	import { snakeToTitleCase } from '#lib/utils.ts';

	let { data, open = $bindable(false) }: { data: PageData; open: boolean } = $props();

	const session = authClient.useSession();
	const user = $derived($session.data?.user);
	const role = $derived(user?.role as 'owner' | 'admin' | 'supporter');

	let dialogOpen = $state(false);

	let newLicenseKey = $state('');
	let newCustomerId = $state('');
	let newUserId = $state('');
	let newType = $state('Choose a type');
	let newManagedBy = $state(role !== 'owner' && user?.group ? user?.group : 'Choose a group');

	function formTouched() {
		return (
			newLicenseKey.trim() !== '' ||
			newCustomerId.trim() !== '' ||
			newUserId.trim() !== '' ||
			newType.trim() !== 'Choose a type' ||
			newManagedBy.trim() !== 'Choose a group'
		);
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
			action="/subscriptions?/createSubscription"
			class="flex flex-col gap-4"
			use:enhance={() => {
				return async ({ result, update }) => {
					if (result.type === 'success') {
						toast.success('Subscription has been created');

						open = false;

						newLicenseKey = '';
						newCustomerId = '';
						newUserId = '';
						newType = 'Choose a type';
						newManagedBy = 'Choose a group';

						await update();
					} else if (result.type === 'failure') {
						toast.error((result.data?.message as string) ?? 'Failed to create subscription.');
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
				<DialogTitle class="text-center text-2xl">Create subscription</DialogTitle>
			</DialogHeader>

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

			<Field.Set>
				<Field.Group class="gap-4">
					<!------ Field 1: License key ------>
					<Field.Field class="gap-1">
						<Field.Label for="newLicenseKey">License Key</Field.Label>
						<Input type="text" id="newLicenseKey" name="newLicenseKey" bind:value={newLicenseKey} />
					</Field.Field>

					<!------ Field 2: User ID ------>
					<Field.Field class="gap-1">
						<Field.Label for="newUserId">User ID</Field.Label>
						<Input type="text" id="newUserId" name="newUserId" bind:value={newUserId} />
					</Field.Field>

					<!------ Field 3: Customer ID ------>
					<Field.Field class="gap-1">
						<Field.Label for="newCustomerId">Customer ID</Field.Label>
						<Input type="text" id="newCustomerId" name="newCustomerId" bind:value={newCustomerId} />
					</Field.Field>

					<!------ Field 4: Type ------>
					<div class="flex items-center justify-between gap-4">
						<dt class="text-sm font-normal text-muted-foreground">Subscription Type</dt>
						<dd class="w-56">
							<Select.Root type="single" name="newType" bind:value={newType}>
								<Select.Trigger class="w-full">
									{snakeToTitleCase(newType)}
								</Select.Trigger>
								<Select.Content>
									<Select.Item value="home" label="Home">Home</Select.Item>
									<Select.Item value="home+" label="Home+">Home+</Select.Item>
									<Select.Item value="pro" label="Pro">Pro</Select.Item>
									<Select.Item value="pro+" label="Pro+">Pro+</Select.Item>
								</Select.Content>
							</Select.Root>
						</dd>
					</div>

					<!------ Field 5: For group ------>
					{#if role === 'owner'}
						<div class="flex items-center justify-between gap-4">
							<dt class="text-sm font-normal text-muted-foreground">Distributor group</dt>

							<dd class="w-56">
								<Field.Field class="gap-1">
									<GroupCombobox groups={data.groups} bind:value={newManagedBy} />
									<input type="hidden" name="group" value={newManagedBy} />
								</Field.Field>
							</dd>
						</div>
					{:else}
						<input type="hidden" name="group" value={user?.group} />
					{/if}

					<!------ Submit ------>
					{#if role === 'owner'}
						<Button type="submit">Create subscription</Button>
					{/if}
				</Field.Group>
			</Field.Set>
		</form>
	</DialogContent>
</Dialog>
