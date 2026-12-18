import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { spin } from './spin';

/** jsdom's PointerEvent support varies; a MouseEvent with the extra fields is all `spin` reads. */
function fire(
	target: EventTarget,
	type: string,
	x: number,
	t: number,
	{ pointerId = 1, button = 0 } = {}
) {
	const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, button });
	Object.defineProperty(event, 'timeStamp', { value: t });
	Object.defineProperty(event, 'pointerId', { value: pointerId });
	target.dispatchEvent(event);
}

describe('spin', () => {
	let node: HTMLDivElement;
	let link: HTMLAnchorElement;
	let detach: (() => void) | void;
	const onStart = vi.fn();
	const onMove = vi.fn();
	const onEnd = vi.fn();
	const onClick = vi.fn((e: Event) => e.preventDefault());

	beforeEach(() => {
		vi.clearAllMocks();
		node = document.createElement('div');
		node.setPointerCapture = vi.fn();
		link = document.createElement('a');
		link.href = '/photo/a';
		link.addEventListener('click', onClick);
		node.append(link);
		document.body.append(node);
		detach = spin({ onStart, onMove, onEnd })(node);
	});

	afterEach(() => {
		detach?.();
		node.remove();
	});

	it('leaves a tap alone, so its click reaches the link', () => {
		fire(link, 'pointerdown', 100, 0);
		fire(link, 'pointermove', 103, 10);
		fire(link, 'pointerup', 103, 20);
		link.click();

		expect(onStart).not.toHaveBeenCalled();
		expect(onEnd).not.toHaveBeenCalled();
		expect(onClick).toHaveBeenCalledOnce();
	});

	it('reports a drag and swallows only the click that ends it', () => {
		fire(link, 'pointerdown', 100, 0);
		fire(link, 'pointermove', 120, 10);
		fire(link, 'pointermove', 150, 20);
		fire(link, 'pointerup', 150, 20);
		link.click();

		expect(onStart).toHaveBeenCalledOnce();
		expect(onMove.mock.calls).toEqual([[20], [30]]);
		expect(onEnd).toHaveBeenCalledWith(2.5); // 50px in 20ms
		expect(onClick).not.toHaveBeenCalled();

		link.click();
		expect(onClick).toHaveBeenCalledOnce();
	});

	it('reports no velocity when the pointer rests before release', () => {
		fire(link, 'pointerdown', 100, 0);
		fire(link, 'pointermove', 150, 20);
		fire(link, 'pointerup', 150, 500);
		expect(onEnd).toHaveBeenCalledWith(0);
	});

	it('ends without eating a later click when the browser takes over the gesture', () => {
		fire(link, 'pointerdown', 100, 0);
		fire(link, 'pointermove', 120, 10);
		fire(link, 'pointercancel', 120, 20);
		expect(onEnd).toHaveBeenCalledOnce();
		link.click();
		expect(onClick).toHaveBeenCalledOnce();
	});

	it('ignores a second finger and other mouse buttons', () => {
		fire(link, 'pointerdown', 100, 0);
		fire(link, 'pointermove', 200, 10, { pointerId: 2 });
		fire(link, 'pointerup', 100, 20);
		fire(link, 'pointerdown', 100, 30, { button: 2 });
		fire(link, 'pointermove', 200, 40);
		expect(onStart).not.toHaveBeenCalled();
	});
});
