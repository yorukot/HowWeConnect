/** Blending of the plain parts of a state of Part 08: numbers from one to the other, the rest as it is at the end. */
export function blendPlain<T extends object>(a: T, b: T, t: number, out: T): T {
	const o = out as Record<string, unknown>;
	const x = a as Record<string, unknown>;
	const y = b as Record<string, unknown>;
	for (const key of Object.keys(y)) {
		const [p, q] = [x[key], y[key]];
		o[key] = typeof p === 'number' && typeof q === 'number' ? p + (q - p) * t : t < 1 ? (p ?? q) : q;
	}
	return out;
}
