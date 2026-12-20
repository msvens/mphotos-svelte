import { describe, it, expect } from 'vitest';
import { carouselCards } from './carouselCards';

const phone = { width: 390, height: 800, phone: true };
const desktop = { width: 1280, height: 800, phone: false };

describe('carouselCards', () => {
	it('takes fewer cards as the window gets narrower', () => {
		expect(carouselCards('full', desktop)).toEqual({ height: 290, maxCards: undefined });
		expect(carouselCards('full', { ...desktop, width: 800 })).toEqual({
			height: 240,
			maxCards: 12
		});
		expect(carouselCards('full', phone)).toEqual({ height: 121, maxCards: 11 });
	});

	it('shrinks the flipping cards with the window, but not their number', () => {
		expect(carouselCards('flip', desktop)).toEqual({ height: 260 });
		expect(carouselCards('flip', phone)).toEqual({ height: 117 });
	});

	it('fits a phone held sideways', () => {
		expect(carouselCards('full', { width: 844, height: 390, phone: true }).height).toBe(195);
	});
});
