<script lang="ts">
	import EllipsisIcon from '@lucide/svelte/icons/ellipsis';
	import { Button } from '$lib/components/ui/button/index.js';
	import * as DropdownMenu from '$lib/components/ui/dropdown-menu/index.js';
	import type { RowData } from '@tanstack/svelte-table';
	import type { DataTableActionType } from './data-table-types';
	import Ellipsis from '@lucide/svelte/icons/ellipsis';

	interface Props {
		row: RowData;
		actions: DataTableActionType[];
	}

	let { row, actions }: Props = $props();
</script>

<DropdownMenu.Root>
	<DropdownMenu.Trigger>
		{#snippet child({ props })}
			<Button {...props} variant="ghost" size="icon" class="relative size-8 p-0">
				<span class="sr-only"><Ellipsis /></span>
				<EllipsisIcon />
			</Button>
		{/snippet}
	</DropdownMenu.Trigger>
	<DropdownMenu.Content>
		<DropdownMenu.Group>
			<DropdownMenu.Label>Actions</DropdownMenu.Label>
			{#each actions.filter((a) => (a.hide ? a.hide(row) : true)) as action (action.key)}
				<DropdownMenu.Item
					onclick={() => action.onClick?.(row)}
					disabled={action.disabled?.(row) ?? false}
				>
					{@const Icon = action.icon}
					<Icon />{action.label}
				</DropdownMenu.Item>
			{/each}
		</DropdownMenu.Group>
	</DropdownMenu.Content>
</DropdownMenu.Root>
