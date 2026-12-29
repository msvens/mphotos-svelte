<script lang="ts">
	import { onMount } from 'svelte';
	import { Button, Notice, TextField } from '@msvens/mellow-ui';
	import { page } from '$app/state';
	import { replaceState } from '$app/navigation';
	import { getAppState } from '$lib/stores/app.svelte';
	import { authService, type AuthMethod } from '$lib/api/services';
	import { API_ENDPOINTS } from '$lib/api/config';
	import Divider from '$lib/components/ui/Divider.svelte';

	const app = getAppState();

	const OAUTH_ERROR_MESSAGES: Record<string, string> = {
		unauthorized_email: 'This Google account is not authorized for this site.',
		invalid_state: 'Login session expired. Please try again.',
		exchange_failed: 'Could not complete sign-in with Google. Please try again.'
	};

	let status = $state<'loading' | 'ready' | 'failed'>('loading');
	let authMethod = $state<AuthMethod | null>(null);
	let oauthError = $state('');

	let password = $state('');
	let submitting = $state(false);
	let loginError = $state('');

	onMount(async () => {
		const errorParam = page.url.searchParams.get('error');
		if (errorParam) {
			oauthError = OAUTH_ERROR_MESSAGES[errorParam] ?? 'Sign-in failed. Please try again.';
			replaceState('/account', {}); // strip the ?error= param
		}

		try {
			authMethod = await authService.getAuthMethod();
			status = 'ready';
		} catch {
			status = 'failed';
		}
	});

	async function handleLogin() {
		if (!password.trim()) return;
		submitting = true;
		loginError = '';
		try {
			await app.login(password);
		} catch {
			loginError = 'Incorrect password';
		} finally {
			submitting = false;
		}
	}

	function onPasswordInput() {
		if (loginError) loginError = '';
	}

	function handleGoogleLogin() {
		// Full-page navigation is required for OAuth — never use fetch/XHR here.
		window.location.href = API_ENDPOINTS.loginGoogle;
	}
</script>

<div class="mx-auto max-w-md space-y-8">
	<div class="text-center">
		<h1 class="mb-4 text-2xl font-light">Login</h1>
		<p class="text-fg-muted">Login to edit settings</p>
	</div>

	<Divider />

	<div class="space-y-6">
		{#if oauthError}
			<Notice tone="error">{oauthError}</Notice>
		{/if}

		{#if status === 'loading'}
			<Notice variant="line" class="py-4">Loading…</Notice>
		{:else if status === 'failed'}
			<Notice tone="error">
				Unable to determine login method. Please reload the page or contact the administrator.
			</Notice>
		{:else if authMethod === 'password'}
			{#if loginError}
				<Notice tone="error">{loginError}</Notice>
			{/if}

			<TextField
				label="Password"
				type="password"
				bind:value={password}
				oninput={onPasswordInput}
				onkeydown={(e) => e.key === 'Enter' && handleLogin()}
				placeholder="Enter your password"
				disabled={submitting}
			/>

			<Button
				onclick={handleLogin}
				color="primary"
				variant="outlined"
				fullWidth
				disabled={submitting || !password.trim()}
				class="h-12"
			>
				{submitting ? 'Logging in...' : 'Login'}
			</Button>
		{:else if authMethod === 'google'}
			<Button onclick={handleGoogleLogin} color="primary" variant="outlined" fullWidth class="h-12">
				Sign in with Google
			</Button>
		{/if}
	</div>
</div>
