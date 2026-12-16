/**
 * Cameras for "Who is using it?", composed for any window like those of the part before.
 *
 * The first scene rises from the drives until a hundred people fit behind them. From then on
 * the plate is the subject again; it is only left for a moment, to see one drive become ten
 * blocks.
 */
import { finish } from '../stats/choreography';
import { crowdCorners } from '../stats/crowd';
import { QUIET, type Users, type UsersSceneId } from '../stats/users';
import type { Pose } from '../world/pose';
import type { Frame } from './frame';
import { CLOSING_VIEW, type Corner, fitKey, type Key, poseAlong, type Room, roomFor } from './plates';

const PEOPLE: { corners: readonly Corner[]; middle: Corner } = {
	corners: crowdCorners(),
	middle: [0, 0.6, -6.5]
};

/** People have no names beside them, so they may come closer to the text and the margin. */
function crowdRoom(frame: Frame): Room {
	const room = roomFor(frame, false);
	if (frame.portrait) return { ...room, left: 0.04, right: 0.96, top: 0.33 };
	if (frame.short) return { ...room, left: 0.4, right: 0.97, top: 0.1 };
	return { ...room, left: room.left - 0.03, right: 0.965, top: 0.09 };
}

type View = Omit<Key, 'from' | 'to'>;
const crowdView = (users: Users): View => ({
	azimuth: -9,
	elevation: 30,
	tall: { azimuth: -10, elevation: 46 },
	field: () => finish(users.act('people')),
	beside: PEOPLE,
	room: crowdRoom
});
const blocksView = (users: Users): View => ({
	azimuth: -14,
	elevation: 45,
	field: () => finish(users.act('quiet'))
});

/** The hundred people or the thousand blocks, for free exploration. */
export function usersView(users: Users, by: 'people' | 'data', frame: Frame, tallRoom: Room): Pose {
	const view = by === 'people' ? crowdView(users) : blocksView(users);
	return fitKey(frame.portrait ? { ...view, room: () => tallRoom } : view, frame);
}

function keys(users: Users, scene: UsersSceneId): Key[] {
	const end = (id: UsersSceneId) => () => finish(users.act(id));
	const start = { from: -1, to: 0 };
	const crowd = crowdView(users);
	const plate = { azimuth: -20, elevation: 37 };
	const blocks = blocksView(users);
	const pair = { azimuth: 0, elevation: 50, pair: true, field: end('counting') };
	switch (scene) {
		case 'people':
			return [
				{ ...start, ...CLOSING_VIEW, field: () => users.start },
				// Up first, until the drives are small enough to be passed by, then back.
				{ from: 0.3, to: 4, azimuth: -16, elevation: 44, field: () => users.start },
				{ from: 2, to: 6.8, ...crowd }
			];
		case 'connections':
			return [
				{ ...start, ...crowd },
				{ from: 0.4, to: 5, ...plate, field: end('connections') }
			];
		case 'quiet':
			return [
				{ ...start, ...plate, field: end('connections') },
				{ from: QUIET.cut, to: QUIET.cut + 3, azimuth: -16, elevation: 39, field: end('connections') },
				{
					from: QUIET.loosen,
					to: QUIET.first + 0.6,
					azimuth: -24,
					elevation: 36,
					field: end('quiet'),
					units: [0, 1, 10, 11]
				},
				{ from: QUIET.all - 0.2, to: QUIET.all + 3, ...blocks }
			];
		case 'pages':
			return [
				{ ...start, ...blocks },
				{ from: 2.4, to: 6, ...plate, field: end('pages') }
			];
		case 'counting':
			return [
				{ ...start, ...plate, field: end('pages') },
				{ from: 0.2, to: 4, ...pair }
			];
		case 'crawlers':
			return [
				{ ...start, ...pair },
				{ from: 1.4, to: 5, ...plate, field: end('crawlers') },
				{ from: 7.6, to: 9.4, azimuth: -23, elevation: 36, field: end('crawlers') }
			];
	}
}

/** Pose of the camera at a moment of a scene. */
export const usersPose = (users: Users, scene: UsersSceneId, time: number, frame: Frame): Pose =>
	poseAlong(users, scene, keys(users, scene), time, frame);
