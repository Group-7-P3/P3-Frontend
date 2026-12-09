<script lang="ts">
	import ChevronDownIcon from '@lucide/svelte/icons/chevron-down';
	import Plus from '@lucide/svelte/icons/plus';
	import { tick } from 'svelte';
	import * as Command from '$lib/components/ui/command/index.js';
	import * as Popover from '$lib/components/ui/popover/index.js';
	import { Button } from '$lib/components/ui/button/index.js';
	import { Input } from '$lib/components/ui/input/index.js';
	import * as Field from '$lib/components/ui/field/index.js';
	import { deserialize } from '$app/forms';
	import { refreshAll } from '$app/navigation';
	import { toast } from 'svelte-sonner';

	let {
		groups,
		value = $bindable(''),
		makeNewDistributor = false
	}: {
		groups: { name: string }[];
		value: string;
		makeNewDistributor?: boolean;
	} = $props();

	const groupNames = $derived(groups.map((group) => group.name));

	let open = $state(false);
	let triggerRef = $state<HTMLButtonElement>(null!);

	// We want to refocus the trigger button when the user selects
	// an item from the list so users can continue navigating the
	// rest of the form with the keyboard.
	function closeAndFocusTrigger() {
		open = false;
		tick().then(() => {
			triggerRef.focus();
		});
	}

	let createOpen = $state(false);
	let newName = $state('');

	function cancelCreate() {
		newName = '';
		createOpen = false;
	}

	let errors = $state<Record<string, string>>({});
	let successMessage = $state('');

	// handle sending the form

	async function handle(e: SubmitEvent) {
		if (newName === '') return;
		errors = {};
		successMessage = '';
		e.preventDefault();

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

<div class="flex gap-2 {makeNewDistributor ? 'flex-row' : 'flex-col'}">
	<Popover.Root bind:open>
		<div class="flex-1">
			<Popover.Trigger bind:ref={triggerRef}>
				{#snippet child({ props })}
					<Button
						{...props}
						variant="outline"
						class="w-full justify-between font-normal"
						role="combobox"
						aria-expanded={open}
					>
						{value || 'Select a distributor group'}

						<ChevronDownIcon class="text-muted-foreground" />
					</Button>
				{/snippet}
			</Popover.Trigger>
		</div>

		<Popover.Content class="w-(--bits-popover-anchor-width) p-0">
			<Command.Root>
				<Command.Input placeholder="Search distributors..." />

				<Command.List>
					<Command.Empty>No groups found.</Command.Empty>

					<Command.Group>
						{#each groupNames as groups (groups)}
							<Command.Item
								value={groups}
								data-checked={value === groups}
								onSelect={() => {
									value = groups;

									closeAndFocusTrigger();
								}}
							>
								{groups}
							</Command.Item>
						{/each}
					</Command.Group>
				</Command.List>
			</Command.Root>
		</Popover.Content>
	</Popover.Root>

	{#if makeNewDistributor}
		<form method="POST" action="?/createDistributor" onsubmit={handle} id="createDistributorForm">
			<Popover.Root bind:open={createOpen}>
				<Popover.Trigger>
					{#snippet child({ props })}
						<Button {...props}><Plus /></Button>
					{/snippet}
				</Popover.Trigger>

				<Popover.Content class="flex w-72 flex-col gap-3 p-4" align="end">
					<div class="text-sm font-semibold">New distributor group</div>

					<Input
						placeholder="Group name"
						id="newDistributorGroup"
						name="newDistributorGroup"
						bind:value={newName}
						form="createDistributorForm"
					/>

					<div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
						<Button type="button" variant="outline" onclick={cancelCreate}>Cancel</Button>
						<Button type="submit" form="createDistributorForm">Create</Button>
					</div>

					{#if errors.distributor}
						<Field.Error>{errors.distributor}</Field.Error>
					{/if}
				</Popover.Content>
			</Popover.Root>
		</form>
	{/if}
</div>
