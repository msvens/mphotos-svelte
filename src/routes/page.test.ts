import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { cleanup, screen, fireEvent } from '@testing-library/svelte';
import { photosService, albumsService } from '$lib/api/services';
import { AppState, defaultUXConfig } from '$lib/stores/app.svelte';
import { PhotoState } from '$lib/stores/photos.svelte';
import { renderWithApp, setViewport } from '$lib/test-utils';
import type { PhotoMetadata, PhotoList, UXConfig } from '$lib/api/types';
import Home from './+page.svelte';

vi.mock('$lib/api/services', () => ({
	authService: { isLoggedIn: vi.fn() },
	userService: { getUser: vi.fn(), getUserConfig: vi.fn() },
	guestsService: { isGuest: vi.fn(), getGuest: vi.fn() },
	photosService: {
		getPhotos: vi.fn(),
		setPhotoAlbums: vi.fn(),
		getPhotoAlbums: vi.fn(),
		getPhotoThumbUrl: (id: string) => `/api/thumbs/${id}.jpg`,
		getPortraitSmallUrl: (id: string) => `/api/portraits-small/${id}.jpg`
	},
	albumsService: {
		getAlbums: vi.fn(),
		getAlbumPhotos: vi.fn(),
		addAlbumPhotos: vi.fn(),
		deleteAlbumPhotos: vi.fn()
	}
}));

const ALBUM = 'stream-album';

function photo(id: string): PhotoMetadata {
	return { id, title: `Title ${id}`, fileName: `${id}.jpg` } as PhotoMetadata;
}

const list = (...ids: string[]): PhotoList => ({ length: ids.length, photos: ids.map(photo) });

function state(isUser: boolean, album = ALBUM, config: Partial<UXConfig> = {}): AppState {
	const s = new AppState();
	s.uxConfig = { ...defaultUXConfig, showBio: false, ...config };
	s.user = { name: 'Martin', bio: '', pic: '', photoStreamAlbumId: album };
	s.isUser = isUser;
	s.loading = false;
	return s;
}

const tiles = () => screen.getAllByRole('link').map((a) => a.getAttribute('href'));

beforeEach(() => {
	vi.mocked(photosService.getPhotos)
		.mockReset()
		.mockResolvedValue(list('a', 'b', 'c'));
	vi.mocked(albumsService.getAlbumPhotos).mockReset().mockResolvedValue(list('a'));
	vi.mocked(albumsService.addAlbumPhotos).mockReset().mockResolvedValue({ numItems: 1 });
	vi.mocked(albumsService.deleteAlbumPhotos).mockReset().mockResolvedValue({ numItems: 1 });
	vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('home page', () => {
	it('shows a loading state until the app state settles', () => {
		const s = new AppState(); // loading defaults true
		renderWithApp(Home, { state: s });
		expect(screen.getByText('Loading...')).toBeInTheDocument();
	});

	describe('as a guest', () => {
		// A guest's public `/api/photos` already returns the photostream members.
		beforeEach(() => {
			vi.mocked(photosService.getPhotos).mockResolvedValue(list('a'));
		});

		it('shows only the photostream', async () => {
			renderWithApp(Home, { state: state(false) });
			await vi.waitFor(() => expect(tiles()).toEqual(['/photo/a']));
			expect(albumsService.getAlbumPhotos).not.toHaveBeenCalled();
		});

		it('offers no overlay bar at all', async () => {
			// Guarding inside the snippet would still paint the dark bar over every tile.
			renderWithApp(Home, { state: state(false) });
			await vi.waitFor(() => expect(tiles()).toHaveLength(1));

			expect(screen.queryByRole('button', { name: /photostream/i })).toBeNull();
			expect(document.querySelector('.bg-black\\/50')).toBeNull();
		});

		it('offers no Show Photostream switch', async () => {
			renderWithApp(Home, { state: state(false) });
			await vi.waitFor(() => expect(tiles()).toHaveLength(1));
			expect(screen.queryByLabelText('Show Photostream')).toBeNull();
		});

		it('dims nothing', async () => {
			renderWithApp(Home, { state: state(false) });
			await vi.waitFor(() => expect(tiles()).toHaveLength(1));
			expect(screen.getByAltText('Title a').className).not.toContain('opacity-25');
		});
	});

	describe('gallery setting', () => {
		const many = list(...Array.from({ length: 8 }, (_, i) => `p${i}`));
		const carousel = () => screen.queryByRole('region', { name: 'Photo carousel' });

		beforeEach(() => {
			vi.mocked(photosService.getPhotos).mockResolvedValue(many);
		});
		afterEach(() => vi.unstubAllGlobals());

		async function open(
			photoGallery: UXConfig['photoGallery'],
			{ owner = false, mobile = false, photos = many } = {}
		) {
			vi.mocked(photosService.getPhotos).mockResolvedValue(photos);
			setViewport({ mobile });
			renderWithApp(Home, { state: state(owner, ALBUM, { photoGallery }) });
			await vi.waitFor(() => expect(tiles()).toHaveLength(photos.length));
		}

		it.each([
			['grid', true, false],
			['carousel', false, true],
			['carousel', true, true],
			['carousel-mobile', false, false],
			['carousel-mobile', true, true]
		] as const)('%s, on a phone: %s, shows the carousel: %s', async (setting, mobile, expected) => {
			await open(setting, { mobile });
			expect(carousel() !== null).toBe(expected);
		});

		it('gives the owner the grid to manage photos in', async () => {
			await open('carousel', { owner: true });
			expect(carousel()).toBeNull();
		});

		it('shows the portrait versions in the carousel, and the square ones in the grid', async () => {
			await open('carousel');
			const src = (root: ParentNode) => root.querySelector('a[href="/photo/p0"] img');
			expect(src(carousel()!)).toHaveAttribute('src', '/api/portraits-small/p0.jpg');
			cleanup();

			await open('grid');
			expect(src(document)).toHaveAttribute('src', '/api/thumbs/p0.jpg');
		});

		it('starts at the photo that was in front when it was left', async () => {
			const photos = new PhotoState();
			photos.carouselPhotoId = 'p4';
			renderWithApp(Home, {
				state: state(false, '', { photoGallery: 'carousel', carouselStyle: 'full' }),
				photos
			});
			await vi.waitFor(() => expect(carousel()).not.toBeNull());

			expect(carousel()!.querySelector('a[tabindex="0"]')).toHaveAttribute('href', '/photo/p4');
		});

		it('falls back to the grid for a handful of photos', async () => {
			await open('carousel', { photos: list('a', 'b', 'c') });
			expect(carousel()).toBeNull();
		});
	});

	describe('viewing as a visitor', () => {
		const ids = Array.from({ length: 10 }, (_, i) => `p${i}`);
		const stream = ids.slice(0, 9);

		beforeEach(() => {
			vi.mocked(photosService.getPhotos).mockResolvedValue(list(...ids));
			// The album has its own order; visitors get the main list's.
			vi.mocked(albumsService.getAlbumPhotos).mockResolvedValue(list(...[...stream].reverse()));
		});

		it('shows the owner what visitors get, and back again', async () => {
			const s = state(true, ALBUM, { showBio: true });
			renderWithApp(Home, { state: s });
			await vi.waitFor(() => expect(screen.getByAltText('Title p9')).toBeInTheDocument());

			await fireEvent.click(screen.getByLabelText('View as visitor'));
			expect(tiles()).toEqual(stream.map((id) => `/photo/${id}`));
			expect(screen.queryByRole('button', { name: /photostream|albums/i })).toBeNull();
			expect(screen.queryByLabelText('Show Photostream')).toBeNull();
			expect(screen.queryByRole('link', { name: 'Account' })).toBeNull();

			await fireEvent.click(screen.getByLabelText('View as visitor'));
			expect(screen.getByAltText('Title p9')).toBeInTheDocument();
			expect(screen.getByLabelText('Show Photostream')).toBeInTheDocument();
		});

		it('uses the chosen gallery', async () => {
			renderWithApp(Home, { state: state(true, ALBUM, { photoGallery: 'carousel' }) });
			await vi.waitFor(() => expect(tiles()).toHaveLength(10));
			expect(screen.queryByRole('region', { name: 'Photo carousel' })).toBeNull();

			await fireEvent.click(screen.getByLabelText('View as visitor'));
			expect(screen.getByRole('region', { name: 'Photo carousel' })).toBeInTheDocument();
		});

		it('is still on after opening a photo and coming back', async () => {
			const s = state(true);
			const first = renderWithApp(Home, { state: s });
			await vi.waitFor(() => expect(tiles()).toHaveLength(10));
			await fireEvent.click(screen.getByLabelText('View as visitor'));
			first.unmount();

			renderWithApp(Home, { state: s, photos: first.photos });
			expect(screen.getByLabelText('View as visitor')).toBeChecked();
		});

		it('is not offered to visitors', async () => {
			renderWithApp(Home, { state: state(false) });
			await vi.waitFor(() => expect(tiles()).toHaveLength(10));
			expect(screen.queryByLabelText('View as visitor')).toBeNull();
		});
	});

	describe('as the owner', () => {
		it('shows every photo by default', async () => {
			// Switch OFF means "show everything" — not inverted, matching both prior apps.
			renderWithApp(Home, { state: state(true) });
			await vi.waitFor(() => expect(tiles()).toEqual(['/photo/a', '/photo/b', '/photo/c']));
		});

		it('loads both lists in exactly one round', async () => {
			renderWithApp(Home, { state: state(true) });
			await vi.waitFor(() => expect(tiles()).toHaveLength(3));

			expect(photosService.getPhotos).toHaveBeenCalledTimes(1);
			expect(albumsService.getAlbumPhotos).toHaveBeenCalledTimes(1);
		});

		it('dims photos that are outside the photostream', async () => {
			renderWithApp(Home, { state: state(true) });
			await vi.waitFor(() => expect(tiles()).toHaveLength(3));

			expect(screen.getByAltText('Title a').className).not.toContain('opacity-25');
			expect(screen.getByAltText('Title b').className).toContain('opacity-25');
		});

		it('narrows to the photostream without refetching', async () => {
			renderWithApp(Home, { state: state(true) });
			await vi.waitFor(() => expect(tiles()).toHaveLength(3));
			vi.mocked(photosService.getPhotos).mockClear();
			vi.mocked(albumsService.getAlbumPhotos).mockClear();

			await fireEvent.click(screen.getByText('Show Photostream'));

			await vi.waitFor(() => expect(tiles()).toEqual(['/photo/a']));
			expect(photosService.getPhotos).not.toHaveBeenCalled();
			expect(albumsService.getAlbumPhotos).not.toHaveBeenCalled();
		});

		it('stops dimming once narrowed to the photostream', async () => {
			renderWithApp(Home, { state: state(true) });
			await vi.waitFor(() => expect(tiles()).toHaveLength(3));

			await fireEvent.click(screen.getByText('Show Photostream'));

			await vi.waitFor(() =>
				expect(screen.getByAltText('Title a').className).not.toContain('opacity-25')
			);
		});

		it('hides the switch when no photostream album is configured', async () => {
			renderWithApp(Home, { state: state(true, '') });
			await vi.waitFor(() => expect(tiles()).toHaveLength(3));
			expect(screen.queryByLabelText('Show Photostream')).toBeNull();
		});
	});

	describe('photostream toggle', () => {
		it('adds a photo with a targeted call', async () => {
			renderWithApp(Home, { state: state(true) });
			await vi.waitFor(() => expect(tiles()).toHaveLength(3));

			await fireEvent.click(screen.getAllByRole('button', { name: 'Add to photostream' })[0]);

			await vi.waitFor(() =>
				expect(albumsService.addAlbumPhotos).toHaveBeenCalledWith(ALBUM, ['b'])
			);
			expect(photosService.setPhotoAlbums).not.toHaveBeenCalled();
		});

		it('removes a photo with a targeted call', async () => {
			renderWithApp(Home, { state: state(true) });
			await vi.waitFor(() => expect(tiles()).toHaveLength(3));

			await fireEvent.click(screen.getByRole('button', { name: 'Remove from photostream' }));

			await vi.waitFor(() =>
				expect(albumsService.deleteAlbumPhotos).toHaveBeenCalledWith(ALBUM, ['a'])
			);
			expect(photosService.setPhotoAlbums).not.toHaveBeenCalled();
		});

		it('flips the icon after a change', async () => {
			renderWithApp(Home, { state: state(true) });
			await vi.waitFor(() => expect(tiles()).toHaveLength(3));

			await fireEvent.click(screen.getByRole('button', { name: 'Remove from photostream' }));

			await vi.waitFor(() =>
				expect(screen.queryByRole('button', { name: 'Remove from photostream' })).toBeNull()
			);
		});

		it('undims a photo as soon as it is added to the photostream', async () => {
			renderWithApp(Home, { state: state(true) });
			await vi.waitFor(() => expect(tiles()).toHaveLength(3));
			expect(screen.getByAltText('Title b').className).toContain('opacity-25');

			await fireEvent.click(screen.getAllByRole('button', { name: 'Add to photostream' })[0]);

			await vi.waitFor(() =>
				expect(screen.getByAltText('Title b').className).not.toContain('opacity-25')
			);
		});

		it('dims a photo as soon as it is removed from the photostream', async () => {
			renderWithApp(Home, { state: state(true) });
			await vi.waitFor(() => expect(tiles()).toHaveLength(3));
			expect(screen.getByAltText('Title a').className).not.toContain('opacity-25');

			await fireEvent.click(screen.getByRole('button', { name: 'Remove from photostream' }));

			await vi.waitFor(() =>
				expect(screen.getByAltText('Title a').className).toContain('opacity-25')
			);
		});

		it('toasts when the change fails', async () => {
			vi.mocked(albumsService.addAlbumPhotos).mockRejectedValue(new Error('nope'));
			const { toast } = renderWithApp(Home, { state: state(true) });
			await vi.waitFor(() => expect(tiles()).toHaveLength(3));

			await fireEvent.click(screen.getAllByRole('button', { name: 'Add to photostream' })[0]);

			await vi.waitFor(() => expect(toast.items).toHaveLength(1));
			expect(toast.items[0]).toMatchObject({
				severity: 'error',
				message: 'Failed to update photostream'
			});
		});
	});

	describe('photo albums picker', () => {
		beforeEach(() => {
			vi.mocked(albumsService.getAlbums).mockResolvedValue([]);
			vi.mocked(photosService.getPhotoAlbums).mockResolvedValue([]);
		});

		it('refreshes dimming after the album picker changes photostream membership', async () => {
			// The photostream IS an album, so the picker is a second way to change membership.
			vi.mocked(albumsService.getAlbums).mockResolvedValue([
				{ id: ALBUM, name: 'Photostream' },
				{ id: 'other', name: 'Other' }
			] as never);
			vi.mocked(photosService.getPhotoAlbums).mockResolvedValue([
				{ id: ALBUM, name: 'Photostream' }
			] as never);
			vi.mocked(photosService.setPhotoAlbums).mockResolvedValue(undefined as never);

			renderWithApp(Home, { state: state(true) });
			await vi.waitFor(() => expect(tiles()).toHaveLength(3));
			// Photo 'a' is in the stream, so undimmed to start with.
			expect(screen.getByAltText('Title a').className).not.toContain('opacity-25');

			// Open the picker on tile 'a' and deselect the photostream album.
			await fireEvent.click(screen.getAllByRole('button', { name: 'Select albums' })[0]);
			await fireEvent.click(await screen.findByRole('combobox'));
			await fireEvent.click(screen.getByRole('option', { name: 'Photostream' }));

			// The pick saved itself; the server now says 'a' is out of the stream. Closing the
			// picker is what triggers the refetch.
			vi.mocked(albumsService.getAlbumPhotos).mockResolvedValue(list());
			await fireEvent.click(screen.getByRole('button', { name: 'DONE' }));

			await vi.waitFor(() => expect(photosService.setPhotoAlbums).toHaveBeenCalled());
			await vi.waitFor(() =>
				expect(screen.getByAltText('Title a').className).toContain('opacity-25')
			);
		});

		it('opens the album picker from the grid overlay, keeping the photostream button', async () => {
			renderWithApp(Home, { state: state(true) });
			await vi.waitFor(() => expect(tiles()).toHaveLength(3));

			// The photostream toggle button is still there alongside the new albums button.
			expect(screen.getAllByRole('button', { name: 'Add to photostream' }).length).toBeGreaterThan(
				0
			);
			await fireEvent.click(screen.getAllByRole('button', { name: 'Select albums' })[0]);

			expect(await screen.findByRole('heading', { name: 'Photo Albums' })).toBeInTheDocument();
		});
	});

	describe('bio', () => {
		beforeEach(() => {
			vi.mocked(photosService.getPhotos).mockResolvedValue(list('a'));
		});

		it('is shown when configured', async () => {
			renderWithApp(Home, { state: state(false, ALBUM, { showBio: true }) });
			await vi.waitFor(() => expect(screen.getByRole('separator')).toBeInTheDocument());
		});

		it('is hidden when not', async () => {
			renderWithApp(Home, { state: state(false) });
			await vi.waitFor(() => expect(tiles()).toHaveLength(1));
			expect(screen.queryByRole('separator')).toBeNull();
		});
	});
});
