import { describe, it, expect } from 'vitest';
import { approach, ringRadius, slotItem, stepAngle, wrapIndex } from './ring';

describe('ring', () => {
	it('spaces the cards evenly', () => {
		expect(stepAngle(12)).toBe(30);
	});

	it('grows the radius with card size and gap', () => {
		// Four cards make a square: the radius is half a side.
		expect(ringRadius(100, 0, 4)).toBeCloseTo(50);
		expect(ringRadius(100, 20, 4)).toBeCloseTo(60);
	});

	it.each([0, 7, -13, 1000])('fills the ring with consecutive items around %i', (front) => {
		const slots = 12;
		const items = Array.from({ length: slots }, (_, s) => slotItem(s, front, slots)).sort(
			(a, b) => a - b
		);
		expect(items).toContain(front);
		items.forEach((item, i) => expect(item).toBe(items[0] + i));
		expect(Math.max(...items.map((i) => Math.abs(i - front)))).toBe(slots / 2);
	});

	it('changes only the card at the back when the ring advances by one', () => {
		const slots = 12;
		const changed = Array.from({ length: slots }, (_, s) => s).filter(
			(s) => slotItem(s, 5, slots) !== slotItem(s, 6, slots)
		);
		expect(changed).toHaveLength(1);
		expect(Math.abs(slotItem(changed[0], 6, slots) - 6)).toBe(slots / 2);
	});

	it('wraps items around the photo list in both directions', () => {
		expect(wrapIndex(10, 10)).toBe(0);
		expect(wrapIndex(-1, 10)).toBe(9);
		expect(wrapIndex(-10, 10)).toBe(0);
	});

	it('approaches the target regardless of frame rate', () => {
		const once = approach(1, 0, 32, 100);
		const twice = approach(approach(1, 0, 16, 100), 0, 16, 100);
		expect(twice).toBeCloseTo(once);
		expect(once).toBeLessThan(1);
	});
});
