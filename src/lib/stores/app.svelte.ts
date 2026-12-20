import { getContext, setContext } from 'svelte';
import { authService, userService, guestsService } from '$lib/api/services';
import type { User, Guest, UXConfig } from '$lib/api/types';
import { Colors } from '$lib/colors';

export const defaultUXConfig: UXConfig = {
	photoGridCols: 3,
	photoItemsLoad: 30,
	// 0 ("None") is the only sensible default: the UX Config dropdown offers 0/5/10/15,
	// so any other value renders as unset. mphotos-web used 0; the 1 came in with the
	// Next.js port and renders a meaningless 0.1rem gap.
	photoGridSpacing: 0,
	showBio: true,
	photoBackgroundColor: Colors.Black,
	photoBorders: 'none',
	photoGallery: 'grid',
	carouselStyle: 'flip',
	denseTopBar: false,
	denseBottomBar: false,
	windowFullScreen: false
};

/** Settings the owner is trying out: only those that differ from what is saved. */
export type SettingsDraft = Partial<UXConfig & Pick<User, 'photoStreamAlbumId'>>;

/** In `sessionStorage`: the draft survives a reload, but not closing the tab. */
export const DRAFT_KEY = 'settings-draft';

function readDraft(): SettingsDraft {
	try {
		return JSON.parse(sessionStorage.getItem(DRAFT_KEY) ?? '{}');
	} catch {
		return {};
	}
}

export const defaultUser: User = { name: '', bio: '', pic: '', photoStreamAlbumId: '' };

/**
 * App-wide auth, guest, and UX-config state.
 *
 * Holds only state + actions (no `$effect`) so it can be unit-tested by
 * instantiating it directly. The root layout owns the side effects (initial
 * load, applying the theme). Provide/consume it via the context helpers below.
 */
export class AppState {
	user = $state<User>(defaultUser);
	guest = $state<Guest | undefined>(undefined);
	isUser = $state(false);
	isGuest = $state(false);
	loading = $state(true);

	#initialized = false;
	/** What visitors get. */
	#savedConfig = $state<UXConfig>(defaultUXConfig);
	#draft = $state.raw<SettingsDraft>({});
	#uxConfig = $derived.by<UXConfig>(() => {
		// eslint-disable-next-line @typescript-eslint/no-unused-vars -- left out: not part of the config
		const { photoStreamAlbumId, ...config } = this.#draft;
		return { ...this.#savedConfig, ...config };
	});

	/** The config to show: the saved one, with what the owner is trying out on top. */
	get uxConfig(): UXConfig {
		return this.#uxConfig;
	}
	/** Sets the saved config. To try something out, use `tryOut`. */
	set uxConfig(config: UXConfig) {
		this.#savedConfig = config;
	}

	get hasDraft() {
		return Object.keys(this.#draft).length > 0;
	}

	/**
	 * The photostream album chosen in the settings. Unlike the rest it has no effect until it is
	 * saved, since the server picks the visitors' photos; hence not part of `user`.
	 */
	get chosenPhotostream() {
		return this.#draft.photoStreamAlbumId ?? this.user.photoStreamAlbumId;
	}

	/** Use these settings in this tab, until they are saved or discarded. */
	tryOut(changes: SettingsDraft) {
		this.#setDraft({ ...this.#draft, ...changes });
	}

	discardDraft() {
		this.#setDraft({});
	}

	/** Save what is being tried out. Throws on failure, and keeps what wasn't saved. */
	async saveDraft() {
		const { photoStreamAlbumId, ...config } = this.#draft;
		if (Object.keys(config).length > 0) {
			await this.updateUXConfig(this.uxConfig);
			this.#setDraft(this.#draft);
		}
		if (photoStreamAlbumId !== undefined) {
			await this.updatePhotostream(photoStreamAlbumId);
			this.#setDraft(this.#draft);
		}
	}

	/** Keeps only what differs from the saved settings. */
	#setDraft(draft: SettingsDraft) {
		const saved: SettingsDraft = {
			...this.#savedConfig,
			photoStreamAlbumId: this.user.photoStreamAlbumId
		};
		this.#draft = Object.fromEntries(
			Object.entries(draft).filter(([key, value]) => value !== saved[key as keyof SettingsDraft])
		);
		if (this.hasDraft) sessionStorage.setItem(DRAFT_KEY, JSON.stringify(this.#draft));
		else sessionStorage.removeItem(DRAFT_KEY);
	}

	/** Refresh owner auth + public user + UX config. Never throws. */
	async refreshAuth() {
		try {
			const loggedIn = await authService.isLoggedIn();

			// Public user info is served whether or not the owner is logged in.
			try {
				this.user = await userService.getUser();
			} catch {
				this.user = defaultUser;
			}

			// Config is best-effort: fall back to defaults if it fails.
			try {
				this.uxConfig = { ...defaultUXConfig, ...(await userService.getUserConfig()) };
			} catch {
				this.uxConfig = defaultUXConfig;
			}

			this.isUser = loggedIn;
			if (loggedIn) this.#setDraft(readDraft());
			else this.#draft = {};
		} catch (e) {
			console.error('refreshAuth failed:', e);
			this.user = defaultUser;
			this.uxConfig = defaultUXConfig;
			this.#draft = {};
			this.isUser = false;
		} finally {
			this.loading = false;
		}
	}

	/** Refresh registered-guest state. Never throws. */
	async refreshGuest() {
		try {
			if (await guestsService.isGuest()) {
				this.guest = await guestsService.getGuest();
				this.isGuest = true;
			} else {
				this.guest = undefined;
				this.isGuest = false;
			}
		} catch (e) {
			console.error('refreshGuest failed:', e);
			this.guest = undefined;
			this.isGuest = false;
		}
	}

	async login(password: string) {
		await authService.login(password);
		await this.refreshAuth();
	}

	async logout() {
		try {
			await authService.logout();
		} catch (e) {
			console.error('logout failed:', e);
		} finally {
			// Name, bio and picture are public: the landing page shows them to everyone. The rest
			// is the owner's.
			const { name, bio, pic } = this.user;
			this.user = { ...defaultUser, name, bio, pic };
			this.discardDraft();
			this.isUser = false;
		}
	}

	/** Log the current registered guest out. Clears guest state even if the request fails. */
	async logoutGuest() {
		try {
			await guestsService.logoutGuest();
		} catch (e) {
			console.error('guest logout failed:', e);
		} finally {
			this.guest = undefined;
			this.isGuest = false;
		}
	}

	/**
	 * Delete the signed-in guest's own account. The server expires the guest cookie, so local
	 * guest state is dropped too. Unlike `logoutGuest` this rethrows: a failed delete must not
	 * look like a successful one, since the account still exists.
	 */
	async deleteGuestAccount() {
		await guestsService.deleteOwnAccount();
		this.guest = undefined;
		this.isGuest = false;
	}

	/** Save UX config and adopt it locally. Throws on failure. */
	async updateUXConfig(config: UXConfig) {
		await userService.updateUserConfig(config);
		// Adopt what we sent, not what came back: the endpoint echoes the updated *User*,
		// not the config. The backend stores the payload verbatim, so this is the truth.
		this.uxConfig = { ...defaultUXConfig, ...config };
	}

	/**
	 * Set the photostream album id (owner only) and adopt the returned user.
	 * The backend echoes the whole row, so adopting it keeps `user` authoritative.
	 * An empty string clears the stream. Throws on failure.
	 */
	async updatePhotostream(photoStreamAlbumId: string) {
		this.user = await userService.updatePhotostream(photoStreamAlbumId);
	}

	/** One-shot initial load; safe to call more than once. */
	async init() {
		if (this.#initialized) return;
		this.#initialized = true;
		await this.refreshAuth();
		await this.refreshGuest();
	}
}

/** Context key for the app state. Exported so tests can inject a controlled instance. */
export const APP_STATE_KEY = Symbol('app-state');

/** Create the app state and put it in context. Call once, in the root layout. */
export function setAppState(): AppState {
	const state = new AppState();
	setContext(APP_STATE_KEY, state);
	return state;
}

/** Read the app state from context. Call during component initialization. */
export function getAppState(): AppState {
	return getContext<AppState>(APP_STATE_KEY);
}
