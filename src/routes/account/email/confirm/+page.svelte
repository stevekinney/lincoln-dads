<script lang="ts">
	import { resolve } from '$app/paths';
	let { data, form } = $props();
</script>

{#if form?.confirmed}
	<h1>Email changed</h1>
	<p>Your new address is confirmed. <a href={resolve('/sign-in')}>Sign in with it.</a></p>
{:else if form?.error === 'email_in_use'}
	<h1>That address is already in use</h1>
{:else if form?.error || !data.token}
	<h1>This link has expired</h1>
	<p><a href={resolve('/account/email')}>Start the change again.</a></p>
{:else}
	<h1>Confirm your new email address</h1>
	<form method="POST">
		<input type="hidden" name="token" value={data.token} />
		<button type="submit">Confirm new email</button>
	</form>
{/if}
