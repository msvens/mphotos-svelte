import { describe, it, expect, vi, beforeEach } from 'vitest';
import { authService, userService, guestsService } from '$lib/api/services';
import { AppState, defaultUXConfig, defaultUser } from './app.svelte';
import type { User, UXConfig, Guest } from '$lib/api/types';

vi.mock('$lib/api/services', () => ({
	authService: { isLoggedIn: vi.fn(), login: vi.fn(), logout: vi.fn() },
	userService: {
		getUser: vi.fn(),
		getUserConfig: vi.fn(),
		updateUserConfig: vi.fn(),
		updatePhotostream: vi.fn()
	},
	guestsService: {
		isGuest: vi.fn(),
		getGuest: vi.fn(),
		logoutGuest: vi.fn(),
		deleteOwnAccount: vi.fn()
	}
}));

const mockUser: User = {
	name: 'Test User',
	bio: 'Test bio',
	pic: '/test-pic.jpg',
	photoStreamAlbumId: ''
};
const serverConfig: Partial<UXConfig> = { photoGridCols: 5, photoGridSpacing: 10 };
const mockGuest: Guest = {
	guestId: 'g-test',
	name: 'Test Guest',
	email: 'guest@example.com',
	fullName: '',
	description: '',
	avatar: '',
	verified: true,
	verifyTime: ''
};

beforeEach(() => {
	vi.mocked(authService.isLoggedIn).mockReset();
	vi.mocked(authService.login).mockReset();
	vi.mocked(authService.logout).mockReset();
	vi.mocked(userService.getUser).mockReset();
	vi.mocked(userService.getUserConfig).mockReset();
	vi.mocked(userService.updateUserConfig).mockReset();
	vi.mocked(userService.updatePhotostream).mockReset();
	vi.mocked(guestsService.isGuest).mockReset();
	vi.mocked(guestsService.getGuest).mockReset();
});

describe('AppState.refreshAuth', () => {
	it('logged in: sets user, merges config over defaults, isUser=true, loading=false', async () => {
		vi.mocked(authService.isLoggedIn).mockResolvedValue(true);
		vi.mocked(userService.getUser).mockResolvedValue(mockUser);
		vi.mocked(userService.getUserConfig).mockResolvedValue(serverConfig as UXConfig);

		const app = new AppState();
		await app.refreshAuth();

		expect(app.isUser).toBe(true);
		expect(app.loading).toBe(false);
		expect(app.user).toEqual(mockUser);
		// Server values override, unspecified keys keep defaults.
		expect(app.uxConfig.photoGridCols).toBe(5);
		expect(app.uxConfig.photoGridSpacing).toBe(10);
		expect(app.uxConfig.photoBorders).toBe(defaultUXConfig.photoBorders);
	});

	it('not logged in: still fetches public user, isUser=false', async () => {
		vi.mocked(authService.isLoggedIn).mockResolvedValue(false);
		vi.mocked(userService.getUser).mockResolvedValue(mockUser);
		vi.mocked(userService.getUserConfig).mockResolvedValue(defaultUXConfig);

		const app = new AppState();
		await app.refreshAuth();

		expect(app.isUser).toBe(false);
		expect(app.user).toEqual(mockUser);
		expect(app.loading).toBe(false);
	});

	it('config fetch fails: falls back to default config but still resolves', async () => {
		vi.mocked(authService.isLoggedIn).mockResolvedValue(true);
		vi.mocked(userService.getUser).mockResolvedValue(mockUser);
		vi.mocked(userService.getUserConfig).mockRejectedValue(new Error('boom'));

		const app = new AppState();
		await app.refreshAuth();

		expect(app.uxConfig).toEqual(defaultUXConfig);
		expect(app.isUser).toBe(true);
		expect(app.loading).toBe(false);
	});

	it('auth check fails: resets to defaults, isUser=false, loading=false', async () => {
		vi.mocked(authService.isLoggedIn).mockRejectedValue(new Error('network'));

		const app = new AppState();
		await app.refreshAuth();

		expect(app.isUser).toBe(false);
		expect(app.user).toEqual(defaultUser);
		expect(app.uxConfig).toEqual(defaultUXConfig);
		expect(app.loading).toBe(false);
	});
});

describe('AppState.login / logout', () => {
	it('login authenticates then refreshes auth', async () => {
		vi.mocked(authService.login).mockResolvedValue({ authenticated: true });
		vi.mocked(authService.isLoggedIn).mockResolvedValue(true);
		vi.mocked(userService.getUser).mockResolvedValue(mockUser);
		vi.mocked(userService.getUserConfig).mockResolvedValue(defaultUXConfig);

		const app = new AppState();
		await app.login('secret');

		expect(authService.login).toHaveBeenCalledWith('secret');
		expect(app.isUser).toBe(true);
		expect(app.user).toEqual(mockUser);
	});

	it('logout keeps the public profile but drops the owner-only fields', async () => {
		vi.mocked(authService.logout).mockResolvedValue({ authenticated: false });

		const app = new AppState();
		app.isUser = true;
		app.user = { ...mockUser, photoStreamAlbumId: 'stream', driveFolderId: 'd', config: '{}' };
		await app.logout();

		expect(app.isUser).toBe(false);
		expect(app.user).toEqual({ ...mockUser, photoStreamAlbumId: '' });
	});

	it('logout takes effect even if the request fails', async () => {
		vi.mocked(authService.logout).mockRejectedValue(new Error('nope'));

		const app = new AppState();
		app.isUser = true;
		app.user = { ...mockUser, photoStreamAlbumId: 'stream' };
		await app.logout();

		expect(app.isUser).toBe(false);
		expect(app.user.photoStreamAlbumId).toBe('');
	});
});

describe('AppState.updateUXConfig', () => {
	const newConfig: UXConfig = { ...defaultUXConfig, photoGridCols: 5 };

	it('sends the config as given', async () => {
		vi.mocked(userService.updateUserConfig).mockResolvedValue(mockUser);

		const app = new AppState();
		await app.updateUXConfig(newConfig);

		expect(userService.updateUserConfig).toHaveBeenCalledWith(newConfig);
	});

	it('adopts the config that was sent, not the response', async () => {
		// The endpoint resolves a User; adopting it would poison uxConfig.
		vi.mocked(userService.updateUserConfig).mockResolvedValue(mockUser);

		const app = new AppState();
		await app.updateUXConfig(newConfig);

		expect(app.uxConfig).toEqual(newConfig);
		expect(app.uxConfig).not.toHaveProperty('name');
	});

	it('fills gaps from the defaults', async () => {
		vi.mocked(userService.updateUserConfig).mockResolvedValue(mockUser);

		const app = new AppState();
		await app.updateUXConfig({ photoGridCols: 7 } as UXConfig);

		expect(app.uxConfig).toEqual({ ...defaultUXConfig, photoGridCols: 7 });
	});

	it('throws and leaves uxConfig untouched when the save fails', async () => {
		vi.mocked(userService.updateUserConfig).mockRejectedValue(new Error('nope'));

		const app = new AppState();
		await expect(app.updateUXConfig(newConfig)).rejects.toThrow('nope');

		expect(app.uxConfig).toEqual(defaultUXConfig);
	});

	it('does not refetch auth — one request is enough', async () => {
		vi.mocked(userService.updateUserConfig).mockResolvedValue(mockUser);

		const app = new AppState();
		await app.updateUXConfig(newConfig);

		expect(authService.isLoggedIn).not.toHaveBeenCalled();
		expect(userService.getUser).not.toHaveBeenCalled();
		expect(userService.getUserConfig).not.toHaveBeenCalled();
	});
});

describe('AppState.updatePhotostream', () => {
	it('sets the album id and adopts the returned user', async () => {
		const updated: User = { ...mockUser, photoStreamAlbumId: 'album-uuid' };
		vi.mocked(userService.updatePhotostream).mockResolvedValue(updated);

		const app = new AppState();
		await app.updatePhotostream('album-uuid');

		expect(userService.updatePhotostream).toHaveBeenCalledWith('album-uuid');
		expect(app.user.photoStreamAlbumId).toBe('album-uuid');
	});

	it('throws and leaves the user untouched when the save fails', async () => {
		vi.mocked(userService.updatePhotostream).mockRejectedValue(new Error('nope'));

		const app = new AppState();
		await expect(app.updatePhotostream('album-uuid')).rejects.toThrow('nope');

		expect(app.user).toEqual(defaultUser);
	});
});

describe('AppState: trying out settings', () => {
	/** A logged-in owner with 3 columns and album `a1` saved. */
	async function owner(loggedIn = true) {
		vi.mocked(authService.isLoggedIn).mockResolvedValue(loggedIn);
		vi.mocked(userService.getUser).mockResolvedValue({ ...defaultUser, photoStreamAlbumId: 'a1' });
		vi.mocked(userService.getUserConfig).mockResolvedValue(defaultUXConfig);
		const app = new AppState();
		await app.refreshAuth();
		return app;
	}

	beforeEach(() => {
		vi.mocked(userService.updateUserConfig).mockReset().mockResolvedValue(defaultUser);
		vi.mocked(userService.updatePhotostream)
			.mockReset()
			.mockImplementation(async (photoStreamAlbumId) => ({ ...defaultUser, photoStreamAlbumId }));
	});

	it('puts the changes on top of the saved config', async () => {
		const app = await owner();
		app.tryOut({ photoGridCols: 7 });
		app.tryOut({ showBio: false });
		expect(app.uxConfig).toEqual({ ...defaultUXConfig, photoGridCols: 7, showBio: false });
	});

	it('has nothing to save once a setting is back to what it was', async () => {
		const app = await owner();
		app.tryOut({ photoGridCols: 7, photoStreamAlbumId: 'a2' });
		expect(app.hasDraft).toBe(true);
		app.tryOut({ photoGridCols: defaultUXConfig.photoGridCols, photoStreamAlbumId: 'a1' });
		expect(app.hasDraft).toBe(false);
	});

	it('survives a reload', async () => {
		(await owner()).tryOut({ photoGridCols: 7 });
		const reloaded = await owner();
		expect(reloaded.uxConfig.photoGridCols).toBe(7);
		expect(reloaded.hasDraft).toBe(true);
	});

	it('is for the owner only', async () => {
		(await owner()).tryOut({ photoGridCols: 7 });
		const visitor = await owner(false);
		expect(visitor.uxConfig).toEqual(defaultUXConfig);
		expect(visitor.hasDraft).toBe(false);
	});

	it('is gone after discarding or logging out, also after a reload', async () => {
		for (const drop of ['discardDraft', 'logout'] as const) {
			const app = await owner();
			app.tryOut({ photoGridCols: 7 });
			await app[drop]();
			expect(app.uxConfig).toEqual(defaultUXConfig);
			expect((await owner()).hasDraft).toBe(false);
		}
	});

	it('saves the whole config, and not the album when that is unchanged', async () => {
		const app = await owner();
		app.tryOut({ photoGridCols: 7 });
		await app.saveDraft();
		expect(userService.updateUserConfig).toHaveBeenCalledWith({
			...defaultUXConfig,
			photoGridCols: 7
		});
		expect(userService.updatePhotostream).not.toHaveBeenCalled();
		expect(app.uxConfig.photoGridCols).toBe(7);
		expect(app.hasDraft).toBe(false);
	});

	it('saves the album on its own', async () => {
		const app = await owner();
		app.tryOut({ photoStreamAlbumId: 'a2' });
		expect(app.user.photoStreamAlbumId).toBe('a1');
		await app.saveDraft();
		expect(userService.updatePhotostream).toHaveBeenCalledWith('a2');
		expect(userService.updateUserConfig).not.toHaveBeenCalled();
		expect(app.hasDraft).toBe(false);
	});

	it('keeps only what could not be saved', async () => {
		vi.mocked(userService.updatePhotostream).mockRejectedValue(new Error('nope'));
		const app = await owner();
		app.tryOut({ photoGridCols: 7, photoStreamAlbumId: 'a2' });
		await expect(app.saveDraft()).rejects.toThrow('nope');
		expect(app.chosenPhotostream).toBe('a2');
		app.discardDraft();
		expect(app.uxConfig.photoGridCols).toBe(7);
	});

	it('keeps a change made while saving', async () => {
		const app = await owner();
		app.tryOut({ photoGridCols: 7 });
		const saving = app.saveDraft();
		app.tryOut({ photoGridCols: 8 });
		await saving;
		expect(app.uxConfig.photoGridCols).toBe(8);
		expect(app.hasDraft).toBe(true);
	});
});

describe('AppState.refreshGuest', () => {
	it('guest present: sets guest and isGuest=true', async () => {
		vi.mocked(guestsService.isGuest).mockResolvedValue(true);
		vi.mocked(guestsService.getGuest).mockResolvedValue(mockGuest);

		const app = new AppState();
		await app.refreshGuest();

		expect(app.isGuest).toBe(true);
		expect(app.guest).toEqual(mockGuest);
	});

	it('not a guest: clears guest state', async () => {
		vi.mocked(guestsService.isGuest).mockResolvedValue(false);

		const app = new AppState();
		app.isGuest = true;
		app.guest = mockGuest;
		await app.refreshGuest();

		expect(app.isGuest).toBe(false);
		expect(app.guest).toBeUndefined();
	});
});

describe('AppState.logoutGuest', () => {
	it('clears guest state after logging out', async () => {
		vi.mocked(guestsService.logoutGuest).mockResolvedValue({ authenticated: false });
		const app = new AppState();
		app.isGuest = true;
		app.guest = mockGuest;

		await app.logoutGuest();

		expect(guestsService.logoutGuest).toHaveBeenCalled();
		expect(app.isGuest).toBe(false);
		expect(app.guest).toBeUndefined();
	});

	it('clears guest state even if the request fails', async () => {
		vi.mocked(guestsService.logoutGuest).mockRejectedValue(new Error('nope'));
		const app = new AppState();
		app.isGuest = true;
		app.guest = mockGuest;

		await app.logoutGuest();

		expect(app.isGuest).toBe(false);
		expect(app.guest).toBeUndefined();
	});
});

describe('AppState.deleteGuestAccount', () => {
	it('clears guest state after the account is deleted', async () => {
		vi.mocked(guestsService.deleteOwnAccount).mockResolvedValue({ authenticated: false });
		const app = new AppState();
		app.isGuest = true;
		app.guest = mockGuest;

		await app.deleteGuestAccount();

		expect(guestsService.deleteOwnAccount).toHaveBeenCalled();
		expect(app.isGuest).toBe(false);
		expect(app.guest).toBeUndefined();
	});

	it('rethrows and keeps guest state when the delete fails', async () => {
		vi.mocked(guestsService.deleteOwnAccount).mockRejectedValue(new Error('nope'));
		const app = new AppState();
		app.isGuest = true;
		app.guest = mockGuest;

		await expect(app.deleteGuestAccount()).rejects.toThrow('nope');

		// The account still exists server-side, so the UI must not pretend it is gone.
		expect(app.isGuest).toBe(true);
		expect(app.guest).toEqual(mockGuest);
	});
});
