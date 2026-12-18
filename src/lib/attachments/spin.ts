import type { Attachment } from 'svelte/attachments';

/** Horizontal travel before a press becomes a drag. Below it, a press is a tap. */
const DRAG_THRESHOLD = 6;
/** Release velocity is measured over this much of the drag's tail, in ms. */
const VELOCITY_WINDOW = 100;

interface SpinOptions {
	/** The press became a drag. */
	onStart: () => void;
	/** Pixels moved since the last call; positive is rightwards. */
	onMove: (dx: number) => void;
	/** Drag ended, with the release velocity in pixels per ms (0 if held still first). */
	onEnd: (velocity: number) => void;
}

/**
 * Horizontal dragging with momentum, over content that is itself clickable.
 *
 * Unlike `pointerDrag`, a press is left alone until it has travelled: links inside keep working,
 * and the click that follows a real drag is swallowed. `touch-action` leaves vertical scrolling and
 * pinching to the browser, which then cancels the pointer.
 *
 * ```svelte
 * <div {@attach spin({ onStart, onMove, onEnd })}>…</div>
 * ```
 */
export function spin({ onStart, onMove, onEnd }: SpinOptions): Attachment<HTMLElement> {
	return (node) => {
		let pointerId: number | undefined;
		let dragging = false;
		let suppressClick = false;
		let startX = 0;
		let lastX = 0;
		let samples: { x: number; t: number }[] = [];

		const down = (event: PointerEvent) => {
			suppressClick = false;
			// A second finger is a pinch; other mouse buttons have their own meaning.
			if (pointerId !== undefined || event.button !== 0) return;
			pointerId = event.pointerId;
			startX = lastX = event.clientX;
			samples = [{ x: event.clientX, t: event.timeStamp }];
		};

		const move = (event: PointerEvent) => {
			if (event.pointerId !== pointerId) return;
			if (!dragging) {
				if (Math.abs(event.clientX - startX) < DRAG_THRESHOLD) return;
				dragging = true;
				// Only now: capturing on press would redirect a tap's click away from the link.
				node.setPointerCapture(event.pointerId);
				onStart();
			}
			onMove(event.clientX - lastX);
			lastX = event.clientX;
			samples.push({ x: event.clientX, t: event.timeStamp });
			samples = samples.filter((s) => event.timeStamp - s.t <= VELOCITY_WINDOW);
		};

		const end = (event: PointerEvent) => {
			if (event.pointerId !== pointerId) return;
			pointerId = undefined;
			if (!dragging) return;
			dragging = false;
			suppressClick = event.type === 'pointerup';
			const first = samples.find((s) => event.timeStamp - s.t <= VELOCITY_WINDOW);
			const elapsed = first ? event.timeStamp - first.t : 0;
			onEnd(first && elapsed > 0 ? (lastX - first.x) / elapsed : 0);
		};

		const click = (event: MouseEvent) => {
			if (!suppressClick) return;
			suppressClick = false;
			event.preventDefault();
			event.stopPropagation();
		};

		// Links and images are natively draggable, which would cancel ours.
		const dragstart = (event: Event) => event.preventDefault();

		node.style.touchAction = 'pan-y pinch-zoom';
		node.addEventListener('pointerdown', down);
		// On the window until captured: a fast first move can already be outside the node.
		window.addEventListener('pointermove', move);
		window.addEventListener('pointerup', end);
		window.addEventListener('pointercancel', end);
		node.addEventListener('click', click, true);
		node.addEventListener('dragstart', dragstart);
		return () => {
			node.style.touchAction = '';
			node.removeEventListener('pointerdown', down);
			window.removeEventListener('pointermove', move);
			window.removeEventListener('pointerup', end);
			window.removeEventListener('pointercancel', end);
			node.removeEventListener('click', click, true);
			node.removeEventListener('dragstart', dragstart);
		};
	};
}
