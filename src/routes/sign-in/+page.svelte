<script lang="ts">
	let { data, form } = $props();
</script>

<h1>Sign in</h1>

{#if form?.requested}
	<p>Check your email. If the address can sign in, a link is on its way.</p>
{:else}
	<form method="POST">
		<label>
			Email
			<input name="email" type="email" autocomplete="email" required />
		</label>
		<input type="hidden" name="returnTo" value={data.returnTo} />
		{#if form?.error === 'invalid_email'}
			<p role="alert">Enter a valid email address.</p>
		{/if}
		<button type="submit">Email me a link</button>
	</form>
{/if}
