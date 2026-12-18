import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/svelte';
import { flushSync } from 'svelte';
import type { PhotoMetadata } from '$lib/api/types';
import { setViewport } from '$lib/test-utils';
import PhotoCarousel from './PhotoCarousel.svelte';

const makePhotos = (n: number, prefix = 'p') =>
	Array.from(
		{ length: n },
		(_, i) => ({ id: `${prefix}${i}`, title: `Photo ${i}`, fileName: 'x.jpg' }) as PhotoMetadata
	);

// Drive the animation by hand: jsdom has no layout, so nothing is ever "on screen" by itself.
let frames: FrameRequestCallback[] = [];
let now = 0;
let setVisible: (visible: boolean) => void;

function run(ms: number) {
	flushSync();
	for (let t = 0; t < ms; t += 16) {
		now += 16;
		const due = frames;
		frames = [];
		due.forEach((cb) => cb(now));
		flushSync();
	}
}

/** The card the keyboard works on: three past the front in a full ring of 24. */
const focusHref = () => document.querySelector('a[data-slot][tabindex="0"]')?.getAttribute('href');

describe('PhotoCarousel', () => {
	beforeEach(() => {
		frames = [];
		setViewport();
		vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => frames.push(cb));
		vi.stubGlobal('cancelAnimationFrame', () => (frames = []));
		vi.stubGlobal(
			'IntersectionObserver',
			class {
				constructor(cb: (entries: { isIntersecting: boolean }[]) => void) {
					setVisible = (isIntersecting) => cb([{ isIntersecting }]);
				}
				observe() {
					setVisible(true);
				}
				disconnect() {}
			}
		);
	});
	afterEach(() => vi.unstubAllGlobals());

	const show = (photos: PhotoMetadata[], cardStyle: 'flip' | 'full' = 'flip') =>
		render(PhotoCarousel, { props: { photos, linkTo: '/photo', cardStyle } });

	it('shows an empty state with no photos', () => {
		show([]);
		expect(screen.getByText('No photos available')).toBeInTheDocument();
	});

	it('keeps the number of cards fixed for a long list, without repeats in a short one', () => {
		show(makePhotos(200, 'a'));
		expect(document.querySelectorAll('a[data-slot]')).toHaveLength(24);
		expect(focusHref()).toBe('/photo/a3');
	});

	it('uses each photo once when there are fewer than the ring holds', () => {
		show(makePhotos(9, 'b'));
		const hrefs = [...document.querySelectorAll('a[data-slot]')].map((a) => a.getAttribute('href'));
		expect(new Set(hrefs).size).toBe(9);
	});

	it('drifts on its own, and stops when paused', async () => {
		show(makePhotos(30, 'c'));
		run(4000);
		expect(focusHref()).not.toBe('/photo/c3');

		await fireEvent.click(screen.getByRole('button', { name: 'Pause rotation' }));
		run(6000); // let the momentum run out
		const resting = focusHref();
		run(4000);
		expect(focusHref()).toBe(resting);
		expect(frames).toHaveLength(0);
	});

	it('does not animate while off screen', () => {
		show(makePhotos(30, 'd'));
		setVisible(false);
		run(4000);
		expect(focusHref()).toBe('/photo/d3');
	});

	it('steps with the arrow keys, wrapping around the list', async () => {
		show(makePhotos(30, 'e'));
		const card = document.querySelector('a[data-slot][tabindex="0"]')!;
		for (let i = 0; i < 4; i++) await fireEvent.keyDown(card, { key: 'ArrowLeft' });
		run(900);
		expect(focusHref()).toBe('/photo/e29');
	});

	it('holds still for a keyboard-focused card, and follows it with the arrow keys', async () => {
		// Only the drift is under test; jsdom has no notion of focus-visible from a script.
		const matches = Element.prototype.matches;
		vi.spyOn(Element.prototype, 'matches').mockImplementation(function (this: Element, q) {
			return q === ':focus-visible' ? this === document.activeElement : matches.call(this, q);
		});
		show(makePhotos(30, 'k'));
		document.querySelector<HTMLElement>('a[data-slot][tabindex="0"]')!.focus();
		run(4000);
		expect(focusHref()).toBe('/photo/k3');

		await fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' });
		run(6000);
		expect(focusHref()).toBe('/photo/k4');
		expect(document.activeElement).toHaveAttribute('href', '/photo/k4');

		(document.activeElement as HTMLElement).blur();
		run(4000);
		expect(focusHref()).not.toBe('/photo/k4');
		vi.restoreAllMocks();
	});

	it('never moves by itself under reduced motion, but still obeys the arrow keys', async () => {
		setViewport({ reducedMotion: true });
		show(makePhotos(30, 'f'));
		run(4000);
		expect(focusHref()).toBe('/photo/f3');
		expect(screen.queryByRole('button', { name: 'Pause rotation' })).not.toBeInTheDocument();

		await fireEvent.keyDown(document.querySelector('a[data-slot]')!, { key: 'ArrowRight' });
		flushSync();
		expect(focusHref()).toBe('/photo/f4');
	});

	it('resumes at the photo that was in front when it was left', async () => {
		const photos = makePhotos(30, 'g');
		const first = show(photos);
		await fireEvent.keyDown(document.querySelector('a[data-slot]')!, { key: 'ArrowRight' });
		run(900);
		first.unmount();

		show(photos);
		expect(focusHref()).toBe('/photo/g4');
	});

	it('faces the cards outward in the full style, where the keyboard works on the front one', () => {
		show(makePhotos(30, 'n'), 'full');
		const cards = document.querySelectorAll<HTMLElement>('a[data-slot]');
		expect(cards).toHaveLength(14);
		expect(cards[0].style.transform).not.toContain('rotateY(90deg)');
		expect(focusHref()).toBe('/photo/n0');
		expect(cards[0].querySelector('img')).toHaveAttribute('src', '/api/squares/n0.jpg');
	});

	it('stands the cards on edge in the flip style', () => {
		show(makePhotos(30, 'o'));
		const card = document.querySelector<HTMLElement>('a[data-slot]')!;
		expect(card.style.transform).toContain('rotateY(90deg)');
		expect(card.querySelector('img')).toHaveAttribute('src', '/api/thumbs/o0.jpg');
	});

	it('uses smaller cards on a phone', () => {
		const width = () => document.querySelector<HTMLElement>('a[data-slot]')!.style.width;
		const desktop = show(makePhotos(30, 'm'));
		expect(width()).toBe('260px');
		desktop.unmount();

		setViewport({ mobile: true });
		show(makePhotos(30, 'm'));
		expect(width()).toBe('120px');
	});

	it('marks videos with their duration on both sides', () => {
		show([{ ...makePhotos(1, 'h')[0], kind: 'video', duration: 65 }]);
		const badges = screen.getAllByTestId('video-badge');
		expect(badges).toHaveLength(2);
		badges.forEach((b) => expect(b).toHaveTextContent('1:05'));
	});
});
