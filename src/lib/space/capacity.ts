/**
 * Being in view is not having room: people of one large city share what the satellites above it
 * can deliver there.
 *
 * A model for teaching, with numbers chosen by us after published ones. It describes no network.
 *
 * 1. One satellite delivers `ONE` = 6 Gbit/s to the city: one beam, as assumed in a study of 2025
 *    (`meinrath-2025`). The rest of what it can do goes to everybody else below it.
 * 2. The same frequencies can be used in one place by several satellites at once only if they stand
 *    in clearly different directions. There are `DIRECTIONS` = 8 such places, after the number that
 *    US rules of 2026 reckon with (`fcc-26-26`). Every satellite takes one of them by chance, and two
 *    in the same one count once, since they would disturb each other. With n satellites that gives
 *    8 × (1 − (7/8)ⁿ) beams on average: each further one adds an eighth less than the one before,
 *    and 48 Gbit/s are never exceeded, however many there are.
 * 3. Every active user wants `WANTED` = 100 Mbit/s (`fcc-24-27`) and gets an equal part of what
 *    there is, but not more than that.
 *
 * Real networks plan which satellite uses which frequency where, so they do better than chance; and
 * they are held back by ground stations, weather, power and demand elsewhere, which are left out.
 * Evidence and limits: research/part-07/satellite-coverage.md.
 */

/** Megabits per second that one satellite delivers to the city. */
export const ONE = 6_000;
/** How many satellites can use the same frequencies for the same place at once, at best. */
export const DIRECTIONS = 8;
/** Megabits per second that no number of satellites exceeds: the limit by spectrum. */
export const MOST = ONE * DIRECTIONS;
/** Megabits per second that an active user would like to have. */
export const WANTED = 100;

/** Megabits per second for the city from some satellites; a fraction is one that is joining. */
export const capacityOf = (satellites: number): number =>
	MOST * (1 - (1 - 1 / DIRECTIONS) ** Math.max(0, satellites));

/** Megabits per second that the next satellite would add. */
export const gainOf = (satellites: number): number => capacityOf(satellites + 1) - capacityOf(satellites);

/** Megabits per second that so many active users want, and what they get together. */
export const demandOf = (users: number): number => WANTED * Math.max(0, users);
export const deliveredTo = (users: number, satellites: number): number =>
	Math.min(demandOf(users), capacityOf(satellites));

/** Megabits per second for each active user. */
export const shareOf = (users: number, satellites: number): number =>
	Math.min(WANTED, capacityOf(satellites) / Math.max(1, users));

/** Active users up to whom everybody gets what they want. */
export const enoughFor = (satellites: number): number => capacityOf(satellites) / WANTED;

/**
 * The demonstration. With one satellite 60 active users get 100 Mbit/s each, 600 get 10 and 6,000
 * get 1. Eight satellites, the most that `SATELLITES` ever puts above the place, make 5 of that 1.
 */
export const DEMO = {
	/** The steps in which users become active, and the most. */
	users: [60, 600, 6_000],
	mostUsers: 6_000,
	mostSatellites: 8,
	/** One mark on the ground stands for this many active users. */
	usersPerMark: 20
} as const;
