import { Quaternion, Vector3 } from 'three';
import { EARTH_RADIUS, MOON_DISTANCE } from '../physics/facts';
import { MOON_POSITION, NORTH, RULER } from '../world/layout';
import { blendLayers, copyLayers, type Layers, restingLayers } from '../world/layers';
import { DEG, easeInOut, lerp, saturate, smoothstep, track } from '../world/math';
import { blendPose, cameraPosition, clonePose, copyPose, type Pose, zoomPath } from '../world/pose';
import { blendWorld, REST, type World } from '../world/state';
import {
	type Frame,
	makeFrame,
	chainDistance,
	chainPose,
	drivePose,
	openingPose,
	usbPose
} from '../tour/frame';
import {
	type Choices,
	choicesFor,
	type Door,
	firstView,
	isTopic,
	type TopicId,
	type View,
	viewOfId
} from '../tour/explore';
import type { Measures } from '../tour/figures';
import { isPair, isUsers, type Look, tableOf, worldOf } from '../tour/looks';
import { TourMachine } from '../tour/machine';
import { fitPose, roomFor } from '../tour/plates';
import { type Mark, SEQUENCE, type Step, type SubjectId } from '../tour/sequence';
import { users } from '../tour/users';
import { usersView } from '../tour/users-poses';
import { QUIET } from '../stats/users';
import { Controls } from './controls';
import { Exhibit } from './exhibit';

/** Seconds each still is shown when motion is reduced. */
const STILL_S = 3;
/** Seconds for coming down to the ground before a scene of the drives can begin. */
const DESCENT_S = 5.4;
/** Degrees per second of the resting globe. */
const DRIFT = 0.9;

interface Flight {
	pose: Pose;
	world: World;
	layers: Partial<Layers>;
	subject: SubjectId;
	time: number;
	duration: number;
	/** From one view of the globe to another: rise, cross and come down over its surface. */
	orbit: boolean;
}

export type Place = 'system' | 'earth' | 'drive' | 'chain' | 'plates' | 'users' | TopicId;

/**
 * Decides where the camera is and what the world looks like, in both modes.
 *
 * Every change of target starts from a snapshot of what is on screen at that instant, so
 * any move can be interrupted by any other without a jump.
 */
export class Director {
	readonly machine: TourMachine;
	readonly controls = new Controls();
	readonly exhibit = new Exhibit();
	readonly pose: Pose;
	readonly world: World = { ...REST, drivesOpacity: 1, sticksOpacity: 0 };
	/** What the later parts add to the world. */
	readonly layers: Layers = restingLayers();
	frame: Frame;
	reduced = false;
	/** The visitor has taken hold of the globe; it no longer turns by itself. */
	held = false;
	#fromPose: Pose;
	#fromWorld: World;
	readonly #fromLayers: Layers = restingLayers();
	#flight: Flight | null = null;
	/** The view of a topic that is on show in free exploration, and how long it has been there. */
	#view: { view: View; time: number } | null = null;
	/** The topic last seen, which stays when the tour is left in the middle of it. */
	#topic: TopicId | null = null;
	#choices: Choices = {};
	/** Where the visitor was before entering a view through a name in the picture. */
	readonly #trail: { id: string; pose: Pose; choices: Choices }[] = [];
	#snapped = '';
	/** Called when motion is reduced and the picture is about to change abruptly. */
	onCut: () => void = () => {};

	constructor(width: number, height: number) {
		this.frame = makeFrame(width, height);
		this.pose = openingPose(this.frame);
		this.#fromPose = clonePose(this.pose);
		this.#fromWorld = { ...this.world };
		this.machine = new TourMachine(SEQUENCE);
		this.machine.onHandover = () => this.#handover();
		this.controls.adopt('earth', this.pose);
	}

	get step(): Step | null {
		return (this.machine.step && SEQUENCE[this.machine.state.index]) ?? null;
	}

	/** Local time of the current step, mapped to its nearest still when motion is reduced. */
	get time(): number {
		const step = this.step;
		const t = this.machine.state.time;
		if (!step || !this.reduced) return t;
		return step.stills[Math.min(step.stills.length - 1, Math.floor(t / STILL_S))]!;
	}

	get subject(): SubjectId {
		if (this.machine.state.mode === 'tour') return this.step?.subject(this.time) ?? 'earth';
		return this.#flight?.subject ?? this.controls.subject;
	}

	/** Things in the neighbourhood that have their name beside them at this moment. */
	get marks(): readonly Mark[] {
		const { time } = this;
		if (this.machine.state.mode !== 'tour') return [];
		return (this.step?.marks ?? []).filter(({ from, to }) => time >= from && time < to);
	}

	get view(): View | null {
		return this.#view?.view ?? null;
	}
	get topic(): TopicId | null {
		return this.machine.state.mode === 'explore' ? this.#topic : null;
	}
	get choices(): Choices {
		return this.#view ? choicesFor(this.#view.view, this.#choices) : {};
	}
	/** There is a wider view to go back to. */
	get deeper(): boolean {
		return this.#trail.length > 0;
	}
	/** Names in the picture that lead to other views. */
	get doors(): readonly Door[] {
		return (this.#flight ? null : this.view?.doors) ?? [];
	}

	get flying(): boolean {
		return this.#flight !== null;
	}

	/** The globe turns slowly while nobody has touched it and nothing else is going on. */
	get drifting(): boolean {
		const { mode } = this.machine.state;
		return (
			!this.reduced &&
			!this.held &&
			mode === 'explore' &&
			!this.#flight &&
			this.controls.subject === 'earth' &&
			this.pose.dist < 1e8
		);
	}

	setReduced(on: boolean): void {
		this.reduced = on;
		this.machine.steps = on
			? SEQUENCE.map((s) => ({
					...s,
					enter: 0.01,
					duration: (s.stills.length - 1) * STILL_S + 0.1,
					hold: Math.max(s.hold, STILL_S)
				}))
			: SEQUENCE;
	}

	resize(width: number, height: number): void {
		const before = this.frame;
		this.frame = makeFrame(width, height);
		this.controls.height = height;
		const { portrait, short } = this.frame;
		// Lists and tables stand somewhere else now, and the subject has to make room for them again.
		const turned = before.portrait !== portrait || before.short !== short;
		if (turned && this.machine.state.mode === 'explore' && this.#compose(0.7)) return;
		if (this.machine.state.mode === 'explore' && !this.#flight) {
			// Untouched, the opening view recomposes; otherwise the visitor's camera is kept.
			if (!this.held && this.controls.subject === 'earth' && this.machine.state.index < 0) {
				const fresh = openingPose(this.frame);
				fresh.quat.copy(this.pose.quat);
				copyPose(fresh, this.pose);
			} else if (turned) this.pose.shiftX = this.pose.shiftY = 0;
		}
	}

	/** Frames the open table or view once more for the window as it is. False if none is open. */
	#compose(seconds: number): boolean {
		const { look } = this.exhibit;
		const going = this.#flight?.subject ?? this.subject;
		if (look && (going === 'plates' || going === 'blocks')) {
			this.#snapshot();
			this.#fly(this.#tablePose(look), worldOf(look), 'plates', seconds);
			return true;
		}
		if (!this.#view) return false;
		const { view, time } = this.#view;
		const target = view.compose(this.frame, time, this.choices);
		this.#snapshot();
		this.#fly(target.pose, target.world, view.subject, seconds, target);
		return true;
	}

	/** Puts the camera at the exact opening view. */
	reframe(): void {
		copyPose(openingPose(this.frame), this.pose);
	}

	#snapshot(): void {
		this.#flight = null;
		copyPose(this.pose, this.#fromPose);
		Object.assign(this.#fromWorld, this.world);
		copyLayers(this.layers, this.#fromLayers);
	}

	/** The tour goes to a step: the drives may first have to be brought to where it starts. */
	#handover(): void {
		const { state } = this.machine;
		this.#close();
		const step = this.step!;
		const blocks = this.world.blocks > 1 && this.world.haze < 0.1;
		this.#snapshot();
		const settled = state.time >= step.duration;
		const plays = step.scene && !settled && !this.reduced;
		const focus = plays ? step.compose(0, this.frame).pose.focus : this.#fromPose.focus;
		const far = this.#fromPose.focus.distanceTo(focus) > 1000 || this.#fromPose.dist > 1000;
		const descent = plays && far ? DESCENT_S - 1.4 : 0;
		const placed = blocks && state.time <= 0;
		const wait = this.exhibit.follow(step, settled, this.reduced, placed, state.time, descent);
		if (!plays) return;
		if (far) state.blendDuration = Math.max(state.blendDuration, DESCENT_S);
		state.time -= Math.max(wait, descent);
	}

	/** Leaves the tour; drives that are on show stay, and become the table they were showing. */
	#leave(): void {
		const { state } = this.machine;
		if (state.mode !== 'tour') return;
		const step = this.step;
		const { time } = this;
		this.machine.exit();
		this.#topic = isTopic(step?.chapter) ? step.chapter : null;
		if (step?.scene) this.exhibit.adopt(lookOf(step.id, time), this.reduced);
	}

	/** Hands the camera to the visitor exactly where it is. */
	take(): void {
		const subject = this.subject;
		this.held = true;
		this.#leave();
		this.#flight = null;
		this.controls.adopt(subject, this.pose);
	}

	/** Leaves the tour but keeps the scene as it stands. */
	release(): void {
		const subject = this.subject;
		this.#leave();
		this.controls.adopt(subject, this.pose);
		this.held = subject !== 'earth' || this.pose.focus.lengthSq() > 1;
	}

	/** The numbers that belong to this moment, in the tour or in a view. */
	get measures(): Measures {
		if (this.#view) {
			const { view, time } = this.#view;
			return (this.#flight ? undefined : view.measures?.(time, this.choices)) ?? {};
		}
		const { step } = this;
		return (this.machine.state.mode === 'tour' && step?.measures?.(this.time)) || {};
	}

	/** Forgets the view of a topic. */
	#close(): void {
		this.#view = null;
		this.#topic = null;
		this.#trail.length = 0;
	}

	/**
	 * Shows one view of a topic.
	 * @param inside it was entered through a name in the picture, and one can go back
	 */
	open(id: string, inside = false): void {
		const found = viewOfId(id);
		if (!found) return;
		const before = this.#view?.view.id;
		if (inside && before && before !== id)
			this.#trail.push({ id: before, pose: clonePose(this.pose), choices: this.#choices });
		else this.#trail.length = 0;
		const kept = this.#view?.view.choices?.filter((c) => c.lasting && c.id in this.#choices) ?? [];
		this.#choices = Object.fromEntries(kept.map((c) => [c.id, this.#choices[c.id]!]));
		this.#enter(found.view, null, before === id ? 1.8 : 4.2);
	}

	/** Returns to the view from which this one was entered, as it was left. */
	back(): void {
		const last = this.#trail.pop();
		const found = last && viewOfId(last.id);
		if (!found) return;
		this.#choices = last.choices;
		this.#enter(found.view, last.pose, 2.6);
	}

	/** Changes one thing in the view; the camera stays where the visitor has it. */
	choose(id: string, value: number): void {
		if (!this.#view) return;
		this.#choices = { ...this.#choices, [id]: value };
		this.#enter(this.#view.view, this.#flight ? null : this.pose, 1.4);
	}

	/** Plays what happens in the view once more. */
	replayView(): void {
		if (this.#view) this.#enter(this.#view.view, this.#flight ? null : this.pose, 0.8);
	}

	#enter(view: View, pose: Pose | null, seconds: number): void {
		this.#leave();
		this.#snapshot();
		this.exhibit.leave();
		this.held = true;
		const target = view.compose(this.frame, 0, choicesFor(view, this.#choices));
		this.#view = { view, time: 0 };
		this.#topic = viewOfId(view.id)!.topic.id;
		this.#fly(pose ? clonePose(pose) : target.pose, target.world, view.subject, seconds, target);
	}

	/** Travels to one of the subjects that can be explored on their own. */
	visit(place: Place): void {
		if (isTopic(place)) return this.open(firstView(place).id);
		const { look } = this.exhibit;
		if (place === 'plates')
			return this.look(look && !isUsers(look) ? look : { by: 'content', network: 'mobile' });
		if (place === 'users') return this.look(look && isUsers(look) ? look : { by: 'people' });
		this.#leave();
		this.#close();
		this.#snapshot();
		this.exhibit.leave();
		const f = this.frame;
		const rest: World = { ...REST, drivesOpacity: 1, sticksOpacity: 0 };
		const middle = f.portrait ? 0 : 0.02;
		const targets: Record<Exclude<Place, 'plates' | 'users' | TopicId>, () => [Pose, World]> = {
			earth: () => [openingPose(f), rest],
			drive: () => [drivePose(f, -18, 26, 0, middle), rest],
			chain: () => [
				{ ...usbPose(f), shiftX: 0, shiftY: middle },
				{ ...rest, sticksOpacity: 1, satellites: 0 }
			],
			system: () => [
				// Left of the list of places on wide screens.
				chainPose(
					f,
					MOON_DISTANCE / 2,
					chainDistance(f, MOON_DISTANCE, 0.68),
					62,
					0,
					f.portrait ? 0 : -0.06,
					0
				),
				{ ...rest, satellites: 0 }
			]
		};
		const [pose, world] = targets[place]();
		if (place === 'system') pose.focus.copy(MOON_POSITION).multiplyScalar(0.5);
		this.held = place !== 'earth';
		this.#fly(pose, world, place, 5);
	}

	/** Shows one of the tables of the hundred drives. The camera only moves if it has to. */
	look(look: Look): void {
		const near = this.subject === 'plates' && this.exhibit.opacity > 0.5;
		this.#leave();
		this.#close();
		const before = this.exhibit.look;
		const seconds = this.exhibit.arrange(look, this.reduced);
		this.#snapshot();
		this.held = true;
		const stay = near && before !== null && viewOf(before) === viewOf(look);
		const pose = stay ? clonePose(this.pose) : this.#tablePose(look);
		this.#fly(pose, worldOf(look), 'plates', near ? Math.max(1.6, seconds) : 5);
	}

	/** Forms the groups of the chosen table once more. */
	regroup(): void {
		this.exhibit.regroup(this.reduced);
	}

	/** Goes back to the whole of the table. */
	recompose(): void {
		const { look } = this.exhibit;
		if (!look) return;
		this.#snapshot();
		this.#fly(this.#tablePose(look), worldOf(look), 'plates', 1.6);
	}

	#tablePose(look: Look): Pose {
		const pair = isPair(look);
		const turned = pair && this.frame.portrait;
		const room = roomFor(this.frame, pair);
		// On tall screens the table lies below the drives instead of sentences above them.
		if (this.frame.portrait) Object.assign(room, { top: pair ? 0.16 : 0.14, bottom: pair ? 0.5 : 0.48 });
		if (look.by === 'people' || look.by === 'data') return usersView(users(), look.by, this.frame, room);
		// Framed without the focus, so that choosing a group does not move the camera.
		const { field } = tableOf({ ...look, focus: [] });
		return fitPose(this.frame, field, turned ? -90 : pair ? 0 : -20, turned ? 74 : pair ? 50 : 39, room);
	}

	/** Comes close to one drive. */
	inspect(at: Vector3): void {
		this.#snapshot();
		const pose = clonePose(this.pose);
		pose.focus.copy(at);
		pose.dist = 0.62;
		pose.shiftX = this.frame.portrait ? 0 : 0.1;
		pose.shiftY = 0;
		this.#fly(pose, worldOf(this.exhibit.look!), 'plates', 1.8);
	}

	/** Travels to a given view of the globe. */
	show(pose: Pose): void {
		this.#leave();
		this.#close();
		this.#snapshot();
		this.exhibit.leave();
		this.held = true;
		this.#fly(pose, { ...REST, drivesOpacity: 1, sticksOpacity: 0 }, 'earth', 3.6);
	}

	#fly(pose: Pose, world: World, subject: SubjectId, seconds: number, layers: Partial<Layers> = {}): void {
		const orbit = pose.focus.lengthSq() < 1 && this.#fromPose.focus.lengthSq() < 1;
		this.#flight = { pose, world, layers, subject, time: 0, duration: this.reduced ? 0.01 : seconds, orbit };
		if (this.reduced) this.onCut();
	}

	/** Where the camera is going, or where it is if it is at rest. */
	get destination(): Pose {
		return this.#flight?.pose ?? this.pose;
	}

	/** Lanes of motion that are active, for the frame scheduler. */
	get transitioning(): boolean {
		const s = this.machine.state;
		if (s.mode === 'tour' && s.paused) return false;
		return (
			this.#flight !== null ||
			this.#unfinished ||
			this.exhibit.moving ||
			(s.mode === 'tour' && this.machine.blend < 1)
		);
	}

	get demonstrating(): boolean {
		return (!this.reduced && this.machine.animating) || this.#playing;
	}

	/** Something is still happening in the view on show. */
	get #playing(): boolean {
		const shown = this.#view;
		return shown !== null && !this.#flight && shown.time < (shown.view.plays ?? 0);
	}

	advance(dt: number): void {
		const { machine, pose } = this;
		machine.advance(dt);
		const touring = machine.state.mode === 'tour';
		if (!touring || !machine.state.paused) this.exhibit.advance(dt, touring ? this.time : null);
		if (machine.state.mode === 'tour') {
			const step = this.step!;
			const time = this.time;
			const target = step.compose(time, this.frame);
			if (this.reduced) {
				const key = `${step.id}:${time}`;
				if (key !== this.#snapped) this.onCut();
				this.#snapped = key;
			}
			const { t, turn } = this.#progress(target.pose, machine.blend);
			blendPose(this.#fromPose, target.pose, t, pose, turn);
			this.#clearGround(t);
			this.#mix(target.world, t);
			blendLayers(this.#fromLayers, target, t, this.layers);
			return;
		}
		this.#snapped = '';
		const flight = this.#flight;
		if (flight) {
			flight.time += dt;
			const { t, turn } = this.#progress(flight.pose, saturate(flight.time / flight.duration));
			blendPose(this.#fromPose, flight.pose, t, pose, turn);
			if (flight.orbit && t < 1) {
				const from = this.#fromPose;
				_backward.set(0, 0, 1).applyQuaternion(from.quat);
				_toward.set(0, 0, 1).applyQuaternion(flight.pose.quat);
				const way = _backward.angleTo(_toward) * EARTH_RADIUS;
				const path = zoomPath(way, from.dist - EARTH_RADIUS, flight.pose.dist - EARTH_RADIUS, t);
				pose.dist = EARTH_RADIUS + path.dist;
				if (way > 1) pose.quat.copy(from.quat).slerp(flight.pose.quat, 1 - path.remaining / way);
			}
			this.#clearGround(t);
			this.#mix(flight.world, t);
			blendLayers(this.#fromLayers, flight.layers, t, this.layers);
			if (t >= 1) {
				this.#flight = null;
				this.controls.adopt(flight.subject, pose);
			}
			return;
		}
		if (this.#unfinished) this.#finish(dt);
		if (this.#playing) {
			const shown = this.#view!;
			const end = shown.view.plays!;
			shown.time = this.reduced ? end : Math.min(end, shown.time + dt);
			copyLayers(shown.view.compose(this.frame, shown.time, this.choices), this.layers);
		}
		if (this.drifting) this.controls.turn(pose, DRIFT * dt, 0);
		this.controls.update(dt, pose, this.reduced);
	}

	/** Beside the drives something stands half done, because the tour was left there. */
	get #unfinished(): boolean {
		const { look } = this.exhibit;
		if (!look || this.#flight || this.machine.state.mode === 'tour') return false;
		const to = this.#complete(look);
		return FINISHING.some((key) => this.world[key] !== to[key]);
	}

	#complete(look: Look): World {
		const to = worldOf(look);
		if (this.world.blocks > 0) to.haze = 1;
		return to;
	}

	#finish(dt: number): void {
		const to = this.#complete(this.exhibit.look!);
		const step = this.reduced ? 1 : dt / FINISH_S;
		for (const key of FINISHING) {
			const left = to[key] - this.world[key];
			this.world[key] = Math.abs(left) <= step ? to[key] : this.world[key] + Math.sign(left) * step;
		}
	}

	/**
	 * Progress of the zoom and of the turn at k ∈ [0, 1] of a move.
	 *
	 * The USB drive floats far from anything else, with the Earth behind it. On the way there
	 * the camera turns first, and on the way back last, so the Earth never leaves the frame;
	 * and the long approach during which only the Earth can be seen is passed quickly.
	 */
	#progress(to: Pose, k: number): { t: number; turn: number } {
		const afloat = (p: Pose) => p.dist < 1e6 && p.focus.distanceToSquared(RULER.origin) < 1e14;
		if (afloat(to) && !afloat(this.#fromPose)) return { t: APPROACH(k), turn: easeInOut(k * 2.9) };
		if (afloat(this.#fromPose) && !afloat(to))
			return { t: 1 - APPROACH(1 - k), turn: easeInOut(k * 2.9 - 1.9) };
		return { t: easeInOut(k), turn: easeInOut(k) };
	}

	/** Blends the world, letting things fade where they stand instead of shrinking away. */
	#mix(to: World, t: number): void {
		const from = this.#fromWorld;
		const out = blendWorld(from, to, t, this.world);
		if (t >= 1) return;
		out.drivesOpacity = fade(from.drivesOpacity, to.drivesOpacity, t);
		out.sticksOpacity = fade(from.sticksOpacity, to.sticksOpacity, t);
		if (to.drivesOpacity < 0.01) out.drives = from.drives;
		else if (from.drivesOpacity < 0.01) out.drives = to.drives;
		if (to.sticksOpacity < 0.01)
			Object.assign(out, { sticks: from.sticks, chains: from.chains, cap: from.cap });
		else if (from.sticksOpacity < 0.01)
			Object.assign(out, { sticks: to.sticks, chains: to.chains, cap: to.cap });
		// Blocks stay on the ground as the camera leaves and are there when it returns.
		if (to.blocks < 0.001) {
			out.blocks = t < 0.7 ? from.blocks : 0;
			Object.assign(out, { haze: from.haze, taken: from.taken });
		} else {
			if (from.blocks < 0.001) Object.assign(out, { blocks: t > 0.4 ? to.blocks : 0, haze: to.haze });
			// The drives shown elsewhere are missing from their block from the first moment on.
			out.taken = to.taken;
		}
	}

	#at = new Vector3();

	/** On the way between two views the camera may not cut through the Earth. */
	#clearGround(t: number): void {
		if (t <= 0 || t >= 1) return;
		const { pose } = this;
		for (let i = 0; i < 24; i++) {
			const p = cameraPosition(pose, this.#at);
			const clearance = p.length() - EARTH_RADIUS;
			const wanted = Math.min(0.1 * pose.dist, 1.5e6) * smoothstep(0, 0.12, t) * smoothstep(1, 0.88, t);
			if (clearance >= wanted) return;
			_toward.copy(p).normalize();
			_backward.set(0, 0, 1).applyQuaternion(pose.quat);
			_axis.crossVectors(
				_backward,
				pose.focus.lengthSq() > 1 ? _toward.copy(pose.focus).normalize() : _toward
			);
			if (_axis.lengthSq() < 1e-8) _axis.copy(NORTH);
			pose.quat.premultiply(_turn.setFromAxisAngle(_axis.normalize(), 2.5 * DEG));
		}
	}
}

/** Tables with the same view can follow each other without moving the camera. */
const viewOf = (look: Look): string =>
	look.by === 'people' || look.by === 'data' ? look.by : isPair(look) ? 'pair' : 'plate';

/** People and blocks finish by themselves when the visitor leaves the tour halfway, at this pace. */
const FINISH_S = 1.4;
const FINISHING = ['crowd', 'offline', 'split', 'lit', 'haze'] as const;

/** The table a step of the tour is showing when the visitor leaves it there. */
export function lookOf(step: string, time: number): Look {
	switch (step) {
		case 'sample':
			return { by: 'plain', network: 'mobile' };
		case 'streaming':
		case 'remaining':
			return { by: 'content', network: 'mobile' };
		case 'apps':
			return { by: 'apps', network: 'mobile' };
		case 'companies':
			return { by: time < 5 ? 'apps' : 'owners', network: 'mobile' };
		case 'networks':
			return { by: 'apps', network: 'both' };
		case 'people':
			return time < 2.8 ? { by: 'plain', network: 'both' } : { by: 'people' };
		case 'connections':
			return { by: 'connections' };
		case 'quiet':
			return { by: time < QUIET.cut ? 'connections' : time < QUIET.loosen ? 'sims' : 'data' };
		case 'pages':
			return { by: 'pages' };
		case 'counting':
			return { by: 'both' };
		case 'crawlers':
			return { by: 'crawlers' };
		default:
			return { by: 'plain', network: 'both' };
	}
}

const APPROACH = track([
	[0, 0],
	[0.18, 0.06],
	[0.42, 0.4],
	[0.58, 0.8],
	[0.8, 0.97],
	[1, 1]
]);

const _toward = new Vector3();
const _backward = new Vector3();
const _axis = new Vector3();
const _turn = new Quaternion();

const fade = (a: number, b: number, t: number) =>
	b > a ? lerp(a, b, smoothstep(0.45, 0.95, t)) : lerp(a, b, smoothstep(0, 0.4, t));
