import { fireEvent, render, screen, type SvelteComponentOptions } from '@testing-library/svelte';
import { vi } from 'vitest';
import type { Component } from 'svelte';
import { toast } from '@msvens/mellow-ui';
import { AppState, APP_STATE_KEY } from '$lib/stores/app.svelte';
import { PhotoState, PHOTO_STATE_KEY } from '$lib/stores/photos.svelte';

/**
 * Pretend the viewport is a phone, in portrait and/or prefers reduced motion. Call **before** `render` —
 * `MediaQuery` reads `matchMedia` when it's constructed, which is at mount.
 *
 * `setupTests.ts` installs a stub that matches nothing (desktop, landscape); this
 * replaces it for one test.
 */
export function setViewport({ mobile = false, portrait = false, reducedMotion = false } = {}) {
	vi.stubGlobal('matchMedia', (query: string) => ({
		matches: query.includes('prefers-reduced-motion')
			? reducedMotion
			: query.includes('orientation: portrait')
				? portrait
				: mobile,
		media: query,
		onchange: null,
		addEventListener: () => {},
		removeEventListener: () => {},
		dispatchEvent: () => false
	}));
}

/**
 * Render a component that reads any of the app stores, injecting controlled instances
 * through Svelte context. Pass pre-configured `state` / `photos` (default:
 * fresh instances) and any component `props`.
 *
 * All stores are always injected — components deeper in the tree may reach for any of
 * them, and an unused one costs nothing. The returned stores let tests assert directly
 * (`toast.items[0].severity`, `photos.streamIds`) without mounting anything extra. `toast` is
 * mellow-ui's own, shared by everything; `setupTests.ts` empties it between tests.
 */
export function renderWithApp<Props extends Record<string, unknown>>(
	component: Component<Props>,
	options: { state?: AppState; photos?: PhotoState; props?: Props } = {}
) {
	const state = options.state ?? new AppState();
	const photos = options.photos ?? new PhotoState();
	const result = render(component, {
		props: (options.props ?? {}) as Props,
		context: new Map<symbol, unknown>([
			[APP_STATE_KEY, state],
			[PHOTO_STATE_KEY, photos]
		])
	} as SvelteComponentOptions<Component<Props>>);
	return { ...result, state, toast, photos };
}

/** Click beside the open dialog. Its `<dialog>` element covers that area too. */
export async function clickBesideDialog() {
	const dialog = screen.getByRole('dialog');
	await fireEvent.pointerDown(dialog);
	await fireEvent.click(dialog);
}

/** What the browser does when Escape is pressed in a modal dialog; jsdom doesn't. */
export async function cancelDialog() {
	await fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true }));
}
