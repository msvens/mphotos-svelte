// Adds @testing-library/jest-dom matchers (toBeInTheDocument, etc.) to Vitest.
import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { toast } from '@msvens/mellow-ui';

// Shared by all tests in a file.
afterEach(() => {
	toast.dismiss();
	sessionStorage.clear();
});

// Nor IntersectionObserver. Nothing ever comes into view here; tests that need it stub their own.
window.IntersectionObserver = class {
	observe() {}
	unobserve() {}
	disconnect() {}
} as unknown as typeof IntersectionObserver;

// jsdom ships no CSSOM-view module, so `window.matchMedia` is undefined — and Svelte's
// `MediaQuery` calls it in its constructor, so anything using one throws on import.
// This stand-in matches nothing, i.e. desktop and landscape. Tests needing another
// viewport call `setViewport()` from `$lib/test-utils` before rendering.
Object.defineProperty(window, 'matchMedia', {
	writable: true,
	configurable: true,
	value: (query: string) => ({
		matches: false,
		media: query,
		onchange: null,
		// MediaQuery subscribes with `on(q, 'change', …)`, so these must exist.
		addEventListener: () => {},
		removeEventListener: () => {},
		dispatchEvent: () => false
	})
});
