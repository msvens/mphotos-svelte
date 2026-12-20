import { describe, it, expect } from 'vitest';
import type { PhotoMetadata } from '$lib/api/types';
import { toPhotoItems } from './photoItems';

const photo = (over: Partial<PhotoMetadata> = {}) =>
	({ id: 'a', kind: 'photo', title: 'Title a', fileName: 'a.jpg', ...over }) as PhotoMetadata;

describe('toPhotoItems', () => {
	it('links to the photo and points at its thumb and square', () => {
		const original = photo();
		expect(toPhotoItems([original], '/photo')).toEqual([
			{
				id: 'a',
				href: '/photo/a',
				src: '/api/thumbs/a.jpg',
				srcLarge: '/api/squares/a.jpg',
				alt: 'Title a',
				duration: undefined,
				photo: original
			}
		]);
	});

	it('keeps the share code of a hidden album in the link', () => {
		expect(toPhotoItems([photo()], '/album/x', '?code=abc')[0].href).toBe('/album/x/a?code=abc');
	});

	it('describes an untitled photo by its file name', () => {
		expect(toPhotoItems([photo({ title: '' })], '/photo')[0].alt).toBe('a.jpg');
	});

	it('gives only videos a duration, also when theirs is missing', () => {
		const items = toPhotoItems(
			[
				photo({ duration: 5 }),
				photo({ kind: 'video', duration: 83 }),
				photo({ kind: 'video', duration: undefined })
			],
			'/photo'
		);
		expect(items.map((i) => i.duration)).toEqual([undefined, 83, 0]);
	});
});
