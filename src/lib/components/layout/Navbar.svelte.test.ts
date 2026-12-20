import { describe, it, expect, vi } from 'vitest';
import { screen, fireEvent } from '@testing-library/svelte';
import { theme } from '$lib/stores/theme';
import { renderWithApp } from '$lib/test-utils';
import Navbar from './Navbar.svelte';

// Navbar reads the current path from $app/state; provide a stub inside an album.
vi.mock('$app/state', () => ({ page: { url: new URL('http://localhost/album/a1') } }));

describe('Navbar', () => {
	it('renders the brand and a link to every destination', () => {
		renderWithApp(Navbar);

		expect(screen.getByRole('link', { name: 'Mellowtech Photos' })).toHaveAttribute('href', '/');
		const hrefs = screen.getAllByRole('link').map((a) => a.getAttribute('href'));
		for (const href of ['/', '/photo', '/album', '/camera', '/guest']) {
			expect(hrefs).toContain(href);
		}
	});

	it('marks the section being shown', () => {
		renderWithApp(Navbar);

		expect(screen.getAllByRole('link', { name: 'Album' })[0]).toHaveAttribute('aria-current');
		expect(screen.getAllByRole('link', { name: 'Home' })[0]).not.toHaveAttribute('aria-current');
	});

	// The theme defaults to light here: no stored choice, and matchMedia matches nothing.
	it('flips the theme when the toggle is clicked', async () => {
		renderWithApp(Navbar);

		await fireEvent.click(screen.getByRole('button', { name: 'Switch to dark theme' }));

		expect(theme.current).toBe('dark');
		expect(
			await screen.findByRole('button', { name: 'Switch to light theme' })
		).toBeInTheDocument();
	});
});
