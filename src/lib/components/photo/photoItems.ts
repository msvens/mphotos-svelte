import type { Photo } from '@msvens/mellow-ui';
import { photosService } from '$lib/api/services';
import type { PhotoMetadata } from '$lib/api/types';

/** What mellow-ui's `PhotoGrid` and `PhotoCarousel` take, with our own photo along for the ride. */
export interface PhotoItem extends Photo {
	photo: PhotoMetadata;
}

/** Each photo links to `{linkTo}/{id}{linkQuery}`, e.g. with `?code=abc` for a hidden album. */
export function toPhotoItems(photos: PhotoMetadata[], linkTo: string, linkQuery = ''): PhotoItem[] {
	return photos.map((photo) => ({
		id: photo.id,
		href: `${linkTo}/${photo.id}${linkQuery}`,
		src: photosService.getPhotoThumbUrl(photo.id),
		srcLarge: photosService.getSquareUrl(photo.id),
		alt: photo.title || photo.fileName,
		// Its presence is what marks a video.
		duration: photo.kind === 'video' ? (photo.duration ?? 0) : undefined,
		photo
	}));
}
