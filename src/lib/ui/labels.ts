export type Side = 'right' | 'left' | 'above' | 'below';

export interface LabelRequest {
	/** The point the label belongs to, in CSS pixels. */
	x: number;
	y: number;
	width: number;
	height: number;
	/** Where it was last time; kept if it still fits, so that labels do not jump about. */
	side: Side | null;
}

export interface Box {
	left: number;
	top: number;
	right: number;
	bottom: number;
}

/** The box around several others. */
export const around = (boxes: readonly (Box | null | undefined)[]): Box =>
	boxes.reduce<Box>(
		(all, b) =>
			b
				? {
						left: Math.min(all.left, b.left),
						top: Math.min(all.top, b.top),
						right: Math.max(all.right, b.right),
						bottom: Math.max(all.bottom, b.bottom)
					}
				: all,
		{ left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity }
	);

const SIDES: readonly Side[] = ['right', 'left', 'above', 'below'];
const GAP = 9;

export function labelBox(r: LabelRequest, side: Side): Box {
	const { x, y, width: w, height: h } = r;
	if (side === 'right') return { left: x + GAP, top: y - h / 2, right: x + GAP + w, bottom: y + h / 2 };
	if (side === 'left') return { left: x - GAP - w, top: y - h / 2, right: x - GAP, bottom: y + h / 2 };
	const top = side === 'above' ? y - GAP + 2 - h : y + GAP - 2;
	return { left: x - w / 2, top, right: x + w / 2, bottom: top + h };
}

export const meet = (a: Box, b: Box, slack = 0) =>
	a.left < b.right + slack && b.left < a.right + slack && a.top < b.bottom && b.top < a.bottom;

/**
 * Chooses a side for every label so that none covers another, its neighbours' points, or
 * leaves `bounds`. Earlier labels matter more; one that fits nowhere is left out.
 */
export function layoutLabels(
	labels: readonly (LabelRequest | null)[],
	bounds: Box,
	obstacles: readonly Box[] = []
): (Side | null)[] {
	const taken: Box[] = [...obstacles];
	const points = labels.map((l) => l && { left: l.x - 4, top: l.y - 4, right: l.x + 4, bottom: l.y + 4 });
	return labels.map((label, i) => {
		if (!label) return null;
		const order = label.side ? [label.side, ...SIDES.filter((s) => s !== label.side)] : SIDES;
		for (const side of order) {
			const box = labelBox(label, side);
			if (
				box.left < bounds.left ||
				box.right > bounds.right ||
				box.top < bounds.top ||
				box.bottom > bounds.bottom ||
				taken.some((t) => meet(box, t, 6)) ||
				points.some((p, j) => p && j !== i && meet(box, p, 0))
			)
				continue;
			taken.push(box);
			return side;
		}
		return null;
	});
}
