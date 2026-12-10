<script lang="ts">
	import type { PageProps } from './$types';
	import * as Card from '$lib/components/ui/card/index.js';
	import * as Select from '$lib/components/ui/select/index.js';
	import { Button } from '$lib/components/ui/button/index.js';
	import { Badge } from '$lib/components/ui/badge/index.js';
	import { enhance } from '$app/forms';
	import * as Field from '$lib/components/ui/field/index.js';
	import { Input } from '$lib/components/ui/input/index.js';
	import { resolve } from '$app/paths';
	import { wordsToTitleCase } from '$lib/utils';
	import { ExternalLink, Copy } from '@lucide/svelte';
	import { goto } from '$app/navigation';
	import * as AlertDialog from '$lib/components/ui/alert-dialog/index.js';
	import { buttonVariants } from '$lib/components/ui/button/index.js';
	import { toast } from 'svelte-sonner';
	import DataTableDate from '$lib/components/ui/data-table/data-table-date.svelte';
	import BackButton from '#lib/components/ui/back-button.svelte';

	let { data }: PageProps = $props();
	let product = $derived(data.product);
	let selectedStatus = $derived(product.status);
	let dialogOpen = $state(false);

	const statusOptions = [
		{ value: 'active', label: 'Active' },
		{ value: 'inactive', label: 'Inactive' },
		{ value: 'archived', label: 'Archived' }
	];

	let selectedScope = $state('all subscriptions');

	const licenseOptions = $derived([
		{ value: 'all', label: 'all subscriptions' },
		...data.subscriptions.map((sub) => ({
			value: String(sub.licenseKey),
			label: sub.licenseKey
		}))
	]);
</script>

<svelte:head>
	<title>Product ({product.serialNumber})</title>
</svelte:head>

<div class="container mx-auto space-y-6">
	<BackButton
		defaultTitle="Products"
		defaultHref={resolve('/(protected)/[[demo=demo]]/products', { demo: data.demo })}
	/>

	<div class="grid grid-cols-1 gap-6 md:grid-cols-3">
		<!------------------------------ Product Statistics ------------------------------>
		<Card.Root class="md:col-span-1">
			<Card.Header>
				<Card.Title>Product: {product.serialNumber}</Card.Title>
			</Card.Header>
			<Card.Content class="space-y-2">
				<div class="flex items-center justify-between border-b py-2 last:border-0">
					<!-- Serial Number -->
					<dt class="text-sm font-normal text-muted-foreground">Serial Number</dt>
					<dd class="group flex items-center gap-1 text-sm font-medium text-foreground">
						<Button
							variant="ghost"
							size="icon-xs"
							class="h-6 w-6 shrink-0 opacity-0 transition-opacity group-hover:opacity-100"
							onclick={async (e) => {
								e.stopPropagation();
								try {
									await navigator.clipboard.writeText(String(product.serialNumber));
									toast.success('Successfully copied to clipboard.');
								} catch {
									toast.error('Failed to copy to clipboard! Check browser permissions.');
								}
							}}
						>
							<Copy class="h-3 w-3" />
						</Button>
						{product.serialNumber}
					</dd>
				</div>

				<!-- Activity Status -->
				<div class="flex items-center justify-between border-b py-2 last:border-0">
					<dt class="text-sm font-normal text-muted-foreground">Activity Status</dt>
					<dd class="text-sm font-medium text-foreground">
						{#if product.status == 'active'}
							<Badge class="bg-green-50 text-green-700 dark:bg-green-950 dark:text-green-300">
								Active
							</Badge>
						{:else if product.status == 'inactive'}
							<Badge class="bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300">
								Inactive
							</Badge>
						{:else}
							<Badge class="bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300">
								Archived
							</Badge>
						{/if}
					</dd>
				</div>

				<!-- Created at -->
				<div class="flex items-center justify-between border-b py-2 last:border-0">
					<dt class="text-sm font-normal text-muted-foreground">Created At</dt>
					<dd class="text-sm font-medium text-foreground">
						<DataTableDate value={product.createdAt} />
					</dd>
				</div>

				<!-- Updated at -->
				<div class="flex items-center justify-between border-b py-2 last:border-0">
					<dt class="text-sm font-normal text-muted-foreground">Updated At</dt>
					<dd class="text-sm font-medium text-foreground">
						<DataTableDate value={product.updatedAt} />
					</dd>
				</div>

				<!-- Subscribers -->
			</Card.Content>
		</Card.Root>

		<!------------------------------ Edit product  ------------------------------>
		<Card.Root class="md:col-span-2">
			<Card.Header>
				<Card.Title>Edit Product</Card.Title>
			</Card.Header>
			<Card.Content class="space-y-2">
				<!------ Choose License key ------>
				<form
					id="product-edit-form"
					method="POST"
					use:enhance={() => {
						return async ({ result, update }) => {
							if (result.type === 'success') {
								dialogOpen = false;
							}

							await update();
						};
					}}
					class="space-y-4"
				>
					<div class="flex items-center justify-between border-b py-2 last:border-0">
						<dt class="text-sm font-normal text-muted-foreground">Choose License key</dt>
						<dd class="text-sm font-normal text-foreground">
							<Field.Field>
								<Select.Root type="single" name="targetScope" bind:value={selectedScope}>
									<Select.Trigger class="w-full max-w-48">
										<Select.Value />
									</Select.Trigger>
									<Select.Content>
										{#each licenseOptions as option (option.value)}
											<Select.Item value={option.value} label={String(option.label)}>
												{option.label}
											</Select.Item>
										{/each}
									</Select.Content>
								</Select.Root>
							</Field.Field>
						</dd>
					</div>

					<!------ Activity Status ------>
					<div class="flex items-center justify-between border-b py-2 last:border-0">
						<dt class="text-sm font-normal text-muted-foreground">Activity Status</dt>
						<dd class="text-sm font-medium text-foreground">
							<Select.Root type="single" name="status" bind:value={selectedStatus}>
								<Select.Trigger class="w-full max-w-48">
									<Select.Value />
								</Select.Trigger>
								<Select.Content>
									{#each statusOptions as option (option.value)}
										<Select.Item value={option.value} label={option.label}>
											{option.label}
										</Select.Item>
									{/each}
								</Select.Content>
							</Select.Root>
						</dd>
					</div>

					<!------ Change license key ------>
					<div class="flex items-center justify-between border-b py-2 last:border-0">
						<dt class="text-sm font-normal text-muted-foreground">License key</dt>
						<dd class="text-sm font-medium text-foreground">
							<Field.Field class="border-b py-2 last:border-0">
								<Input
									id="licenseKey"
									name="newLicenseKey"
									type="text"
									placeholder={selectedScope === 'all'
										? 'Not available for all subscriptions'
										: 'Write new license key here'}
									disabled={selectedScope === 'all'}
								/>
							</Field.Field>
						</dd>
					</div>

					<!------ Confirm button ------>
					<AlertDialog.Root bind:open={dialogOpen}>
						<AlertDialog.Trigger type="button" class={buttonVariants({ variant: 'outline' })}>
							Confirm Edits
						</AlertDialog.Trigger>
						<AlertDialog.Content>
							<AlertDialog.Header>
								<AlertDialog.Title>Are you sure?</AlertDialog.Title>
								<AlertDialog.Description>
									This action will be permanent, are you sure?
								</AlertDialog.Description>
							</AlertDialog.Header>
							<AlertDialog.Footer>
								<AlertDialog.Cancel type="button">Cancel</AlertDialog.Cancel>
								<AlertDialog.Action type="submit" form="product-edit-form">
									Continue
								</AlertDialog.Action>
							</AlertDialog.Footer>
						</AlertDialog.Content>
					</AlertDialog.Root>
				</form>
			</Card.Content>
		</Card.Root>

		<!------------------------------ Product Subscriptions ------------------------------>
		<Card.Root class="md:col-span-5">
			<Card.Header>
				<Card.Title>Subscriptions</Card.Title>
			</Card.Header>

			<Card.Content>
				{#if data.subscriptions && data.subscriptions.length > 0}
					<div class="grid grid-cols-[repeat(3,minmax(275px,1fr))] gap-4">
						{#each data.subscriptions as subscription, i (subscription.licenseKey)}
							<Card.Root class="relative flex-1 overflow-visible rounded-sm">
								<Badge class="absolute -top-2 -left-2 w-5">{i + 1}</Badge>
								<Card.Content>
									<dl class="grid gap-2">
										<!-- License Key -->
										<div class="flex items-center justify-between">
											<dt class="text-sm font-normal text-muted-foreground">License Key</dt>
											<dd
												class="group inline-flex items-center gap-2 font-mono text-sm font-medium text-foreground"
											>
												<Button
													variant="ghost"
													size="icon-xs"
													class="h-6 w-6 shrink-0 opacity-0 transition-opacity group-hover:opacity-100"
													onclick={async (e) => {
														e.stopPropagation();
														try {
															await navigator.clipboard.writeText(String(subscription.licenseKey));
															toast.success('Successfully copied to clipboard.');
														} catch {
															toast.error(
																'Failed to copy to clipboard! Check browser permissions.'
															);
														}
													}}
												>
													<Copy class="h-3 w-3" />
												</Button>
												<span>{subscription.licenseKey}</span>
												<!-- Button to go to product -->
												<Button
													variant="outline"
													size="icon-xs"
													onclick={() => {
														goto(
															resolve('/(protected)/[[demo=demo]]/subscriptions/[licenseKey]', {
																demo: data.demo,
																licenseKey: String(subscription.licenseKey)
															})
														);
													}}
												>
													<ExternalLink />
												</Button>
											</dd>
										</div>
										<!-- End User ID -->
										<div class="flex items-center justify-between">
											<dt class="text-sm font-normal text-muted-foreground">End User ID</dt>
											<dd
												class="group inline-flex items-center gap-2 font-mono text-sm font-medium text-foreground"
											>
												<Button
													variant="ghost"
													size="icon-xs"
													class="h-6 w-6 shrink-0 opacity-0 transition-opacity group-hover:opacity-100"
													onclick={async (e) => {
														e.stopPropagation();
														try {
															await navigator.clipboard.writeText(String(subscription.userId));
															toast.success('Successfully copied to clipboard.');
														} catch {
															toast.error(
																'Failed to copy to clipboard! Check browser permissions.'
															);
														}
													}}
												>
													<Copy class="h-3 w-3" />
												</Button>
												<span>{subscription.userId}</span>
												<!-- Button to go to product -->
												<Button
													variant="outline"
													size="icon-xs"
													onclick={() => {
														goto(
															resolve('/(protected)/[[demo=demo]]/users/[id]', {
																demo: data.demo,
																id: String(subscription.userId)
															})
														);
													}}
												>
													<ExternalLink />
												</Button>
											</dd>
										</div>
										<!-- Subscription Type -->
										<div class="flex items-center justify-between">
											<dt class="text-sm font-normal text-muted-foreground">Subscription Type</dt>
											<dd
												class="group inline-flex items-center gap-2 font-mono text-sm font-medium text-foreground"
											>
												<Button
													variant="ghost"
													size="icon-xs"
													class="h-6 w-6 shrink-0 opacity-0 transition-opacity group-hover:opacity-100"
													onclick={async (e) => {
														e.stopPropagation();
														try {
															await navigator.clipboard.writeText(String(subscription.type));
															toast.success('Successfully copied to clipboard.');
														} catch {
															toast.error(
																'Failed to copy to clipboard! Check browser permissions.'
															);
														}
													}}
												>
													<Copy class="h-3 w-3" />
												</Button>
												<span>{wordsToTitleCase(subscription.type)}</span>
											</dd>
										</div>
									</dl>
								</Card.Content>
							</Card.Root>
						{/each}
					</div>
				{:else}
					<p class="rounded-lg border border-dashed py-6 text-center text-sm text-muted-foreground">
						No subscriptions found for this product.
					</p>
				{/if}
			</Card.Content>
		</Card.Root>
	</div>
</div>
