<script lang="ts">
	import { navHistory } from '#lib/history.svelte.ts';
	import { resolve } from '$app/paths';
	import Button from './button/button.svelte';

	interface Props {
		defaultTitle: string;
		defaultHref: string;
	}

	let { defaultTitle, defaultHref }: Props = $props();
</script>

{#if navHistory.previous}
	<Button
		variant="link"
		class="px-2 text-sm text-muted-foreground hover:underline"
		onclick={() => navHistory.goBack()}
	>
		&larr; Back to {navHistory.previous.title}
	</Button>
{:else}
	<Button
		variant="link"
		class="px-2 text-sm text-muted-foreground hover:underline"
		href={resolve(defaultHref)}
	>
		&larr; Back to {defaultTitle}
	</Button>
{/if}
