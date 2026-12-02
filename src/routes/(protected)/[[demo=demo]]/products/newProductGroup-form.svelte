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

	let { data, open = $bindable(false) }: { data: PageData; open: boolean } = $props();

	const session = authClient.useSession();
	const role = $derived($session.data?.user?.role as 'owner' | 'admin' | 'supporter');

	let dialogOpen = $state(false);
	let newProductID = $state('');
	let newProductType = $state('');
	const existingProductTypes = $derived(data.productTypes?.map((pt) => pt.type) ?? []);

	function formTouched() {
		return newProductID.trim() !== '' || newProductType.trim() !== '';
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
			action="/products?/createProductGroup"
			class="flex flex-col gap-4"
			use:enhance={() => {
				return async ({ result, update }) => {
					if (result.type === 'success') {
						toast.success('Product group has been created');

						open = false;

						newProductType = '';
						newProductID = '';

						await update();
					} else if (result.type === 'failure') {
						toast.error((result.data?.message as string) ?? 'Failed to create product group.');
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
				<DialogTitle class="text-center text-2xl">Create a new product group</DialogTitle>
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
					<!------ Field 1: For Type ------>
					<Field.Field class="gap-1">
						<Field.Label for="productType">Product Type</Field.Label>
						<Input
							type="text"
							id="productType"
							name="type"
							bind:value={newProductType}
							placeholder="Write a new product group"
						/>
						{#if existingProductTypes.length > 0}
							<p class="text-xs text-muted-foreground">
								Exisitng Types: {existingProductTypes.join(', ')}
							</p>
						{:else}
							<p class="font-italic text-xs text-muted-foreground">
								No existing product types yet.
							</p>
						{/if}
					</Field.Field>

					<!------ Field 2: For ID ------>
					<Field.Field class="gap-1">
						<Field.Label for="productID">Product ID</Field.Label>
						<Input
							type="number"
							name="id"
							id="productID"
							placeholder="Write a new product ID"
							bind:value={newProductID}
						/>
						<input type="hidden" name="id" value={newProductID} />
					</Field.Field>

					<!------ Sumbit ------>
					{#if role === 'owner'}
						<Button type="submit">Create a new product group</Button>
					{/if}
				</Field.Group>
			</Field.Set>
		</form>
	</DialogContent>
</Dialog>
