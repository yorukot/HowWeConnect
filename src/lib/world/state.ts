/**
 * Everything that can change in the world besides the camera. Each tour step describes
 * the world as a function of its own time; moving between steps blends these numbers.
 */
export interface World {
	/** Network: 0 hidden, 0.5 at rest, 1 busy. */
	activity: number;
	satellites: number;
	graticule: number;
	/** log10 of the number of stacked hard drives; fractions are drives in the air. */
	drives: number;
	drivesOpacity: number;
	/** People, buildings and aircraft standing beside the stack. */
	references: number;
	/** log10 of the number of USB drives laid end to end. */
	sticks: number;
	sticksOpacity: number;
	/** 0 = cap beside the first USB drive, 1 = cap on. */
	cap: number;
	/** How many one-zettabyte chains are laid out. */
	chains: number;
	/** Seconds' worth of traffic standing on the ground as blocks of drives. */
	blocks: number;
	/** Drives missing from the first block, because they are shown somewhere else. */
	taken: number;
	/** How far the blocks have faded into the paper. */
	haze: number;
	/** People who have arrived behind the hundred drives: 0 none, 1 all hundred. */
	crowd: number;
	/** How far those who are not online have turned pale and stepped back. */
	offline: number;
	/** Drives divided into ten blocks each: first one of them, at 1 all. */
	split: number;
	/** How far the few blocks that matter have risen and taken their colour. */
	lit: number;
}

export const REST: World = {
	activity: 0.5,
	satellites: 1,
	graticule: 0.16,
	drives: 0,
	drivesOpacity: 1,
	references: 0,
	sticks: 0,
	sticksOpacity: 1,
	cap: 1,
	chains: 1,
	blocks: 0,
	taken: 0,
	haze: 0,
	crowd: 0,
	offline: 1,
	split: 0,
	lit: 0
};

export function blendWorld(a: World, b: World, t: number, out: World): World {
	for (const key of Object.keys(b) as (keyof World)[])
		out[key] = t >= 1 ? b[key] : a[key] + (b[key] - a[key]) * t;
	return out;
}
