<script lang="ts">
	import type { PageData } from './$types';
	import * as Card from '$lib/components/ui/card/index.js';
	import { Button } from '$lib/components/ui/button/index.js';
	import DataTableDate from '$lib/components/ui/data-table/data-table-date.svelte';
	import * as Tooltip from '$lib/components/ui/tooltip/index.js';
	import { resolve } from '$app/paths';
	import { wordsToTitleCase } from '#lib/utils.ts';
	import { Input } from '$lib/components/ui/input/index.js';
	import * as Field from '$lib/components/ui/field/index.js';
	import { Copy } from '@lucide/svelte';
	import XIcon from '@lucide/svelte/icons/x';
	import { Trash } from '@lucide/svelte';
	import { authClient } from '$lib/client.ts';
	import ChevronDownIcon from '@lucide/svelte/icons/chevron-down';
	import * as Command from '$lib/components/ui/command/index.js';
	import * as Popover from '$lib/components/ui/popover/index.js';
	import { tick } from 'svelte';
	import { enhance } from '$app/forms';
	import * as Select from '$lib/components/ui/select/index.js';
	import * as AlertDialog from '$lib/components/ui/alert-dialog/index.js';
	import { refreshAll } from '$app/navigation';
	import { toast } from 'svelte-sonner';
	import { deserialize } from '$app/forms';
	import CheckIcon from '@lucide/svelte/icons/check';
	import { groupRules } from '#lib/utils.ts';
	import { buttonVariants } from '$lib/components/ui/button/index.js';
	import { goto } from '$app/navigation';

	let { data }: { data: PageData } = $props();

	// Get user role for UI Elements
	const session = authClient.useSession();
	const currentGroupIntermediate = $derived($session.data?.user?.group ?? undefined);

	const role = $derived($session.data?.user?.role as 'owner' | 'admin' | 'supporter' | undefined);
	//const group = $derived($session.data?.user?.group as 'INNOVAID' | undefined);

	const groups = $derived(data.groups);
	const groupNames: string[] = $derived(groups?.map((group) => group.name) ?? []);

	let test = 'What to show here?';
	// Access the staff Object.
	let staff = $derived(data.staff);
	// Make staff id shorter for display purposes.
	let showableStaffUUID = $derived(staff.id.slice(0, 8) + '. . .');

	let successMessage = $state('');

	// Bind for delete dialog
	let openDeleteDialog = $state(false);

	// User input data variables for admins
	let changeStaffPassword = $state('');
	let repeatChangeStaffPassword = $state('');

	// Variables for combobox
	let openComboBox = $state(false);
	let triggerRef = $state<HTMLButtonElement>(null!);

	// Owner specific
	let changeStaffRole = $state('');
	let changeStaffDistributor = $state('');

	//Variables to see what inputs are touched, needed for live password error handling
	let changeStaffPasswordTouched = $state(false);
	let repeatChangeStaffPasswordTouched = $state(false);

	// Keeps track of whether the form has been submitted and if the password has changed.
	let formSubmitted = $state(false);

	let errors = $state<Record<string, string>>({});

	// Keeps track of whether the two main requirements have been met ('8 characters' and 'at least 3 of the following:').
	const lengthOk = $derived(changeStaffPassword.length >= 8);
	const groupOk = $derived(groupRules.filter((r) => r.test(changeStaffPassword)).length >= 3); // Counts how many subrequirements have been met and returns true if this count is 3 or above.

	// Keeps track of whether the password meets its requirements and whether the repeated password is correct.
	const newStaffPasswordOk = $derived(lengthOk && groupOk);
	const passwordRepeatOk = $derived(
		changeStaffPassword !== '' && changeStaffPassword === repeatChangeStaffPassword
	);

	// Keeps track of the error status on each input field. Like whether the new password meets the requirements or whether the current password is correct.
	const changeStaffPasswordError = $derived(
		(changeStaffPasswordTouched || formSubmitted) && !newStaffPasswordOk
	);

	const repeatStaffPasswordError = $derived(
		(repeatChangeStaffPasswordTouched || formSubmitted) && !passwordRepeatOk
	);

	// Keeps track of whether password rules status should be shown (colors, red/green)
	const showPasswordRulesStatus = $derived(changeStaffPassword !== '' || formSubmitted);

	/**
	 * Colors a requirement green when it passes and red when it doesn't.
	 * Colors the fourth subrequirement grey with a line through if 3/4 subrequirements are already fulfilled (groupOk).
	 * @param passed Whether the requirement is passed or not.
	 * @param optional Whether the requirement is one of the 4 subrequirements.
	 */

	function ruleClass(passed: boolean, optional = false) {
		if (!showPasswordRulesStatus) return '';
		if (passed) return 'text-green-600';
		if (optional && groupOk && !passed) return 'line-through text-muted-foreground';
		return 'text-red-600';
	}

	const staffPasswordFormOk = $derived(newStaffPasswordOk && passwordRepeatOk);

	function closeAndFocusTrigger() {
		openComboBox = false;
		tick().then(() => {
			triggerRef.focus();
		});
		console.log(currentGroupIntermediate);
	}

	async function handleUpdate(e: SubmitEvent) {
		e.preventDefault();
		// Stops the form from submitting if the password requirements are not met.
		if (!staffPasswordFormOk) return;
		// If nothing is touched, return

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

		// If the form submission was successful, resets the form, displays a success message and refreshes the staff information.
		if (result.type === 'success') {
			//successMessage = (result.data?.message as string) ?? 'User created successfully.';
			toast.success(successMessage);
			errors = {};
			await refreshAll();
		}
	}

	async function handleDelete(e: SubmitEvent) {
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

		// If the form submission was successful, resets the form, displays a success message and refreshes the staff information.
		if (result.type === 'success') {
			//successMessage = (result.data?.message as string) ?? 'User created successfully.';
			toast.success(successMessage);
			//errors = {};
			goto(resolve('/(protected)'));
		}
	}

	// Defines the cancelButton element, so it can be autofocused.
	let cancelButton = $state<HTMLButtonElement | null>(null);
</script>

{#snippet bullet(ok: boolean)}
	{#if ok}
		<CheckIcon class="size-4" />
	{:else}
		<XIcon class="size-4" />
	{/if}
{/snippet}

<svelte:head>
	<title>Staff ({staff.name})</title>
</svelte:head>

<div class="w-full space-y-6 text-left">
	<!-- Back to staff page link -->
	<Button
		variant="link"
		href={resolve('/(protected)/staff')}
		class="text-sm text-muted-foreground hover:underline"
	>
		&larr; Back to Staff
	</Button>

	<div class="container mx-auto space-y-6 p-6">
		<div class="grid grid-cols-1 gap-5 md:grid-cols-3">
			<!-- Staff information -->
			<Card.Root class="md:col-span-1">
				<Card.Header class="flex h-8 items-center">
					<Card.Title>Information for: {wordsToTitleCase(staff.name)}</Card.Title>
				</Card.Header>
				<Card.Content class="flex flex-col gap-0">
					<!-- Email -->
					<dl>
						<div class="flex h-17 items-center justify-between border-b py-2 last:border-0">
							<dt class="text-sm font-normal text-muted-foreground">Email</dt>
							<dd class="text-sm font-medium text-foreground">
								{staff.email}
							</dd>
						</div>
						<!-- Role -->
						<div class="flex h-17 items-center justify-between border-b py-2 last:border-0">
							<Field.Label class="text-sm font-normal text-muted-foreground">Role</Field.Label>
							<div class="text-sm font-medium text-foreground">
								{wordsToTitleCase(staff.role)}
							</div>
						</div>

						<!-- Group -->
						<div class="flex h-17 items-center justify-between border-b py-2 last:border-0">
							<Field.Label class="text-sm font-normal text-muted-foreground"
								>Distributor group</Field.Label
							>
							<div class="text-sm font-medium text-foreground">
								{staff.group}
							</div>
						</div>
						<!-- Updated at -->
						<div class="flex h-17 items-center justify-between border-b py-2 last:border-0">
							<Field.Label class="text-sm font-normal text-muted-foreground"
								>Last updated</Field.Label
							>
							<div class="text-sm font-medium text-foreground">
								<DataTableDate value={staff.updatedAt} />
							</div>
						</div>

						<!-- Created at -->
						<div class="flex h-17 items-center justify-between border-b py-2 last:border-0">
							<Field.Label class="text-sm font-normal text-muted-foreground"
								>Creation date</Field.Label
							>
							<div class="text-sm font-medium text-foreground">
								<DataTableDate value={staff.createdAt} />
							</div>
						</div>
						<!-- UserID -->
						<div class="flex h-17 items-center justify-between border-b py-2 last:border-0">
							<dt class="text-sm font-normal text-muted-foreground">Staff id</dt>
							<dd class="flex items-center gap-1">
								<Button
									variant="ghost"
									size="icon-xs"
									class="h-6 w-6 shrink-0 opacity-100"
									onclick={(e) => {
										e.stopPropagation();
										navigator.clipboard.writeText(String(staff.id));
									}}
								>
									<Copy class="h-3 w-3" />
								</Button>
								<Tooltip.Root disableHoverableContent>
									<Tooltip.Trigger
										class="cursor-default text-sm font-medium text-foreground underline decoration-dotted underline-offset-4"
										>{showableStaffUUID}
									</Tooltip.Trigger>
									<Tooltip.Content class="pointer-events-none">
										<p>{staff.id}</p>
									</Tooltip.Content>
								</Tooltip.Root>
							</dd>
						</div>
					</dl>
				</Card.Content>
			</Card.Root>

			<!-- Edit Staff Placeholder -->
			<Card.Root class="md:col-span-2">
				<Card.Header class="flex h-8 items-center gap-2">
					<Card.Title>Edit Information</Card.Title>
					<Button
						variant="ghost"
						aria-label="Delete staff account"
						class="ml-auto text-destructive"
						size="sm"
						onclick={() => {
							openDeleteDialog = true;
						}}
					>
						<Trash />Delete staff
					</Button>
				</Card.Header>
				<!-- Confirm deletion alert dialog -->
				<AlertDialog.Root bind:open={openDeleteDialog}>
					<form
						method="POST"
						action="?/delete"
						use:enhance
						onsubmit={handleDelete}
						class="flex flex-1 flex-col gap-6"
					>
						<AlertDialog.Content
							// Remove default auto focus and make it focus the cancel button, if it exists.
							onOpenAutoFocus={(e) => {
								e.preventDefault();
								cancelButton?.focus();
							}}
						>
							<AlertDialog.Header>
								<AlertDialog.Title>Delete staff member?</AlertDialog.Title>
								<AlertDialog.Description>Deletion can not be undone!</AlertDialog.Description>
								<Field.Label class="text-sm font-normal text-muted-foreground"
									>Enter your password to confirm deletion</Field.Label
								>
								<Field.Field>
									<Input
										id="currentPasswordForDelete"
										name="confirmPasswordToDelete"
										autocomplete="off"
										type="password"
										placeholder="Enter your password"
										aria-invalid={!!errors?.deletePassword}
									/>
									{#if errors.name}
										<Field.Error>{errors.deletePassword}</Field.Error>
									{/if}
								</Field.Field>
							</AlertDialog.Header>

							<AlertDialog.Footer>
								<AlertDialog.Cancel type="button" bind:ref={cancelButton}>Cancel</AlertDialog.Cancel
								>
								<AlertDialog.Action
									class={buttonVariants({ variant: 'destructive' })}
									type="button"
									onclick={() => {}}
								>
									Continue
								</AlertDialog.Action>
							</AlertDialog.Footer>
						</AlertDialog.Content>
					</form></AlertDialog.Root
				>
				<form
					method="POST"
					action="?/update"
					use:enhance
					onsubmit={handleUpdate}
					class="flex flex-1 flex-col gap-6"
				>
					<Card.Content class="space-y-0">
						<div class="grid md:grid-cols-2">
							<div class="md:pr-4">
								<!-- Name -->
								<Field.Group class="gap-0">
									<div
										class="flex min-h-17 items-center justify-between border-b py-2 last:border-0"
									>
										<Field.Label class="text-sm font-normal text-muted-foreground"
											>Change name</Field.Label
										>
										<div class="w-2/3 shrink-0 text-sm font-medium text-foreground">
											<Field.Field>
												<Input
													id="changeStaffName"
													name="name"
													autocomplete="off"
													type="text"
													placeholder="Enter new name"
													aria-invalid={!!errors?.name}
												/>
												{#if errors.name}
													<Field.Error>{errors.name}</Field.Error>
												{/if}
											</Field.Field>
										</div>
									</div>
									<!-- Email -->
									<div
										class="flex min-h-17 items-center justify-between border-b py-2 last:border-0"
									>
										<Field.Label class="text-sm font-normal text-muted-foreground"
											>Change Email</Field.Label
										>
										<div class="w-2/3 shrink-0 text-sm font-medium text-foreground">
											<Field.Field>
												<Input
													id="changeStaffEmail"
													name="newEmail"
													type="text"
													autocomplete="off"
													placeholder="Enter new User ID"
													aria-invalid={!!errors?.email}
												/>
												{#if errors.email}
													<Field.Error>{errors.email}</Field.Error>
												{/if}
											</Field.Field>
										</div>
									</div>
									<!-- Change password field -->
									<div
										class="flex min-h-17 items-center justify-between border-b py-2 last:border-0"
									>
										<Field.Label class="text-sm font-normal text-muted-foreground"
											>Change password</Field.Label
										>
										<div class="shrink-0text-sm w-2/3 font-medium text-foreground">
											<Field.Field>
												<Input
													id="newPassword"
													name="changeStaffPassword"
													bind:value={changeStaffPassword}
													type="password"
													autocomplete="off"
													placeholder="Enter a new password"
													aria-invalid={!!(errors?.newPassword || changeStaffPasswordError)}
													onblur={() => (changeStaffPasswordTouched = true)}
												/>
												{#if changeStaffPasswordError}
													<Field.Error>The password must fulfill all requirements</Field.Error>
												{:else if errors.changePassword}
													<Field.Error>{errors.changePassword}</Field.Error>
												{/if}
											</Field.Field>
										</div>
									</div>
									<!-- Repeat the new password field -->
									<div
										class="flex min-h-17 items-center justify-between border-b py-2 last:border-0"
									>
										<Field.Label class="text-sm font-normal text-muted-foreground"
											>Repeat new password</Field.Label
										>
										<div class="w-2/3 shrink-0 text-sm font-medium text-foreground">
											<Field.Field>
												<Input
													id="repeatNewPassword"
													name="repeatNewPassword"
													type="password"
													autocomplete="off"
													placeholder="Repeat the password"
													aria-invalid={!!errors?.repeatChangePassword || repeatStaffPasswordError}
													onblur={() => (repeatChangeStaffPasswordTouched = true)}
												/>
												{#if repeatStaffPasswordError}
													<Field.Error>Passwords must match</Field.Error>
												{:else if errors.email}
													<Field.Error>{errors.email}</Field.Error>
												{/if}
											</Field.Field>
										</div>
									</div>
									<!-- Change password field -->
									<div
										class="flex min-h-17 items-center justify-between border-b py-2 last:border-0"
									>
										<Field.Label class="text-sm font-normal text-muted-foreground"
											>Current password</Field.Label
										>
										<div class="w-2/3 shrink-0 text-sm font-medium text-foreground">
											<Field.Field>
												<Input
													id="passwordConfirmation"
													name="passwordConfirmation"
													type="password"
													autocomplete="current-password"
													placeholder="Enter your password"
													aria-invalid={!!errors?.userPassword}
												/>
												{#if errors.userPassword}
													<Field.Error>{errors.userPassword}</Field.Error>
												{/if}
											</Field.Field>
										</div>
									</div>
								</Field.Group>
							</div>
							<div class="md:pl-4">
								<Field.Group class="gap-0">
									{#if role === 'owner'}
										<div
											class="flex min-h-17 items-center justify-between border-b py-2 last:border-0"
										>
											<Field.Label class="text-sm font-normal text-muted-foreground"
												>Change Distributor</Field.Label
											>
											<div class="w-full text-sm font-medium text-foreground">
												<Field.Field class="w-full">
													<Popover.Root bind:open={openComboBox}>
														<Popover.Trigger bind:ref={triggerRef}>
															{#snippet child({ props })}
																<Button
																	{...props}
																	variant="outline"
																	class="w-full justify-between font-normal"
																	role="combobox"
																	aria-expanded={openComboBox}
																>
																	{changeStaffDistributor || currentGroupIntermediate}
																	<ChevronDownIcon class="text-muted-foreground" />
																</Button>
															{/snippet}
														</Popover.Trigger>
														<Popover.Content class="w-(--bits-popover-anchor-width) p-0">
															<Command.Root>
																<Command.Input placeholder="Search distributors..." />
																<Command.List>
																	<Command.Empty>No groups found.</Command.Empty>
																	<Command.Group>
																		{#each groupNames as groups (groups)}
																			<Command.Item
																				value={groups}
																				data-checked={changeStaffDistributor === groups}
																				onSelect={() => {
																					changeStaffDistributor = groups;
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
												</Field.Field>
											</div>
											<input
												type="hidden"
												name="newStaffDistributor"
												value={changeStaffDistributor}
											/>
										</div>
										<div
											class="flex min-h-17 items-center justify-between border-b py-2 last:border-0"
										>
											<Field.Label class="text-sm font-normal text-muted-foreground"
												>Change Role</Field.Label
											>
											<div class="text-sm font-medium text-foreground">
												<Field.Field>
													<Select.Root type="single" bind:value={changeStaffRole}>
														<Select.Trigger class="text-accent-foreground">
															<Select.Value
																class="text-accent-foreground"
																placeholder={wordsToTitleCase(staff.role)}
															/>
														</Select.Trigger>
														<Select.Content>
															<Select.Item value="Supporter">Supporter</Select.Item>
															<Select.Item value="Admin">Admin</Select.Item>
														</Select.Content>
													</Select.Root>
												</Field.Field>
											</div>
										</div>
									{/if}
									<!-- Password rules -->
									<div class="min-h-17 border-b py-3 last:border-0">
										<h2 class="mb-2 font-semibold">Password requirements</h2>
										<ul class="space-y-2 text-muted-foreground">
											<li class={['flex items-center gap-2', ruleClass(lengthOk, false)]}>
												{@render bullet(lengthOk)}
												<!-- Dynamic bullet depending on whether the requirement has been met -->
												At least 8 characters long
											</li>
											<li class={ruleClass(groupOk, false)}>
												<div class="flex items-center gap-2">
													{@render bullet(groupOk)}
													<!-- Dynamic bullet depending on whether the requirement has been met -->
													At least 3 of the following:
												</div>
												<ul class="mt-1.5 space-y-1 pl-6">
													{#each groupRules as rule (rule.id)}
														<!-- Creates a list item for each subrequirement -->
														{@const passed = rule.test(changeStaffPassword)}
														<!-- Checks whether the current subrequirement has been met -->
														<li class={['flex items-center gap-2', ruleClass(passed, true)]}>
															<!-- Gets the color from ruleClass() -->
															{@render bullet(passed)}
															<!-- Dynamic bullet depending on whether the requirement has been met -->
															{rule.label}
														</li>
													{/each}
												</ul>
											</li>
										</ul>
									</div>
								</Field.Group>
							</div>
						</div>
					</Card.Content>
					<!-- Buttons at the bottom right -->
					<Card.Footer class="justify-left mt-auto gap-3">
						<Button type="submit">Confirm edits</Button>
					</Card.Footer>
				</form>
			</Card.Root>

			<!-- Staff item placeholder -->
			<Card.Root class="md:col-span-3">
				<Card.Header>
					<Card.Title>{wordsToTitleCase(test)}</Card.Title>
				</Card.Header>
			</Card.Root>
		</div>
	</div>
</div>
