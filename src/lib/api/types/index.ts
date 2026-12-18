export enum PhotoOrder {
	None = 0,
	UploadDate,
	OriginalDate,
	ManualOrder
}

export interface AffectedItems {
	numItems: number;
}

export type MediaKind = 'photo' | 'video';

export interface PhotoMetadata {
	id: string;
	/** A video shares every field with a photo; its original is `<id>.mp4` (see `fileName`). */
	kind: MediaKind;
	/** Video length in seconds; absent for photos. */
	duration?: number;
	md5: string;
	source: string;
	sourceDate: string;
	uploadDate: string;
	originalDate: string;
	fileName: string;
	title: string;
	keywords: string;
	description: string;
	cameraMake: string;
	cameraModel: string;
	lensMake?: string;
	lensModel?: string;
	focalLength: string;
	focalLength35: string;
	iso: number;
	exposure: string;
	fNumber: number;
	width: number;
	height: number;
	likes: number;
}

export interface PhotoList {
	length: number;
	photos: PhotoMetadata[];
}

export interface Camera {
	id: string;
	model: string;
	make: string;
	year: number;
	effectivePixels: number;
	totalPixels: number;
	sensorSize: string;
	sensorType: string;
	sensorResolution: string;
	imageResolution: string;
	cropFactor: number;
	opticalZoom: number;
	digitalZoom: boolean;
	iso: string;
	raw: boolean;
	manualFocus: boolean;
	focusRange: number;
	macroFocusRange: number;
	focalLengthEquiv: string;
	aperturePriority: boolean;
	maxAperture: string;
	maxApertureEquiv: string;
	metering: string;
	exposureComp: string;
	shutterPriority: boolean;
	minShutterSpeed: string;
	maxShutterSpeed: string;
	builtInFlash: boolean;
	externalFlash: boolean;
	viewFinder: string;
	videoCapture: boolean;
	maxVideoResolution: string;
	gps: boolean;
	image: string;
}

export interface Album {
	id: string;
	name: string;
	description: string;
	coverPic: string;
	code: string;
	orderBy: PhotoOrder;
}

export interface User {
	name: string;
	bio: string;
	pic: string;
	photoStreamAlbumId: string;
	driveFolderId?: string;
	driveFolderName?: string;
	config?: string;
}

export interface Guest {
	guestId: string;
	email: string;
	name: string;
	fullName: string;
	description: string;
	/** Avatar file extension (e.g. ".jpg"), or "" when none is set. */
	avatar: string;
	verified: boolean;
	verifyTime: string;
}

// Public view returned by GET /api/likes/{id} — name + self-description, never email/fullName.
export interface GuestReaction {
	name: string;
	description: string;
	kind: string;
}

export interface GuestLike {
	like: boolean;
}

export interface PhotoComment {
	id: number;
	guestId: string;
	photoId: string;
	name: string;
	description: string;
	/** Author's avatar file extension (e.g. ".jpg"), or "" when none is set. */
	avatar: string;
	time: string;
	body: string;
}

export interface Config {
	columns: number;
	spacing: number;
	photoPath: string;
	thumbPath: string;
	drivePath: string;
	driveConfigured: boolean;
}

// User-facing UI configuration returned by /api/user/config. Theme is no longer part of this —
// it's a per-visitor browser preference (see lib/stores/theme.svelte.ts).
export interface UXConfig {
	photoGridCols: number;
	photoItemsLoad: number; // DEPRECATED: No longer used, kept for backwards compatibility with old configs
	photoGridSpacing: number;
	showBio: boolean;
	photoBackgroundColor: string;
	photoBorders: 'none' | 'all' | 'left-right';
	/** How visitors see the landing page's photos. The owner manages them in a grid. */
	photoGallery: 'grid' | 'carousel' | 'carousel-mobile';
	/** How the carousel's cards stand: on edge and turning over, or facing the viewer whole. */
	carouselStyle: 'flip' | 'full';
	denseTopBar: boolean;
	denseBottomBar: boolean;
	windowFullScreen: boolean;
}

export interface ApiErrorBody {
	status: number;
	message: string;
}

export type ApiResponse<T> = {
	data?: T;
	error?: ApiErrorBody;
};

export interface AuthUser {
	authenticated: boolean;
}

/** Not-yet-imported items in the Drive folder, by kind. */
export interface DriveCheck {
	images: number;
	videos: number;
}

/** Answer to `/api/local/check`: each md5 sent → whether it is already imported. */
export interface LocalCheck {
	md5s: Record<string, boolean>;
}

/** Server features the UI needs to know about. `videoEnabled` = ffmpeg is installed. */
export interface Capabilities {
	videoEnabled: boolean;
}

export enum JobState {
	SCHEDULED = 'SCHEDULED',
	STARTED = 'STARTED',
	FINISHED = 'FINISHED',
	/** Failed with an error. */
	ABORTED = 'ABORTED',
	/** Stopped by the owner; files imported before the cancel are kept. */
	CANCELLED = 'CANCELLED'
}

/** A file a job could not import; `category` is e.g. `hdr`, `truncated`, `no-video-stream`. */
export interface JobFailure {
	name: string;
	category: string;
}

export interface Job {
	id: string;
	kind: 'image' | 'video';
	state: JobState;
	percent: number;
	numFiles: number;
	numProcessed: number;
	numAdded: number;
	numSkipped: number;
	numFailed: number;
	failures?: JobFailure[];
	/** Whole-job abort only; per-file video failures land in `failures`. */
	error?: { code: number; message: string };
}
