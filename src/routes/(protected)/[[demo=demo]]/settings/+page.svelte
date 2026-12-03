<script lang="ts">
	import EmailForm from '#lib/components/ui/email-form.svelte';
	import PasswordForm from '#lib/components/ui/password-form.svelte';
	import CalendarForm from './calendar-form.svelte';
</script>

<svelte:head>
	<title>Settings</title>
</svelte:head>

<div class="flex w-full gap-6">
	<EmailForm/>
	<PasswordForm/>
</div>
<div class="flex w-full gap-6">
	<CalendarForm/>
</div>
