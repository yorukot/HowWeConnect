/**
 * Turns published percentages into whole objects.
 *
 * Largest remainder method (Hamilton): every group first gets the whole units its share
 * covers, then the units left over go to the largest fractions. Ties are settled by the
 * larger share and then by the published order, so the same table always gives the same
 * picture. The published figures are never altered; labels must be set from them.
 */

/** A row of a table. `null` means the source does not report a value, which is not zero. */
export interface Share {
	readonly id: string;
	readonly share: number | null;
}

export interface Portion extends Share {
	/** Whole units standing for the group; 0 for shares too small to fill one. */
	readonly units: number;
}

export interface Apportionment {
	readonly portions: readonly Portion[];
	readonly units: number;
	/** Sum of the published shares, in percent. */
	readonly published: number;
	/**
	 * How the units relate to the table:
	 * `exact` the shares add up to 100; `rounding` they miss it by no more than rounding can
	 * explain; `residual` the missing part was added to the residual group.
	 */
	readonly method: 'exact' | 'rounding' | 'residual';
}

export interface ApportionOptions {
	/** Group that stands for everything the table leaves unnamed. */
	residual?: string;
	/** Size of the last printed digit, in percentage points. */
	precision?: number;
}

const WHOLE = 100;

export function apportion(
	shares: readonly Share[],
	units: number,
	{ residual, precision = 1 }: ApportionOptions = {}
): Apportionment {
	if (!Number.isInteger(units) || units < 1) throw new RangeError(`cannot share out ${units} units`);
	const ids = new Set<string>();
	for (const { id, share } of shares) {
		if (ids.has(id)) throw new Error(`"${id}" appears twice`);
		ids.add(id);
		if (share !== null && !(share >= 0 && share <= WHOLE)) throw new RangeError(`"${id}" has share ${share}`);
	}
	const reported = shares.filter((s) => s.share !== null);
	const published = reported.reduce((sum, s) => sum + s.share!, 0);
	if (published <= 0) throw new RangeError('no share is reported');

	// Each printed value may be off by half its last digit.
	const tolerance = (reported.length * precision) / 2 + 1e-9;
	const missing = WHOLE - published;
	const exact = Math.abs(missing) < 1e-9;
	if (!exact && missing < -tolerance) throw new RangeError(`shares add up to ${published} %`);
	const toResidual = !exact && missing > tolerance;
	if (toResidual && (residual === undefined || !ids.has(residual)))
		throw new RangeError(`${missing} % of the total has no group`);

	const basis = toResidual ? WHOLE : published;
	const quota = shares.map((s) => {
		const share = (s.share ?? 0) + (toResidual && s.id === residual ? missing : 0);
		return (share / basis) * units;
	});
	// A quota that misses a whole number by rounding in binary is that whole number.
	const counts = quota.map((q) => Math.floor(q + 1e-9));
	const left = units - counts.reduce((a, b) => a + b, 0);
	const order = quota
		.map((q, i) => ({ i, rest: q - counts[i]! }))
		.filter(({ i }) => quota[i]! > 0)
		.sort((a, b) =>
			Math.abs(b.rest - a.rest) > 1e-9 ? b.rest - a.rest : quota[b.i]! - quota[a.i]! || a.i - b.i
		);
	for (let k = 0; k < left; k++) counts[order[k]!.i]!++;

	return {
		portions: shares.map((s, i) => ({ id: s.id, share: s.share, units: counts[i]! })),
		units,
		published,
		method: exact ? 'exact' : toResidual ? 'residual' : 'rounding'
	};
}
