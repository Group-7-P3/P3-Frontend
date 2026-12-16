<script lang="ts">
	import { Dialog, DialogContent, DialogHeader, DialogTitle } from '$lib/components/ui/dialog';
	import * as Field from '$lib/components/ui/field/index.js';
	import { Input } from '$lib/components/ui/input/index.js';
	import Button from '$lib/components/ui/button/button.svelte';
	import { authClient } from '$lib/client.ts';
	import XIcon from '@lucide/svelte/icons/x';
	import * as AlertDialog from '$lib/components/ui/alert-dialog/index.js';
	import { buttonVariants } from '$lib/components/ui/button/index.js';
	import { enhance } from '$app/forms';
	import { toast } from 'svelte-sonner';
	import * as Select from '$lib/components/ui/select/index.js';
	import { toTitleCase } from '#lib/utils.ts';

	let { open = $bindable(false) }: { open: boolean } = $props();

	const session = authClient.useSession();
	const user = $derived($session.data?.user);
	const role = $derived(user?.role as 'owner' | 'admin' | 'supporter');

	let dialogOpen = $state(false);

	let newCustomerId = $state('');
	let newUserId = $state('');
	let newType = $state('Choose a type');
	let newSubscriptionRenewal = $state('Select subscription renewal');

	function resetSubscriptionForm() {
		newCustomerId = '';
		newUserId = '';
		newType = 'Choose a type';
		newSubscriptionRenewal = 'Select subscription renewal';
	}

	function formTouched() {
		return (
			newCustomerId.trim() !== '' ||
			newUserId.trim() !== '' ||
			newSubscriptionRenewal.trim() !== 'Select subscription renewal' ||
			newType.trim() !== 'Choose a type'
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
			resetSubscriptionForm();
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
			action="?/createSubscription"
			class="flex flex-col gap-4"
			use:enhance={() => {
				return async ({ result, update }) => {
					if (result.type === 'success') {
						toast.success('Subscription has been created');

						open = false;

						newCustomerId = '';
						newUserId = '';
						newType = 'Choose a type';
						newSubscriptionRenewal = 'Select subscription renewal';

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
				<DialogTitle class="text-center text-2xl">Create Subscription</DialogTitle>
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
								resetSubscriptionForm();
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
					<!------ Field 1: User ID ------>
					<Field.Field class="gap-1">
						<Field.Label for="newUserId">End User ID</Field.Label>
						<Input type="text" id="newUserId" name="newUserId" bind:value={newUserId} />
						<Field.Description>
							Enter the ID of an existing user who will own this subscription.
						</Field.Description>
					</Field.Field>

					<!------ Field 2: Customer ID ------>
					<Field.Field class="gap-1">
						<Field.Label for="newCustomerId">Customer ID</Field.Label>
						<Input type="text" id="newCustomerId" name="newCustomerId" bind:value={newCustomerId} />
						<Field.Description>
							Enter the Customer ID from the ERP system or webshop. This value cannot be validated
							by the application.
						</Field.Description>
					</Field.Field>

					<!------ Field 3: Type ------>
					<div class="flex items-center justify-between gap-4">
						<dt class="text-sm font-normal text-muted-foreground">Subscription Type</dt>
						<dd class="w-56">
							<Select.Root type="single" name="newType" bind:value={newType}>
								<Select.Trigger class="w-full">
									{toTitleCase(newType)}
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

					<!------ Field 4: Subscription Renewal ------>
					<div class="flex items-center justify-between gap-4">
						<dt class="text-sm font-normal text-muted-foreground">Subscription Renewal</dt>
						<dd class="w-56">
							<Select.Root
								type="single"
								name="newSubscriptionRenewal"
								bind:value={newSubscriptionRenewal}
							>
								<Select.Trigger class="w-full">
									{newSubscriptionRenewal}
								</Select.Trigger>
								<Select.Content>
									<Select.Item value="monthly" label="Monthly">Monthly (every 30 days)</Select.Item>
									<Select.Item value="yearly" label="Yearly">Yearly (every 365 days)</Select.Item>
								</Select.Content>
							</Select.Root>
						</dd>
					</div>

					<!------ Submit ------>
					{#if role === 'owner' || role === 'admin'}
						<Button type="submit">Create Subscription</Button>
					{/if}
				</Field.Group>
			</Field.Set>
		</form>
	</DialogContent>
</Dialog>
