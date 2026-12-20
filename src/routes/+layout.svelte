<script lang="ts">
	import { onMount } from 'svelte';
	import './layout.css';
	import { Footer, preventFieldZoom, Toaster } from '@msvens/mellow-ui';
	import favicon from '$lib/assets/favicon.svg';
	import { setAppState } from '$lib/stores/app.svelte';
	import { setPhotoState } from '$lib/stores/photos.svelte';
	import { theme } from '$lib/stores/theme';
	import Navbar from '$lib/components/layout/Navbar.svelte';
	import UnsavedSettings from '$lib/components/layout/UnsavedSettings.svelte';

	let { children } = $props();

	const app = setAppState();
	setPhotoState();

	onMount(() => {
		app.init();
		preventFieldZoom();
		return theme.init();
	});
</script>

<svelte:head><link rel="icon" href={favicon} /></svelte:head>

<!--
	--nav-height is the height of mellow-ui's Navbar: 65px normal, 49px dense. The sticky nav clears
	content itself; only the photo deck and the crop pages need the number, for their min-height.
-->
<div
	class="flex min-h-screen flex-col"
	style="--nav-height: {app.uxConfig.denseTopBar ? '49px' : '65px'}"
>
	<Navbar />
	<div class="flex-grow">
		<main class="mx-auto w-full px-4">
			{@render children()}
		</main>
	</div>
	<Footer
		links={[
			{ href: '/about', label: 'About' },
			{ href: '/', label: 'Mellowtech.org' },
			{ href: '/account', label: 'Account' }
		]}
		dense={app.uxConfig.denseBottomBar}
	/>
	<UnsavedSettings />
</div>

<Toaster />
