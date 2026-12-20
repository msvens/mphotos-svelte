import type { UXConfig } from '$lib/api/types';

/** Width by height of the cards: the shape of the server's portrait images. */
export const CARD_RATIO = 4 / 5;

/** Windows narrower than this get fewer cards in `full`. */
const DESKTOP = 1024;

/**
 * How tall the carousel's cards are, and how many at most (`undefined` leaves it to the carousel).
 *
 * The ring's width follows from the two, so the height grows with the window: that keeps a margin on
 * both sides at any width. The shares were measured in the browser.
 */
export function carouselCards(
	style: UXConfig['carouselStyle'],
	window: { width: number; height: number; phone: boolean }
): { height: number; maxCards?: number } {
	// Half the window's height at most, for a phone held sideways.
	const fit = (share: number, max: number) =>
		Math.round(Math.min(share * window.width, max, window.height / 2));

	if (style === 'flip') return { height: fit(window.phone ? 0.3 : 0.28, 260) };
	if (window.phone) return { height: fit(0.31, 290), maxCards: 11 };
	return { height: fit(0.3, 290), maxCards: window.width < DESKTOP ? 12 : undefined };
}
