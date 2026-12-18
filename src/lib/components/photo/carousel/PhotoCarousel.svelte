<script module lang="ts">
	/** The photo in front when a carousel was last left, so returning to it resumes there. */
	let lastFrontId: string | undefined;
</script>

<script lang="ts">
	import { onMount, tick, untrack } from 'svelte';
	import { MediaQuery } from 'svelte/reactivity';
	import { Icon, Pause, Play } from 'svelte-hero-icons';
	import { photosService } from '$lib/api/services';
	import type { PhotoMetadata, UXConfig } from '$lib/api/types';
	import { spin } from '$lib/attachments/spin';
	import IconButton from '$lib/components/ui/IconButton.svelte';
	import { formatDuration } from '$lib/utils';
	import { createViewport } from '$lib/viewport.svelte';
	import { approach, ringRadius, slotItem, stepAngle, wrapIndex } from './ring';

	interface PhotoCarouselProps {
		photos: PhotoMetadata[];
		/** Cards link to `{linkTo}/{photo.id}`. */
		linkTo: string;
		/**
		 * `flip`: cards stand on edge around the ring, like pages in a Rolodex, and turn over as
		 * they pass the front. `full`: cards face outward, so the front one is seen whole.
		 */
		cardStyle: UXConfig['carouselStyle'];
	}

	let { photos, linkTo, cardStyle }: PhotoCarouselProps = $props();

	// The look of each style, tuned by eye. `cards` is the most in the ring at once; a longer list
	// passes through them. `drift` is photos passing the front per second when left alone.
	const LOOK = {
		flip: {
			desktop: { size: 260, cards: 24 },
			phone: { size: 120, cards: 24 },
			drift: 0.4
		},
		full: {
			desktop: { size: 260, cards: 14 },
			phone: { size: 190, cards: 10 },
			drift: 0.25
		}
	};
	/** `flip`: ring radius, as a multiple of the card size. */
	const FLIP_RADIUS = 1.2;
	/** `full`: pixels between cards. */
	const FULL_GAP = 16;
	/** Degrees the ring leans; negative looks down on it. */
	const TILT = -4;
	/** `flip`: which card, in degrees from the front, the keyboard works on. The card right at the
	 * front is edge-on, so a focus ring there would be invisible. */
	const FLIP_FOCUS_ANGLE = 40;
	/** How fast a flick settles back into the drift, in ms. */
	const MOMENTUM_TAU = 700;
	/** How fast an arrow key's step lands, in ms. */
	const STEP_TAU = 120;
	/** Photos per second: caps a flick, so cards never blur past. */
	const MAX_SPEED = 25;
	/** A frame after a stall (a busy or hidden tab) must not make the ring jump. */
	const MAX_FRAME = 50;

	const reducedMotion = new MediaQuery('(prefers-reduced-motion: reduce)');

	const viewport = createViewport();

	let flip = $derived(cardStyle === 'flip');
	let look = $derived(LOOK[cardStyle][viewport.isPhone ? 'phone' : 'desktop']);
	let cardSize = $derived(look.size);
	// No duplicates: a short list gets fewer cards.
	let slots = $derived(Math.min(look.cards, photos.length));
	let radius = $derived(flip ? cardSize * FLIP_RADIUS : ringRadius(cardSize, FULL_GAP, slots));
	/** Viewing distance in pixels: smaller exaggerates the depth. */
	let perspective = $derived(flip ? cardSize * 11 : 1100);

	const LEAN = Math.sin((TILT * Math.PI) / 180);

	// `full` pushes the ring back by its radius, so the front card is at its real size, and lifts
	// it so that leaning doesn't move that card off centre. `flip` has its clearest cards at the
	// sides, level with the ring's middle, so it stays put.
	let offset = $derived(flip ? { y: 0, z: 0 } : { y: radius * LEAN, z: -radius });

	let height = $derived.by(() => {
		// How far a card reaches from the middle, at a point `z` in front of the ring's centre.
		const reach = (z: number) =>
			((Math.abs(z * LEAN - offset.y) + cardSize / 2) * perspective) / (perspective - z - offset.z);
		const edge = flip ? radius + cardSize / 2 : radius;
		return 2 * Math.max(reach(edge), reach(-edge)) + cardSize * 0.15;
	});

	/** Items between the front and the card that takes keyboard focus. */
	let focusOffset = $derived(flip ? Math.round(FLIP_FOCUS_ANGLE / stepAngle(slots)) : 0);

	let paused = $state(false);
	let keyboardFocus = $state(false);
	let visible = $state(false);
	/** The item facing the viewer. The only per-photo state: cards re-render when it changes. */
	let front = $state(
		untrack(() =>
			Math.max(
				0,
				photos.findIndex((p) => p.id === lastFrontId)
			)
		)
	);

	let cards = $derived(
		Array.from({ length: slots }, (_, slot) => {
			const item = slotItem(slot, front, slots);
			return { slot, item, photo: photos[wrapIndex(item, photos.length)] };
		})
	);

	let restingSpeed = $derived(
		paused || keyboardFocus || reducedMotion.current ? 0 : LOOK[cardStyle].drift
	);

	// The motion itself is deliberately not reactive: it changes every frame and is written
	// straight to the ring's transform.
	let position = untrack(() => front);
	let speed = 0; // photos per second
	let goal: number | undefined; // set by the arrow keys
	let dragging = false;
	let frame: number | undefined;
	let lastTime: number | undefined;

	let root = $state<HTMLElement>();
	let ring = $state<HTMLElement>();

	function paint() {
		if (ring) ring.style.transform = `rotateY(${-position * stepAngle(slots)}deg)`;
		const nearest = Math.round(position);
		if (nearest !== front) front = nearest;
	}

	function tickFrame(time: number) {
		frame = undefined;
		const dt = Math.min(MAX_FRAME, time - (lastTime ?? time));
		lastTime = time;

		if (goal !== undefined) {
			position = approach(position, goal, dt, STEP_TAU);
			speed = 0;
			if (Math.abs(goal - position) < 0.002) {
				position = goal;
				goal = undefined;
			}
		} else if (!dragging) {
			speed = approach(speed, restingSpeed, dt, MOMENTUM_TAU);
			if (restingSpeed === 0 && Math.abs(speed) < 0.01) speed = 0;
			position += (speed * dt) / 1000;
		}
		paint();

		// Nothing left to animate: stop, rather than burn battery on identical frames.
		if (goal !== undefined || (!dragging && (speed !== 0 || restingSpeed !== 0))) wake();
		else lastTime = undefined;
	}

	function wake() {
		if (visible && frame === undefined) frame = requestAnimationFrame(tickFrame);
	}

	$effect(() => {
		void restingSpeed; // a change of pause or focus restarts a ring at rest
		if (!visible) return;
		wake();
		return () => {
			if (frame !== undefined) cancelAnimationFrame(frame);
			frame = lastTime = undefined;
		};
	});

	$effect(() => {
		void slots; // the same position is another angle in a ring of another size
		untrack(paint);
	});

	onMount(() => {
		const observer = new IntersectionObserver(([entry]) => (visible = entry.isIntersecting));
		if (root) observer.observe(root);
		return () => {
			observer.disconnect();
			lastFrontId = photos[wrapIndex(front, photos.length)]?.id;
		};
	});

	/** Photos per pixel of drag, so that the cards follow the finger. */
	const perPixel = () => (flip ? slots / (2 * Math.PI * radius) : 1 / (cardSize + FULL_GAP));

	const drag = spin({
		onStart: () => {
			dragging = true;
			goal = undefined;
		},
		onMove: (dx) => {
			position -= dx * perPixel();
			paint();
		},
		onEnd: (velocity) => {
			dragging = false;
			const flick = reducedMotion.current ? 0 : -velocity * perPixel() * 1000;
			speed = Math.min(MAX_SPEED, Math.max(-MAX_SPEED, flick));
			wake();
		}
	});

	async function step(by: number) {
		goal = Math.round(goal ?? position) + by;
		const target = goal;
		if (reducedMotion.current) {
			position = target;
			goal = undefined;
			paint();
		} else {
			wake();
		}
		// A focused card would otherwise travel out of sight with its focus ring.
		if (keyboardFocus) {
			await tick();
			root
				?.querySelector<HTMLElement>(`[data-slot="${wrapIndex(target + focusOffset, slots)}"]`)
				?.focus({ preventScroll: true });
			// Set here too: whether a scripted focus counts as `:focus-visible` is the browser's guess.
			keyboardFocus = true;
		}
	}

	// An attachment for the same reason as `spin`: the section itself isn't interactive.
	function keyboard(node: HTMLElement) {
		const keydown = (event: KeyboardEvent) => {
			if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
			if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
			event.preventDefault();
			void step(event.key === 'ArrowRight' ? 1 : -1);
		};
		const focusin = (event: FocusEvent) => {
			const el = event.target as HTMLElement;
			keyboardFocus = el.dataset.slot !== undefined && el.matches(':focus-visible');
		};
		const focusout = (event: FocusEvent) => {
			const next = event.relatedTarget as HTMLElement | null;
			if (next?.dataset.slot === undefined) keyboardFocus = false;
		};
		node.addEventListener('keydown', keydown);
		node.addEventListener('focusin', focusin);
		node.addEventListener('focusout', focusout);
		return () => {
			node.removeEventListener('keydown', keydown);
			node.removeEventListener('focusin', focusin);
			node.removeEventListener('focusout', focusout);
		};
	}

	// The 1200px squares only where a card is large and seen whole: 400px thumbs do otherwise.
	const imageUrl = (id: string) =>
		flip || viewport.isPhone ? photosService.getPhotoThumbUrl(id) : photosService.getSquareUrl(id);
</script>

<!-- Both sides of a card show the photo. Turning the second one round keeps it unmirrored. In
     `full` that side is only seen across the ring, and is dimmed to stay in the background. -->
{#snippet face(photo: PhotoMetadata, back: boolean)}
	<div class="absolute inset-0 backface-hidden {back ? 'rotate-y-180' : ''}">
		<img
			src={imageUrl(photo.id)}
			alt={back ? '' : photo.title || photo.fileName}
			draggable="false"
			decoding="async"
			class="h-full w-full rounded-xl bg-gray-200 object-cover dark:bg-gray-800 {back && !flip
				? 'brightness-50'
				: ''}"
		/>
		{#if photo.kind === 'video'}
			<div
				class="absolute top-2 right-2 flex items-center gap-1 rounded bg-black/60 px-1.5 py-0.5 text-xs text-white"
				data-testid="video-badge"
				aria-hidden={back}
			>
				<Icon src={Play} solid class="h-3 w-3" aria-hidden="true" />
				{formatDuration(photo.duration)}
			</div>
		{/if}
	</div>
{/snippet}

{#if photos.length === 0}
	<div class="w-full py-8 text-center text-gray-500">No photos available</div>
{:else}
	<section
		bind:this={root}
		aria-label="Photo carousel"
		aria-roledescription="carousel"
		class="w-full"
		{@attach keyboard}
	>
		<!-- `overflow-clip`, not hidden: a hidden box can still be scrolled by focusing a card. -->
		<div
			class="relative w-full cursor-grab overflow-clip select-none active:cursor-grabbing"
			style="height: {height}px; perspective: {perspective}px"
			{@attach drag}
		>
			<div
				class="absolute top-1/2 left-1/2 transform-3d"
				style="transform: translateY({offset.y}px) translateZ({offset.z}px) rotateX({TILT}deg)"
			>
				<div bind:this={ring} class="transform-3d will-change-transform">
					{#each cards as { slot, item, photo } (slot)}
						<a
							href="{linkTo}/{photo.id}"
							data-slot={slot}
							tabindex={item === front + focusOffset ? 0 : -1}
							class="absolute block rounded-xl transform-3d focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-blue-500"
							style="width: {cardSize}px; height: {cardSize}px; left: {-cardSize /
								2}px; top: {-cardSize / 2}px; transform: rotateY({slot *
								stepAngle(slots)}deg) translateZ({radius}px){flip ? ' rotateY(90deg)' : ''}"
						>
							{@render face(photo, false)}
							{@render face(photo, true)}
						</a>
					{/each}
				</div>
			</div>
		</div>

		{#if !reducedMotion.current}
			<div class="mt-2 flex justify-center">
				<IconButton
					icon={paused ? Play : Pause}
					onclick={() => (paused = !paused)}
					ariaLabel={paused ? 'Start rotation' : 'Pause rotation'}
				/>
			</div>
		{/if}
	</section>
{/if}
