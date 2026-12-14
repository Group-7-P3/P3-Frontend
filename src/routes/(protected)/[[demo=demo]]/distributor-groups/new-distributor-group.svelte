<script lang="ts">
	import {
		Dialog,
		DialogContent,
		DialogHeader,
		DialogTitle,
		DialogFooter
	} from '$lib/components/ui/dialog';
	import * as Field from '$lib/components/ui/field/index.js';
	import { Input } from '$lib/components/ui/input/index.js';
	import Button from '$lib/components/ui/button/button.svelte';
	import XIcon from '@lucide/svelte/icons/x';
	import { deserialize } from '$app/forms';
	import { refreshAll } from '$app/navigation';
	import { toast } from 'svelte-sonner';

	let { open = $bindable(false) }: { open: boolean } = $props();

	// const session = authClient.useSession();
	// const role = $derived($session.data?.user?.role as 'owner' | 'admin' | 'supporter');

	let newDistributorGroup = $state('');

	// Omit "are you sure?" dialog box, if form is not touched, and form is closed using close button.
	function handleCloseDialogClick() {
		open = false;
	}

	let errors = $state<Record<string, string>>({});
	let successMessage = $state('');

	function cancelCreate() {
		newDistributorGroup = '';
		open = false;
	}

	async function handle(e: SubmitEvent) {
		e.preventDefault();
		if (newDistributorGroup === '') {
			errors.distributor = "Can't be empty";
			return;
		}
		errors = {};
		successMessage = '';

		// Sends the form data to the server and handles the response.
		const form = e.currentTarget as HTMLFormElement;
		const formData = new FormData(e.target as HTMLFormElement);
		const response = await fetch(form.action, {
			method: 'POST',
			body: formData,
			headers: { 'x-sveltekit-action': 'true' }
		});

		// Decodes the response from the server
		const result = deserialize(await response.text());

		// Stores the errors so they can be displayed in the form.
		if (result.type === 'failure') {
			errors = (result.data?.errors as Record<string, string>) ?? {};
		}

		// If the form submission was successful, resets the form, displays a success message and refreshes the staff list.
		if (result.type === 'success') {
			cancelCreate();
			successMessage = (result.data?.message as string) ?? 'Distributor created successfully.';
			toast.success(successMessage);
			errors = {};
			await refreshAll();
		}
	}
</script>

<Dialog bind:open>
	<form method="POST" action="?/createDistributor" onsubmit={handle} id="createDistributorForm">
		<DialogContent
			class="gap-2 sm:max-w-xl"
			interactOutsideBehavior="ignore"
			showCloseButton={false}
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
				<DialogTitle class="text-center text-2xl">Create New Distributor Group</DialogTitle>
			</DialogHeader>
			<Field.Set>
				<Field.Group class="gap-4">
					<!------  ------>
					<Field.Field class="gap-1">
						<div class="text-sm font-semibold">New distributor group</div>

						<Input
							placeholder="Group name"
							id="newDistributorGroup"
							name="newDistributorGroup"
							bind:value={newDistributorGroup}
							form="createDistributorForm"
						/>
						{#if errors.distributor}
							<Field.Error>{errors.distributor}</Field.Error>
						{/if}
					</Field.Field>
					<DialogFooter>
						<div class="flex justify-between">
							<Button variant="outline" onclick={cancelCreate}>Cancel</Button>

							<Button type="submit" form="createDistributorForm">Create</Button>
						</div>
					</DialogFooter>
				</Field.Group>
			</Field.Set>
		</DialogContent>
	</form>
</Dialog>
