<script lang="ts">
	import { Link } from '@msvens/mellow-ui';
	import PageSpacing from '$lib/components/layout/PageSpacing.svelte';
	import Logo from '$lib/components/ui/Logo.svelte';
</script>

<PageSpacing />

<div class="mx-auto max-w-3xl px-4 py-8">
	<div class="mx-auto mb-12 w-[200px]">
		<Logo />
	</div>

	<p class="mb-4 text-base leading-relaxed">
		Mellowtech Photos is my personal photoblog. It also serves as the homepage for mellowtech (<Link
			href="#mellowtech">see below</Link
		>). There are a lot of photo blogs out there - instagram, flickr, photobucket, etc. None,
		however did what I exactly wanted. Namely to
	</p>

	<ul class="mb-6 list-disc space-y-2 pl-6 text-lg">
		<li>Take full advantage of exif information stored typically in your jpegs</li>
		<li>All editing (including meta information) done in lightroom</li>
		<li>Offer a tight integration with Google Drive</li>
	</ul>

	<p class="mb-4 text-base leading-relaxed">
		You can also find my full resume at
		<Link href="https://resume.msvens.com/" target="_blank" rel="noopener noreferrer"
			>resume.msvens.com</Link
		>.
	</p>

	<h2 class="mt-8 mb-4 text-2xl font-semibold">Technical Detail</h2>

	<p class="mb-4 text-base leading-relaxed">
		This website uses Go for the backend and Svelte/SvelteKit as its frontend. You can find the code
		in the following projects
	</p>

	<ul class="mb-6 list-disc space-y-2 pl-6 text-lg">
		<li><Link href="https://github.com/msvens/mphotos">mphotos</Link> - backend service</li>
		<li>
			<Link href="https://github.com/msvens/mphotos-svelte">mphotos-svelte</Link> - SvelteKit frontend
		</li>
		<li>
			<Link href="https://github.com/msvens/mdrive">mdrive</Link> - simplified google drive access
		</li>
		<li>
			<Link href="https://github.com/msvens/mexif">mexif</Link> - extract exif information from images
		</li>
	</ul>

	<p class="mb-4 text-base leading-relaxed">The frontend is built using:</p>

	<ul class="mb-6 list-disc space-y-2 pl-6 text-lg">
		<li><Link href="https://kit.svelte.dev">SvelteKit</Link> with a static adapter</li>
		<li><Link href="https://svelte.dev">Svelte 5</Link> (runes)</li>
		<li><Link href="https://www.typescriptlang.org">TypeScript</Link></li>
		<li><Link href="https://tailwindcss.com">Tailwind CSS v4</Link></li>
		<li><Link href="https://heroicons.com">Heroicons</Link></li>
	</ul>

	<p class="mb-4 text-base leading-relaxed">
		A big thanks to the following libraries and tools that made this project possible:
	</p>

	<ul class="mb-6 list-disc space-y-2 pl-6 text-lg">
		<li><Link href="https://exiftool.org">exiftool</Link></li>
		<li>
			<Link href="https://libvips.github.io/libvips/API/current/Using-vipsthumbnail.md.html"
				>libvips</Link
			>
		</li>
		<li><Link href="https://github.com/gorilla/sessions">gorilla sessions</Link></li>
	</ul>

	<h2 id="mellowtech" class="mt-8 mb-4 text-2xl font-semibold">Mellowtech</h2>

	<p class="mb-4 text-base leading-relaxed">
		mellowtech came into existence back in 2002 when Martin Svensson and Rickard Cöster (then 2 phd
		studends) decided to start a software company. A great deal of time was spent on finding a good
		name, in the end we ended up with mellow - we thought it captured what we were about. A lot of
		relaxing and at the same time producing solid (actually another name we had in mind) and mature
		code. As with many other grand ideas running a company while doing your phd did not turn out to
		be the best of ideas, especially since we mostly wanted to create cool stuff.
	</p>

	<p class="mb-4 text-base leading-relaxed">
		In the end one the company died but the idea of mellowtech prevailed. It has been a playground
		for fiddling with things such as, disc based search and sort, key-value stores, social graphs,
		oauth & openid and blog sofware. Some of it has lived for a very long time while other stuff
		have been developed recently.
	</p>
</div>
