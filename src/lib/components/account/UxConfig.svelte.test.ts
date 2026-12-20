import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, fireEvent } from '@testing-library/svelte';
import { albumsService, userService } from '$lib/api/services';
import { AppState, defaultUXConfig } from '$lib/stores/app.svelte';
import { renderWithApp } from '$lib/test-utils';
import { PhotoOrder, type Album, type UXConfig, type User } from '$lib/api/types';
import UxConfig from './UxConfig.svelte';

vi.mock('$lib/api/services', () => ({
	authService: { isLoggedIn: vi.fn() },
	userService: {
		getUser: vi.fn(),
		getUserConfig: vi.fn(),
		updateUserConfig: vi.fn(),
		updatePhotostream: vi.fn()
	},
	guestsService: { isGuest: vi.fn(), getGuest: vi.fn() },
	albumsService: { getAlbums: vi.fn() }
}));

const mockUser: User = { name: 'Martin', bio: '', pic: '', photoStreamAlbumId: '' };

const albums: Album[] = [
	{ id: 'a1', name: 'Summer', description: '', coverPic: '', code: '', orderBy: PhotoOrder.None },
	{ id: 'a2', name: 'Winter', description: '', coverPic: '', code: '', orderBy: PhotoOrder.None }
];

/** An AppState populated as it would be behind the page's loading gate. */
function loggedInState(config: Partial<UXConfig> = {}, album = ''): AppState {
	const s = new AppState();
	s.uxConfig = { ...defaultUXConfig, ...config };
	// The photostream album is a user property now, not part of the UX-config blob.
	s.user = { ...mockUser, photoStreamAlbumId: album };
	s.isUser = true;
	s.loading = false;
	return s;
}

beforeEach(() => {
	vi.mocked(albumsService.getAlbums).mockReset().mockResolvedValue(albums);
	vi.mocked(userService.updateUserConfig).mockReset();
	vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('UxConfig', () => {
	describe('seeding from the store', () => {
		it('prefills every control from app.uxConfig', async () => {
			renderWithApp(UxConfig, {
				state: loggedInState({
					photoGridCols: 5,
					photoGridSpacing: 10,
					showBio: true,
					denseTopBar: true,
					denseBottomBar: false,
					photoBorders: 'all'
				})
			});

			expect(screen.getByLabelText('Grid Columns')).toHaveValue(5);
			expect(screen.getByRole('combobox', { name: /Grid Spacing/ })).toHaveTextContent('Normal');
			expect(screen.getByLabelText('Show Bio')).toBeChecked();
			expect(screen.getByLabelText('Dense Topbar')).toBeChecked();
			expect(screen.getByLabelText('Dense Bottombar')).not.toBeChecked();
			expect(screen.getByRole('radiogroup', { name: 'Photo Borders' })).toBeInTheDocument();
			expect(screen.getByLabelText('All')).toBeChecked();
		});

		it('shows "None" for a default config rather than the placeholder', async () => {
			// Regression guard: the default used to be 1, which matches no option, so the
			// control rendered "Select..." and looked unset.
			renderWithApp(UxConfig, { state: loggedInState() });

			expect(screen.getByRole('combobox', { name: /Grid Spacing/ })).toHaveTextContent('None');
		});

		it('populates the photostream album from the user', async () => {
			renderWithApp(UxConfig, { state: loggedInState({}, 'a2') });

			expect(await screen.findByRole('combobox', { name: /Photostream Album/ })).toHaveTextContent(
				'Winter'
			);
		});

		it('survives a failed album fetch', async () => {
			vi.mocked(albumsService.getAlbums).mockRejectedValue(new Error('boom'));
			renderWithApp(UxConfig, { state: loggedInState() });

			expect(await screen.findByRole('combobox', { name: /Photostream Album/ })).toHaveTextContent(
				'Select an album...'
			);
			expect(screen.getByLabelText('Show Bio')).toBeEnabled();
		});
	});

	describe('trying out', () => {
		it('uses a change right away, without saving it', async () => {
			const { state } = renderWithApp(UxConfig, { state: loggedInState() });

			await fireEvent.click(screen.getByText('Dense Topbar'));

			expect(state.uxConfig.denseTopBar).toBe(true);
			expect(state.hasDraft).toBe(true);
			expect(userService.updateUserConfig).not.toHaveBeenCalled();
		});

		it('shows the saved settings again when the changes are discarded', async () => {
			const { state } = renderWithApp(UxConfig, { state: loggedInState({ photoGridCols: 5 }) });
			await fireEvent.click(screen.getByLabelText('Show Bio'));
			await fireEvent.input(screen.getByLabelText('Grid Columns'), { target: { value: '8' } });

			state.discardDraft();

			await vi.waitFor(() => expect(screen.getByLabelText('Grid Columns')).toHaveValue(5));
			expect(screen.getByLabelText('Show Bio')).toBeChecked();
		});

		it('shows the landing page as a visitor once the gallery is changed', async () => {
			const { state, photos } = renderWithApp(UxConfig, { state: loggedInState() });
			await fireEvent.click(screen.getByText('Dense Topbar'));
			expect(photos.viewAsVisitor).toBe(false);

			await fireEvent.click(screen.getByLabelText('Carousel on mobile only'));

			expect(state.uxConfig.photoGallery).toBe('carousel-mobile');
			expect(photos.viewAsVisitor).toBe(true);
		});

		it('enables the carousel style only when a carousel is chosen', async () => {
			const { state } = renderWithApp(UxConfig, { state: loggedInState() });
			expect(screen.getByLabelText('Full cards')).toBeDisabled();

			await fireEvent.click(screen.getByLabelText('Carousel'));
			expect(screen.getByLabelText('Full cards')).toBeEnabled();
			expect(screen.getByLabelText('Flipping cards')).toBeChecked();
			await fireEvent.click(screen.getByLabelText('Full cards'));

			expect(state.uxConfig).toMatchObject({ photoGallery: 'carousel', carouselStyle: 'full' });
		});

		it('shows the chosen photostream album, but leaves the one in use alone', async () => {
			const { state } = renderWithApp(UxConfig, { state: loggedInState({}, 'a1') });
			const combo = await screen.findByRole('combobox', { name: /Photostream Album/ });

			await fireEvent.click(combo);
			await fireEvent.click(screen.getByRole('option', { name: 'Winter' }));

			expect(combo).toHaveTextContent('Winter');
			expect(state.hasDraft).toBe(true);
			expect(state.user.photoStreamAlbumId).toBe('a1');
		});
	});

	describe('grid columns', () => {
		const field = () => screen.getByLabelText('Grid Columns');

		it.each([
			['999', 12],
			['-4', 1]
		])('turns %s into %s', async (value, expected) => {
			const { state } = renderWithApp(UxConfig, { state: loggedInState({ photoGridCols: 5 }) });
			await fireEvent.input(field(), { target: { value } });
			expect(state.uxConfig.photoGridCols).toBe(expected);
			expect(field()).toHaveValue(expected);
		});

		it('can be emptied while typing, and goes back to the number in use afterwards', async () => {
			const { state } = renderWithApp(UxConfig, { state: loggedInState({ photoGridCols: 5 }) });

			await fireEvent.input(field(), { target: { value: '' } });
			expect(field()).toHaveValue(null);
			expect(state.uxConfig.photoGridCols).toBe(5);

			await fireEvent.blur(field());
			expect(field()).toHaveValue(5);
		});

		it('constrains the input natively', () => {
			renderWithApp(UxConfig, { state: loggedInState() });

			expect(field()).toHaveAttribute('type', 'number');
			expect(field()).toHaveAttribute('min', '1');
			expect(field()).toHaveAttribute('max', '12');
		});
	});
});
