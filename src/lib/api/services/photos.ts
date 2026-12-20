import type { PhotoMetadata, PhotoList, AffectedItems, Album, Job, LocalCheck } from '../types';
import { API_ENDPOINTS, createApiUrl } from '../config';
import { api } from '../client';

const CHECK_BATCH = 1000;

export interface EditPhotoParams {
	rotation: number;
	x: number;
	y: number;
	width: number;
	height: number;
}

/**
 * `uploadLocalPhoto` returns a Photo for an image, but a Job for a video (transcoding is async).
 * A Job is the one with a `state`.
 */
export function isJob(result: PhotoMetadata | Job): result is Job {
	return 'state' in result;
}

export interface PhotosService {
	getPhotos(): Promise<PhotoList>;
	getPagedPhotos(limit: number, offset: number): Promise<PhotoList>;
	getPhotosByCameraModel(cameraModel: string): Promise<PhotoList>;
	getPhoto(id: string): Promise<PhotoMetadata>;
	updatePhoto(
		id: string,
		title: string,
		description: string,
		keywords: string
	): Promise<PhotoMetadata>;
	editPhoto(id: string, params: EditPhotoParams): Promise<PhotoMetadata>;
	getEditPreviewUrl(id: string, params: EditPhotoParams): string;
	uploadLocalPhoto(file: File): Promise<PhotoMetadata | Job>;
	checkLocalPhotos(md5s: string[]): Promise<Record<string, boolean>>;
	deletePhoto(id: string, removeFiles: boolean): Promise<PhotoMetadata>;
	deletePhotos(removeFiles: boolean): Promise<PhotoList>;
	setPhotoAlbums(photoId: string, albumIds: string[]): Promise<AffectedItems>;
	getPhotoAlbums(photoId: string): Promise<Album[]>;
	getLandscapeUrl(id: string): string;
	getPortraitUrl(id: string): string;
	getPortraitSmallUrl(id: string): string;
	getSquareUrl(id: string): string;
	getPhotoThumbUrl(id: string): string;
	getPhotoResizeUrl(id: string): string;
	getPhotoUrl(id: string): string;
	getVideoUrl(photo: PhotoMetadata): string;
	getPhotoAspect(photo: PhotoMetadata): 'portrait' | 'landscape' | 'square';
	getDynamicImageUrl(photo: PhotoMetadata, isPortrait: boolean, isMobile: boolean): string;
}

export const photosService: PhotosService = {
	async getPhotos() {
		return this.getPagedPhotos(0, 0);
	},

	async getPagedPhotos(limit: number, offset: number) {
		const url = offset
			? `${API_ENDPOINTS.photos}?limit=${limit}&offset=${offset}`
			: `${API_ENDPOINTS.photos}?limit=${limit}`;
		try {
			const res = await api.get<PhotoList>(url);
			// The backend omits `photos` for an empty result (Go omitempty), so guard it.
			return { length: res.length ?? 0, photos: res.photos ?? [] };
		} catch (error) {
			console.error('Error fetching photos:', error);
			return { length: 0, photos: [] };
		}
	},

	async getPhotosByCameraModel(cameraModel: string) {
		const url = `${API_ENDPOINTS.photos}?cameraModel=${encodeURIComponent(cameraModel)}`;
		try {
			const res = await api.get<PhotoList>(url);
			return { length: res.length ?? 0, photos: res.photos ?? [] };
		} catch (error) {
			console.error('Error fetching photos by camera:', error);
			return { length: 0, photos: [] };
		}
	},

	async getPhoto(id: string) {
		return api.get<PhotoMetadata>(API_ENDPOINTS.photo(id));
	},

	async updatePhoto(id: string, title: string, description: string, keywords: string) {
		const data = {
			id,
			title,
			description,
			keywords: keywords
				.split(',')
				.map((k) => k.trim())
				.filter((k) => k.length > 0)
		};
		return api.put<PhotoMetadata>(API_ENDPOINTS.photo(id), data);
	},

	async editPhoto(id: string, params: EditPhotoParams) {
		return api.put<PhotoMetadata>(`${API_ENDPOINTS.photo(id)}/edit`, params);
	},

	getEditPreviewUrl(id: string, params: EditPhotoParams) {
		// GET endpoint: the server renders the same rotate-then-crop pipeline in memory.
		return createApiUrl(API_ENDPOINTS.photoEditPreview(id), {
			params: {
				rotation: String(params.rotation),
				x: String(params.x),
				y: String(params.y),
				width: String(params.width),
				height: String(params.height)
			}
		});
	},

	async uploadLocalPhoto(file: File) {
		const formData = new FormData();
		formData.append('image', file, file.name);
		formData.append('sourceId', file.name);
		formData.append('sourceDate', new Date(file.lastModified).toISOString());
		return api.post<PhotoMetadata | Job>('/api/local/upload', formData);
	},

	async checkLocalPhotos(md5s: string[]) {
		const known: Record<string, boolean> = {};
		// The server binds one Postgres parameter per md5 (capped at 65535), so send them in batches.
		for (let i = 0; i < md5s.length; i += CHECK_BATCH) {
			const result = await api.post<LocalCheck>(API_ENDPOINTS.localCheck, {
				md5s: md5s.slice(i, i + CHECK_BATCH)
			});
			Object.assign(known, result.md5s);
		}
		return known;
	},

	async deletePhoto(id: string, removeFiles: boolean) {
		return api.delete<PhotoMetadata>(API_ENDPOINTS.photo(id), { body: { removeFiles } });
	},

	async deletePhotos(removeFiles: boolean) {
		return api.delete<PhotoList>(API_ENDPOINTS.photos, { body: { removeFiles } });
	},

	async setPhotoAlbums(photoId: string, albumIds: string[]) {
		return api.put<AffectedItems>(`${API_ENDPOINTS.photo(photoId)}/albums/set`, {
			albumIds: albumIds
		});
	},

	async getPhotoAlbums(photoId: string) {
		return api.get<Album[]>(`${API_ENDPOINTS.photo(photoId)}/albums`);
	},

	getLandscapeUrl(id: string) {
		return API_ENDPOINTS.photoLandscape(id);
	},

	getPortraitUrl(id: string) {
		return API_ENDPOINTS.photoPortrait(id);
	},

	getPortraitSmallUrl(id: string) {
		return API_ENDPOINTS.photoPortraitSmall(id);
	},

	getSquareUrl(id: string) {
		return API_ENDPOINTS.photoSquare(id);
	},

	getPhotoThumbUrl(id: string) {
		return API_ENDPOINTS.photoThumb(id);
	},

	getPhotoResizeUrl(id: string) {
		return API_ENDPOINTS.photoResize(id);
	},

	getPhotoUrl(id: string) {
		return API_ENDPOINTS.photoFile(id);
	},

	// Built from `fileName`, not the id: a video's original is `<id>.mp4`, while every size
	// variant (thumb, resize, …) is a `<id>.jpg` rendered from its poster.
	getVideoUrl(photo: PhotoMetadata) {
		return API_ENDPOINTS.photoOriginal(photo.fileName);
	},

	getPhotoAspect(photo: PhotoMetadata): 'portrait' | 'landscape' | 'square' {
		const ratio = photo.width / photo.height;
		if (ratio >= 1.25) return 'landscape';
		if (ratio >= 0.8) return 'square';
		return 'portrait';
	},

	getDynamicImageUrl(photo: PhotoMetadata, isPortrait: boolean, isMobile: boolean): string {
		// Desktop: use full quality photo
		if (!isMobile) {
			return this.getPhotoUrl(photo.id);
		}

		// Mobile portrait: use portrait or square crop based on photo aspect
		if (isPortrait) {
			const aspect = this.getPhotoAspect(photo);
			return aspect === 'portrait' ? this.getPortraitUrl(photo.id) : this.getSquareUrl(photo.id);
		}

		// Mobile landscape: use landscape crop
		return this.getLandscapeUrl(photo.id);
	}
};
