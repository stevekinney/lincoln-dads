<script lang="ts">
	import { resolve } from '$app/paths';
	let { data, form } = $props();
</script>

{#if form?.expired || !data.token}
	<h1>This link has expired</h1>
	<p>
		A sign-in link works once and for 15 minutes. <a href={resolve('/sign-in')}>
			Request a new one.
		</a>
	</p>
{:else}
	<h1>Finish signing in</h1>
	<form method="POST">
		<input type="hidden" name="token" value={data.token} />
		<input type="hidden" name="returnTo" value={data.returnTo} />
		<button type="submit">Finish signing in</button>
	</form>
{/if}
