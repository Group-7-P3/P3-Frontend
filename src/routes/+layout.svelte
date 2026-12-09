<script lang="ts">
	import { onMount } from 'svelte';
	import type { LayoutProps } from './$types';
	import { beforeNavigate, afterNavigate } from '$app/navigation';
	import { navHistory } from '$lib/history.svelte';

	let { children }: LayoutProps = $props();
	let outgoingTitle = '';

	beforeNavigate(() => {
		outgoingTitle = document.title;
	});

	afterNavigate((navigation) => {
		const { from, to } = navigation;

		if (navHistory.consumeNextNavigationAsReplace()) return;

		if (navHistory.isGoingBack) {
			navHistory.isGoingBack = false;
			if (from && to && from.url.pathname + from.url.search !== to.url.pathname + to.url.search) {
				navHistory.pop();
			}
			return;
		}

		if (!from || !to || from.url.pathname === to.url.pathname) return;

		if (navigation.type === 'popstate' && navigation.delta && navigation.delta < 0) {
			navHistory.truncate(navigation.delta);
			return;
		}

		navHistory.push({
			title: outgoingTitle.trim() || from.url.pathname,
			url: from.url.pathname + from.url.search
		});
	});

	onMount(() => {
		navHistory.restore();

		const handleDragStart = (e: DragEvent) => {
			const target = (e.target as HTMLElement)?.closest?.('a, img');
			if (!target) return;
			e.preventDefault();
		};

		window.addEventListener('dragstart', handleDragStart);

		return () => {
			window.removeEventListener('dragstart', handleDragStart);
		};
	});
</script>

{@render children()}
