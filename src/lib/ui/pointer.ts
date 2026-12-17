import type { Experience } from '../engine/experience';

/** Movement below this is a tap or an unsteady hand, not a wish to take the camera. */
const SLOP = 6;

/**
 * Turns pointer, wheel and key events on the canvas into camera movement. During the tour
 * a small threshold keeps accidental touches from interrupting it. Names lie over the picture and
 * carry `data-over`: a movement that begins on one is meant for the picture, a tap for the name.
 */
export function attachPointer(
	canvas: HTMLCanvasElement,
	tour: () => Experience | null,
	onTap: (e: PointerEvent) => void
): () => void {
	const active = new Map<number, { x: number; y: number }>();
	const listeners = new AbortController();
	const { signal } = listeners;
	const area = canvas.parentElement!;
	const meant = ({ target }: Event) =>
		target === canvas || (target instanceof Element && target.closest('[data-over]') !== null);
	let moved = false;
	let travelled = 0;
	let last = 0;
	let spread = 0;
	let wheel = 0;
	let wheelAt = 0;

	const distance = () => {
		const [a, b] = [...active.values()];
		return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
	};
	const down = (e: PointerEvent) => {
		if (e.button > 0 || !meant(e)) return;
		active.set(e.pointerId, { x: e.clientX, y: e.clientY });
		// Taken at once, a tap on a name would never reach it.
		if (e.target === canvas) canvas.setPointerCapture(e.pointerId);
		last = e.timeStamp;
		if (active.size === 1) {
			moved = false;
			travelled = 0;
		}
		spread = distance();
	};
	const move = (e: PointerEvent) => {
		const from = active.get(e.pointerId);
		const it = tour();
		if (!from || !it) return;
		const dx = e.clientX - from.x;
		const dy = e.clientY - from.y;
		active.set(e.pointerId, { x: e.clientX, y: e.clientY });
		if (active.size > 1) {
			const now = distance();
			if (spread && now && Math.abs(now - spread) > 0.5) {
				moved = true;
				for (const id of active.keys()) canvas.setPointerCapture(id);
				it.zoom(Math.log(spread / now) * 1.25);
				spread = now;
			}
			return;
		}
		travelled += Math.hypot(dx, dy);
		if (!moved && travelled < SLOP) return;
		moved = true;
		if (!canvas.hasPointerCapture(e.pointerId)) canvas.setPointerCapture(e.pointerId);
		canvas.dataset.dragging = '';
		it.drag(dx, dy, (e.timeStamp - last) / 1000);
		last = e.timeStamp;
	};
	const up = (e: PointerEvent) => {
		if (!active.delete(e.pointerId)) return;
		spread = distance();
		if (active.size) return;
		delete canvas.dataset.dragging;
		if (moved) tour()?.release(e.timeStamp - last);
		else if (e.type === 'pointerup' && e.target === canvas) onTap(e);
	};
	area.addEventListener('pointerdown', down, { signal });
	area.addEventListener('pointermove', move, { signal });
	area.addEventListener('pointerup', up, { signal });
	area.addEventListener('pointercancel', up, { signal });
	area.addEventListener(
		'wheel',
		(e) => {
			if (!meant(e)) return;
			e.preventDefault();
			const it = tour();
			if (!it) return;
			const unit = e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? 400 : 1;
			const amount = Math.max(-240, Math.min(240, e.deltaY * unit));
			if (it.state.mode === 'tour') {
				// A stray scroll does not end the tour; a deliberate one does.
				wheel = e.timeStamp - wheelAt > 400 ? 0 : wheel + Math.abs(amount);
				wheelAt = e.timeStamp;
				if (wheel < 160) return;
			}
			it.zoom(amount * (e.ctrlKey ? 0.009 : 0.0016));
		},
		{ passive: false, signal }
	);
	canvas.addEventListener(
		'keydown',
		(e) => {
			const it = tour();
			if (!it || it.state.mode === 'tour' || e.ctrlKey || e.metaKey || e.altKey) return;
			const turns: Record<string, [number, number]> = {
				ArrowLeft: [-16, 0],
				ArrowRight: [16, 0],
				ArrowUp: [0, 13],
				ArrowDown: [0, -13]
			};
			const turn = turns[e.key];
			if (turn) it.nudge(...turn);
			else if (e.key === '+' || e.key === '=') it.zoom(-0.3);
			else if (e.key === '-' || e.key === '_') it.zoom(0.3);
			else if (e.key === 'Escape' && it.state.cable >= 0) it.deselect();
			else return;
			e.preventDefault();
			e.stopPropagation();
		},
		{ signal }
	);
	return () => listeners.abort();
}
