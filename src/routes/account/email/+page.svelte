<script lang="ts">
	let { data, form } = $props();
</script>

<h1>Change your email</h1>
<p>Your email is <strong data-testid="current-email">{data.email}</strong>.</p>

{#if form?.requested}
	<p>Check the new address for a confirmation link. Your email changes when you confirm it.</p>
{:else}
	<form method="POST">
		<label>
			New email
			<input name="newEmail" type="email" autocomplete="email" required />
		</label>
		{#if form?.error === 'email_in_use'}
			<p role="alert">email_in_use: another person already uses that address.</p>
		{:else if form?.error === 'invalid_email'}
			<p role="alert">Enter a valid email address.</p>
		{/if}
		<button type="submit">Send confirmation</button>
	</form>
{/if}
