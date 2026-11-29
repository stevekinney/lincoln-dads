<script lang="ts">
	import { onMount } from 'svelte';
	import { authClient } from '#lib/auth-client.ts';

	let { data } = $props();
	let status = $state('idle');
	// Buttons only work once the page has hydrated; tests wait for this flag.
	let hydrated = $state(false);
	onMount(() => {
		hydrated = true;
	});
	// Enrollment runs once. After it, the person verifies with the passkey they enrolled.
	let justEnrolled = $state(false);
	const enrolled = $derived(data.enrolled || justEnrolled);

	function describe(error: { message?: string }): string {
		return `error: ${error.message ?? 'unknown'}`;
	}

	async function enroll() {
		status = 'working';
		const result = await authClient.passkey.addPasskey();
		if (result?.error) {
			status = describe(result.error);
			return;
		}
		justEnrolled = true;
		status = 'enrolled';
	}

	async function verify() {
		status = 'working';
		const result = await authClient.signIn.passkey();
		status = result.error ? describe(result.error) : 'verified';
	}
</script>

<h1>Administrator passkey</h1>

{#if enrolled}
	<p>Verify with your passkey to use the administrator pages.</p>
	<button type="button" onclick={verify}>Verify with passkey</button>
{:else}
	<p>Enroll a passkey. You need one before you can use the administrator pages.</p>
	<button type="button" onclick={enroll}>Enroll a passkey</button>
{/if}

<p role="status" data-testid="passkey-status" data-hydrated={hydrated}>{status}</p>
