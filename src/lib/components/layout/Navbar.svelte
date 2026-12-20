<!-- mellow-ui's bar with this site's logo, links and light/dark button. -->
<script lang="ts">
	import { page } from '$app/state';
	import { Home, Photo, Folder, Camera, User, Sun, Moon } from 'svelte-hero-icons';
	import { IconButton, Navbar, type NavItem } from '@msvens/mellow-ui';
	import { getAppState } from '$lib/stores/app.svelte';
	import { theme } from '$lib/stores/theme';
	import Logo from '../ui/Logo.svelte';

	const app = getAppState();

	const links: NavItem[] = [
		{ label: 'Home', href: '/', icon: Home },
		{ label: 'Photo', href: '/photo', icon: Photo },
		{ label: 'Album', href: '/album', icon: Folder },
		{ label: 'Camera', href: '/camera', icon: Camera },
		{ label: 'Guest', href: '/guest', icon: User }
	];

	let dense = $derived(app.uxConfig.denseTopBar);
	let dark = $derived(theme.current === 'dark');
</script>

<Navbar
	brandLabel="Mellowtech Photos"
	currentPath={page.url.pathname}
	endItems={links}
	display="icon"
	{dense}
>
	{#snippet brand()}
		<Logo class="shrink-0 {dense ? 'size-8' : 'size-10'}" />
		<div class="text-base leading-tight font-light tracking-widest uppercase">
			<span class="block">Mellowtech</span>
			<span class="block">Photos</span>
		</div>
	{/snippet}

	{#snippet actions()}
		<IconButton
			icon={dark ? Sun : Moon}
			title={dark ? 'Switch to light theme' : 'Switch to dark theme'}
			size={dense ? 'medium' : 'large'}
			onclick={() => theme.toggle()}
		/>
	{/snippet}
</Navbar>
