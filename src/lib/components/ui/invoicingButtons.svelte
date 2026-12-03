<script lang="ts">
	import { Button } from '$lib/components/ui/button/index.js';

	let { row } = $props();

    function markSent() {
        // Logic to mark subscription as having received an invoice
	}

    function markReceived() {
        // Logic to mark subscription as having paid an invoice
	}
</script>

<div class="flex gap-2">
	<Button size="sm" variant="outline" onclick={() => markSent()}>Invoice sent</Button>
	<Button size="sm" variant="outline" onclick={() => markReceived()}>Invoice received</Button>
</div>
