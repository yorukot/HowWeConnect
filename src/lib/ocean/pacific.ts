/**
 * The one cable that the story follows: the Pacific Light Cable Network between Toucheng and the
 * Los Angeles area. Its course is the generalized one of the cable data, like all others.
 */
import { CABLES } from '../engine/cables';
import { geoToUnit } from '../world/math';
import { courseOf, Line } from './course';

export const PACIFIC_CABLE = CABLES.find((c) => c.id.startsWith('pacific-light-cable-network'))!;

/** Both ends, to the precision of a town. */
export const TOUCHENG = geoToUnit(24.86, 121.83);
export const LOS_ANGELES = geoToUnit(33.93, -118.42);

/** The whole system, measured from Taiwan; and its way to California without the branches. */
export const PACIFIC_COURSE = courseOf(PACIFIC_CABLE, [TOUCHENG]);
export const PACIFIC_LINE = new Line(PACIFIC_COURSE, LOS_ANGELES);
