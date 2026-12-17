import { Quaternion, Vector3 } from 'three';
import { EARTH_RADIUS } from '../physics/facts';
import { NORTH } from '../world/layout';
import { blendLayers, copyLayers, type Layers, restingLayers } from '../world/layers';
import { clamp, DEG, easeInOut, lerp, saturate, smoothstep } from '../world/math';
import { blendPose, cameraPosition, clonePose, copyPose, type Pose, zoomPath } from '../world/pose';
import { blendWorld, REST, type World } from '../world/state';
import { type Frame, makeFrame, drivePose, moonPose, openingPose } from '../tour/frame';
import {
	type Choices,
	choicesFor,
	type Door,
	firstView,
	isTopic,
	type Name,
	namesOf,
	type TopicId,
	type View,
	viewOfId
} from '../tour/explore';
import type { Measures } from '../tour/figures';
import { isPair, isUsers, type Look, offered, tableOf, worldOf } from '../tour/looks';
import { TourMachine } from '../tour/machine';
import { fitPose, roomFor } from '../tour/plates';
import { type Mark, SEQUENCE, type Step, type SubjectId } from '../tour/sequence';
import { users } from '../tour/users';
import { aboveLists } from '../tour/travel-explore';
import { usersView } from '../tour/users-poses';
import { QUIET } from '../stats/users';
import { alongside } from '../remote/alongside';
import { roomAbove } from '../remote/footing';
import { SPACE_STILL } from '../space/state';
import type { Guest } from '../space/guest';
import { Watch } from '../space/watch';
import { Controls, type Rider, takenAs } from './controls';
import { Escort } from './escort';
import { Exhibit } from './exhibit';
import { besideSatellite, satellitePose } from './framing';
import { homeView, isHome } from '../earth/home';
import { initialLayers, layersSeen, type Picture } from '../earth/layers';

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
	/** The visitor has taken the camera on the way; the rest still comes to its end. */
	loose: boolean;
}

export type Place = 'system' | 'earth' | 'drive' | 'plates' | 'users' | TopicId;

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
	readonly world: World = { ...REST, drivesOpacity: 1 };
	/** What the later parts add to the world. */
	readonly layers: Layers = restingLayers();
	frame: Frame;
	reduced = false;
	/** The visitor has taken hold of the globe; it no longer turns by itself. */
	held = false;
	/** The visitor's time and satellite in the views of the catalogue. */
	readonly watch = new Watch();
	/**
	 * Where a satellite is at a moment of the catalogue, in metres, and what it is for somebody who comes
	 * close. The answer is good until the next question; null if nothing is known of it.
	 */
	locate: (index: number, clock: number, out: Vector3) => Guest | null = () => null;
	/** The camera goes to the satellite that is followed, and stays beside it. */
	readonly #escort = new Escort();
	/** How it was beside one when a flight away from there began: the flight sets out from a place that moves. */
	#left: { readonly escort: Escort; readonly beside: number } | null = null;
	#fromPose: Pose;
	#fromWorld: World;
	readonly #fromLayers: Layers = restingLayers();
	#flight: Flight | null = null;
	/** The view of a topic that is on show in free exploration, and how long it has been there. */
	#view: { view: View; time: number } | null = null;
	/** Names that were in the picture when the tour was left; they stay as long as the picture does. */
	#kept: readonly Name[] | null = null;
	/** The topic last seen, which stays when the tour is left in the middle of it. */
	#topic: TopicId | null = null;
	#choices: Choices = {};
	/** The layers switched on at the Earth home, which it keeps while the visitor is elsewhere. */
	#homeLayers: Choices = initialLayers();
	/** Where the visitor was before entering a view through a name in the picture. */
	readonly #trail: { id: string; pose: Pose; choices: Choices }[] = [];
	#snapped = '';
	/** What the tour showed last, and the names that were there when it went elsewhere within the same step. */
	#last: { readonly step: Step; readonly time: number } | null = null;
	#named: ReadonlySet<string> = new Set();
	/** Called when motion is reduced and the picture is about to change abruptly. */
	onCut: () => void = () => {};

	constructor(width: number, height: number) {
		this.frame = makeFrame(width, height);
		this.pose = openingPose(this.frame);
		// The site opens at the Earth home, as it is before anything has been switched.
		const home = homeView(this.#homeLayers);
		this.#view = { view: home, time: 0 };
		this.#choices = this.#homeLayers;
		const { pose: _, world, ...layers } = home.compose(this.frame, 0, this.#homeLayers);
		Object.assign(this.world, world);
		copyLayers(layers, this.layers);
		this.#fromPose = clonePose(this.pose);
		this.#fromWorld = { ...this.world };
		this.machine = new TourMachine(SEQUENCE);
		this.machine.onHandover = () => this.#handover();
		this.controls.adopt('earth', this.pose);
	}

	get step(): Step | null {
		return (this.machine.step && SEQUENCE[this.machine.state.index]) ?? null;
	}

	/** Local time of the current step. */
	get time(): number {
		return this.machine.state.time;
	}

	get subject(): SubjectId {
		if (this.machine.state.mode === 'tour') return this.step?.subject(this.time) ?? 'earth';
		return this.#flight?.subject ?? this.controls.subject;
	}

	/** Things in the neighbourhood that have their name beside them at this moment. */
	get marks(): readonly Name[] {
		const { mode, returned } = this.machine.state;
		if (mode !== 'tour') {
			if (this.#flight || !this.view) return [];
			return this.#kept ?? namesOf(this.view, this.choices);
		}
		const marks = marksAt(this.step, this.time);
		// Going back, the camera is on its way to a picture that is already finished: its new names wait for it.
		return returned && this.machine.blend < 0.85 ? marks.filter(({ id }) => this.#named.has(id)) : marks;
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
		const { doors = [] } = (!this.#flight && !this.#kept && this.view) || {};
		return this.choices.open === 0 ? doors.filter(({ inside }) => !inside) : doors;
	}

	get flying(): boolean {
		return this.#flight !== null && !this.#flight.loose;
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
		this.machine.setStill(on);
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
				const shown = this.#view?.view;
				const fresh = shown && isHome(shown) ? this.#framed(shown) : openingPose(this.frame);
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
		// The Earth home keeps the camera of the visitor, as the globe always did.
		if (!this.#view || isHome(this.#view.view)) return false;
		const { view, time } = this.#view;
		const target = this.#composed(view, time);
		this.#snapshot();
		this.#fly(target.pose, target.world, this.#subjectOf(view), seconds, target);
		return true;
	}

	/** Puts the camera at the exact opening view. */
	reframe(): void {
		copyPose(openingPose(this.frame), this.pose);
	}

	#snapshot(): void {
		this.#flight = null;
		this.#kept = null;
		copyPose(this.pose, this.#fromPose);
		const escort = this.#escort;
		this.#left = escort.active ? { escort: escort.copy(), beside: this.watch.beside } : null;
		if (!this.#left) this.#land();
		escort.leave();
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
		this.#named = new Set(this.#last?.step === step ? marksAt(step, this.#last.time).map((m) => m.id) : []);
		const { returned } = state;
		const plays = step.scene && !returned && !this.reduced;
		const focus = plays ? step.compose(0, this.frame).pose.focus : this.#fromPose.focus;
		const far = this.#fromPose.focus.distanceTo(focus) > 1000 || this.#fromPose.dist > 1000;
		const descent = plays && far ? DESCENT_S - 1.4 : 0;
		const placed = blocks && state.time <= 0;
		const wait = this.exhibit.follow(step, returned, this.reduced, placed, state.time, descent);
		if (!plays) return;
		if (far) state.blendDuration = Math.max(state.blendDuration, DESCENT_S);
		state.time -= Math.max(wait, descent);
	}

	/**
	 * Leaves the tour with the picture as it is. Drives that are on show become the table they were
	 * showing, and a scene becomes the view in free exploration that shows the same thing.
	 * @param kept the picture that stays, where the visitor stays with it; else the visitor goes elsewhere
	 */
	#leave(kept?: Picture): void {
		const { state } = this.machine;
		if (state.mode !== 'tour') return;
		const step = this.step;
		const { time, marks } = this;
		this.machine.exit();
		this.#topic = isTopic(step?.chapter) ? step.chapter : null;
		const same = viewOfId(step?.view?.(time) ?? '')?.view;
		if (same) {
			this.#view = { view: same, time: same.plays ?? 0 };
			this.#kept = marks;
			if (same.catalog) this.#startWatch(undefined, 0);
		} else if (kept && !this.#topic && !step?.scene && step?.subject(time) === 'earth') this.#adoptHome(kept);
		if (step?.scene) this.exhibit.adopt(lookOf(step.id, time), this.reduced);
	}

	/** A picture of the Earth that belongs to no other place is the Earth home, with the switches of what it shows. */
	#adoptHome(kept: Picture): void {
		this.#choices = this.#homeLayers = layersSeen(kept);
		const view = homeView(this.#homeLayers);
		this.#view = { view, time: 0 };
		this.#adopted = true;
		if (view.catalog) this.#startWatch(undefined, kept.layers.space?.clock ?? 0);
	}
	/** The Earth home was adopted, and the picture has yet to become what its switches say. */
	#adopted = false;

	/**
	 * What the switches of the adopted home do not show fades, such as the few satellites of the first
	 * part: the camera stays where it is or where it was going.
	 */
	#toHome(): void {
		if (!this.#adopted || !this.#view) return;
		this.#adopted = false;
		const home = this.#composed(this.#view.view, 0);
		const flight = this.#flight;
		if (flight) return void Object.assign(flight, { world: home.world, layers: home });
		this.#snapshot();
		this.#fly(this.pose, home.world, 'earth', 1.4, home);
		this.#flight!.loose = true;
	}

	/** Hands the camera to the visitor exactly where it is. */
	take(): void {
		const subject = this.subject;
		this.held = true;
		// Half way out from beside a satellite there is nothing to turn around: the camera comes out first.
		if (this.#flight && this.#left) return;
		if (this.machine.state.mode === 'tour') this.watch.following = false;
		this.#leave({ world: this.world, layers: this.layers });
		if (this.#flight) this.#flight.loose = true;
		this.controls.adopt(takenAs(subject, this.pose), this.pose);
		this.#toHome();
	}

	/** Leaves the tour but keeps the scene as it stands. A camera that is still on its way arrives first. */
	release(): void {
		const { step } = this;
		let { subject } = this;
		const { mode, blendTime, blendDuration } = this.machine.state;
		const rest = mode === 'tour' && this.machine.blend < 1 ? blendDuration - blendTime : 0;
		const target = rest > 0 ? step!.compose(Math.max(0, this.time), this.frame) : null;
		this.#leave(
			target ? { world: target.world, layers: target } : { world: this.world, layers: this.layers }
		);
		const names = this.#kept;
		const pose = target?.pose ?? this.pose;
		subject = takenAs(subject, pose);
		const below = names !== null && this.frame.portrait;
		if (target || below) {
			this.#snapshot();
			this.#kept = names;
			const shown = target ?? { ...this.#fromLayers, pose, world: { ...this.world } };
			const aim = below ? aboveLists(shown, this.frame) : shown;
			this.#fly(aim.pose, aim.world, subject, Math.max(1.2, rest), aim);
		} else this.controls.adopt(subject, this.pose);
		this.#toHome();
		const { focus } = pose;
		this.held = subject !== 'earth' || focus.lengthSq() > 1;
	}

	/** The numbers that belong to this moment, in the tour or in a view. */
	get measures(): Measures {
		if (this.#view) {
			const { view, time } = this.#view;
			return (this.#flight ? undefined : view.measures?.(time, this.choices)) ?? {};
		}
		const { step } = this;
		const measures = (this.machine.state.mode === 'tour' && step?.measures?.(this.time)) || {};
		// Numbers wait for their picture as the sentences do. The depth belongs to the way there.
		return this.machine.arriving ? { ...measures, figures: [] } : measures;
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
		this.watch.choose(-1);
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

	/**
	 * Changes one thing in the view; the camera stays where the visitor has it.
	 * @param go the camera goes where the view shows what has been chosen, as for a choice that moves
	 */
	choose(id: string, value: number, go = false): void {
		if (!this.#view) return;
		this.#choices = { ...this.#choices, [id]: value };
		let { view } = this.#view;
		const { held } = this;
		// At the Earth home a switch may bring what another layer needs. It is remembered for the next visit.
		if (isHome(view)) {
			view = homeView((this.#homeLayers = this.#choices));
			if (!view.catalog) this.watch.choose(-1);
		}
		// Who follows a satellite stays with it.
		const follows = view.catalog && this.watch.chosen >= 0;
		if (follows && this.#escort.active) return this.#recolour(view);
		const moves = go || (!follows && (view.choices?.some((c) => c.id === id && c.moves) ?? false));
		// An untouched globe is framed for what is on now, as it is turned.
		const framed = isHome(view) && !held && !this.flying ? this.#framed(view) : null;
		this.#enter(view, framed ?? (moves || this.flying ? null : this.pose), moves ? 2.4 : 1.4);
		// The globe that turned by itself goes on turning.
		if (isHome(view)) this.held = held;
	}

	/** The pose of a view for this window, turned as the camera is now. */
	#framed(view: View): Pose {
		const { pose } = view.compose(this.frame, 0, choicesFor(view, this.#choices));
		pose.quat.copy(this.pose.quat);
		return pose;
	}

	/** Other groups are lit, while the camera goes on beside its satellite. */
	#recolour(view: View): void {
		this.#snapshot();
		const { pose: _, world, ...layers } = this.#composed(view, 0);
		this.#fly(this.pose, world, this.#subjectOf(view), 1.4, layers);
		this.#escort.take(this.#left!.escort);
		this.#left = null;
		this.#flight!.loose = true;
	}

	/** Plays what happens in the view once more. */
	replayView(): void {
		if (this.#view) this.#enter(this.#view.view, this.flying ? null : this.pose, 0.8);
	}

	/**
	 * The parts of the open view are there. Some know their exact place only now, such as a cable on
	 * ground that has just got its relief, so the camera gets its aim once more.
	 */
	arrived(): void {
		if (!this.#view || !this.#flight) return;
		const { view, time } = this.#view;
		const { pose, world, ...layers } = this.#composed(view, time);
		if (this.#aimed) copyPose(pose, this.#flight.pose);
		Object.assign(this.#flight, { world, layers });
	}
	#composed(view: View, time: number): ReturnType<View['compose']> {
		const target = view.compose(this.frame, time, this.choices);
		if (view.catalog) target.space = this.watch.dress(structuredClone(target.space ?? SPACE_STILL));
		return target;
	}

	/** Time goes on from what is on show; only where nothing is, the view says when it begins. */
	#startWatch(before: View | undefined, clock: number): void {
		const { space } = this.layers;
		if (!before?.catalog)
			this.watch.open(space.sky.presence > 0.01 ? space.clock : clock, this.reduced ? 0 : 60);
	}

	/** Picks out one satellite of the catalogue and goes there, or lets it go and returns to all of them. */
	pickOut(index: number, home = true): void {
		const view = this.view;
		if (!view?.catalog) return;
		const beside = this.#escort.active;
		// A tap on the model beside which one is, or next to it, means nothing.
		if (beside && (index === this.watch.guest || (index < 0 && !home))) return;
		this.watch.choose(index);
		const at = index >= 0 && this.locate(index, this.watch.clock, _at) ? _at : null;
		if (at) this.#enter(view, satellitePose(this.frame, at), beside ? 3.4 : 2.8);
		else if (home) this.#enter(view, null, beside ? 3 : 2.2);
	}

	/**
	 * The visitor turns the camera by hand. Beside a satellite that is turning around it; above the Earth
	 * he lets go of the one that he followed.
	 */
	turning(): void {
		if (!this.#escort.active) this.watch.following = false;
	}

	/**
	 * What the visitor does with the camera. A followed satellite stays where it is in the picture, however
	 * fast the time runs, and the zoom leads to it.
	 */
	#steer(dt: number): void {
		const { watch, pose, controls, reduced } = this;
		const escort = this.#escort;
		const guest = this.view?.catalog && watch.following ? this.locate(watch.chosen, watch.clock, _at) : null;
		if (!guest) {
			// Let go beside it, it would be gone at once: the camera returns to where one sees it fly.
			if (escort.active) return this.#rise();
			return controls.update(dt, pose, reduced);
		}
		// Its orbit leads past a camera that is too near to the Earth to see it.
		if (!escort.active && !Escort.sees(pose, guest.at)) return this.#rise();
		this.#turnTo(guest.at, escort.far ?? pose, dt);
		const rider: Rider = {
			turn: (yaw, pitch) =>
				escort.active ? escort.turn(yaw, pitch, guest) : controls.turn(pose, yaw, pitch),
			zoom: (amount) => escort.zoom(amount, pose, guest)
		};
		controls.update(dt, pose, reduced, rider);
		if (!escort.active) return this.#land();
		watch.guest = watch.chosen;
		watch.beside = escort.beside(guest);
		escort.place(this.frame, guest, pose);
	}

	/** The camera is beside no satellite any more. */
	#land(): void {
		Object.assign(this.watch, { guest: -1, beside: 0 });
	}

	#rise(): void {
		const { view } = this;
		const { chosen, clock } = this.watch;
		const at = chosen >= 0 && this.locate(chosen, clock, _at) ? satellitePose(this.frame, _at) : null;
		this.#enter(view!, at, 3);
	}

	/** Turns a view of the Earth after the satellite. */
	#turnTo(at: Vector3, pose: Pose, dt: number): void {
		const wanted = besideSatellite(at);
		const back = _backward.set(0, 0, 1).applyQuaternion(pose.quat);
		const lat = Math.asin(clamp(back.y, -1, 1)) / DEG;
		const lon = Math.atan2(-back.z, back.x) / DEG;
		const part = this.reduced ? 1 : 1 - Math.exp(-dt * 5);
		const yaw = ((((wanted.lon - lon + 180) % 360) + 360) % 360) - 180;
		// Close to a pole the meridians pass under a satellite within seconds; the camera takes its time.
		const most = this.reduced ? 180 : 90 * dt;
		this.controls.turn(pose, clamp(yaw * part, -most, most), (wanted.lat - lat) * part);
	}

	/** The flight goes to the place that the view has chosen, not to one that was kept. */
	#aimed = false;

	#enter(view: View, pose: Pose | null, seconds: number): void {
		this.#aimed = pose === null;
		this.#leave();
		this.#snapshot();
		this.exhibit.leave();
		this.held = true;
		const before = this.#view?.view;
		const target = view.compose(this.frame, 0, choicesFor(view, this.#choices));
		if (view.catalog) {
			if (before !== view) this.#startWatch(before, target.space?.clock ?? 0);
			target.space = this.watch.dress(structuredClone(target.space ?? SPACE_STILL));
		}
		this.#view = { view, time: 0 };
		// The Earth home belongs to no topic.
		this.#topic = viewOfId(view.id)?.topic.id ?? null;
		this.#fly(pose ? clonePose(pose) : target.pose, target.world, this.#subjectOf(view), seconds, target);
	}

	/** Travels to one of the subjects that can be explored on their own. */
	/** Goes to the Earth home with its switches changed on the way, as if they had been changed there. */
	visitHome(change: (layers: Choices) => Choices): void {
		this.#homeLayers = change(this.#homeLayers);
		this.visit('earth');
	}

	visit(place: Place): void {
		if (isTopic(place)) return this.open(firstView(place).id);
		if (place === 'earth') {
			this.#goHome(null, 5);
			// Untouched, it turns slowly.
			this.held = false;
			return;
		}
		const { look } = this.exhibit;
		if (place === 'plates')
			return this.look(look && !isUsers(look) ? look : { by: 'content', network: 'mobile' });
		if (place === 'users') return this.look(look && isUsers(look) ? look : { by: 'people' });
		this.#leave();
		this.#close();
		this.#snapshot();
		this.exhibit.leave();
		const f = this.frame;
		const rest: World = { ...REST, drivesOpacity: 1 };
		const middle = f.portrait ? 0 : 0.02;
		const targets: Record<Exclude<Place, 'earth' | 'plates' | 'users' | TopicId>, () => [Pose, World]> = {
			drive: () => [drivePose(f, -18, 26, 0, middle), rest],
			system: () => [moonPose(f), { ...rest, satellites: 0 }]
		};
		const [pose, world] = targets[place]();
		this.held = true;
		this.#fly(pose, world, place, 5);
	}

	/**
	 * The Earth home with the layers that were on there: its opening view, or the camera at `pose`.
	 * A satellite that was chosen is let go.
	 */
	#goHome(pose: Pose | null, seconds: number): void {
		this.watch.choose(-1);
		if (!isHome(this.view)) this.#close();
		this.#choices = this.#homeLayers;
		this.#enter(homeView(this.#homeLayers), pose, seconds);
	}

	/** Shows one of the tables of the hundred drives. The camera only moves if it has to. */
	look(wanted: Look): void {
		const look = offered(wanted);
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

	/** Travels to a given view of the globe, at the Earth home with what is switched on there. */
	show(pose: Pose): void {
		this.#goHome(pose, 3.6);
	}

	#fly(pose: Pose, world: World, subject: SubjectId, seconds: number, layers: Partial<Layers> = {}): void {
		const orbit = pose.focus.lengthSq() < 1 && this.#fromPose.focus.lengthSq() < 1;
		this.#flight = {
			pose,
			world,
			layers,
			subject,
			time: 0,
			duration: this.reduced ? 0.01 : seconds,
			orbit,
			loose: false
		};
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
		return shown !== null && !this.#flight && shown.time < this.#lengthOf(shown.view);
	}

	/** The view on show goes on by itself. Nothing in it waits to be finished. */
	get running(): boolean {
		const shown = this.#view;
		return shown !== null && !this.reduced && !this.#flight && shown.time < this.#runOf(shown.view);
	}
	#runOf(view: View): number {
		return view.runs?.(choicesFor(view, this.#choices)) ?? 0;
	}

	#subjectOf(view: View): SubjectId {
		return view.turns?.(choicesFor(view, this.#choices)) ?? view.subject;
	}

	/** Seconds until everything has happened in a view, with what the visitor has chosen. */
	#lengthOf(view: View): number {
		return view.lasts?.(choicesFor(view, this.#choices)) ?? view.plays ?? 0;
	}

	advance(dt: number): void {
		const { machine, pose } = this;
		machine.advance(dt);
		const touring = machine.state.mode === 'tour';
		if (!touring || !machine.state.paused) this.exhibit.advance(dt, touring ? this.time : null);
		if (machine.state.mode === 'tour') {
			const step = this.step!;
			const { time } = this;
			const target = step.compose(time, this.frame);
			this.#last = { step, time };
			if (this.reduced) {
				const key = `${step.id}:${time}`;
				if (key !== this.#snapped) this.onCut();
				this.#snapped = key;
			}
			const t = step.pace?.(machine.blend) ?? easeInOut(machine.blend);
			const [from, to] = alongside({ ...this.#fromLayers, pose: this.#fromPose }, target, t);
			blendPose(from.pose, to.pose, t, pose);
			this.#clearGround(t, from.pose, to.pose);
			this.#mix(target.world, t);
			blendLayers(from, to, t, this.layers);
			return;
		}
		this.#snapped = '';
		this.#last = null;
		const watching = this.view?.catalog;
		if (watching) this.watch.advance(dt, this.reduced);
		this.#explore(dt);
		if (watching) this.watch.dress(this.layers.space);
	}

	#explore(dt: number): void {
		const { pose } = this;
		const flight = this.#flight;
		if (flight) {
			flight.time += dt;
			const t = easeInOut(saturate(flight.time / flight.duration));
			if (this.#left) this.#setOut(this.#left, t);
			const start = { ...this.#fromLayers, pose: this.#fromPose };
			const end = { ...flight.layers, pose: flight.pose };
			const [a, b] = flight.loose ? [start, end] : alongside(start, end, t);
			if (flight.loose) {
				this.#steer(dt);
				// Another one has begun.
				if (this.#flight !== flight) return;
			} else blendPose(a.pose, b.pose, t, pose);
			if (flight.orbit && !flight.loose && t < 1) {
				const from = this.#fromPose;
				_backward.set(0, 0, 1).applyQuaternion(from.quat);
				_toward.set(0, 0, 1).applyQuaternion(flight.pose.quat);
				const way = _backward.angleTo(_toward) * EARTH_RADIUS;
				const path = zoomPath(way, from.dist - EARTH_RADIUS, flight.pose.dist - EARTH_RADIUS, t);
				pose.dist = EARTH_RADIUS + path.dist;
				if (way > 1) pose.quat.copy(from.quat).slerp(flight.pose.quat, 1 - path.remaining / way);
			}
			if (!flight.loose) this.#clearGround(t, a.pose, b.pose);
			this.#mix(flight.world, t);
			blendLayers(a, b, t, this.layers);
			if (t >= 1) {
				if (this.#left) this.#land();
				this.#flight = this.#left = null;
				if (!flight.loose) this.controls.adopt(flight.subject, pose);
			}
			return;
		}
		if (this.#unfinished) this.#finish(dt);
		if (this.#playing || this.running) {
			const shown = this.#view!;
			const end = this.#lengthOf(shown.view) || this.#runOf(shown.view);
			shown.time = this.reduced ? end : Math.min(end, shown.time + dt);
			copyLayers(this.#composed(shown.view, shown.time), this.layers);
		}
		if (this.drifting) this.controls.turn(pose, DRIFT * dt, 0);
		this.#steer(dt);
	}

	/** Away from beside a satellite, which flies on meanwhile: without it the model would be gone in a moment. */
	#setOut({ escort, beside }: { escort: Escort; beside: number }, t: number): void {
		const { watch } = this;
		watch.beside = beside * (1 - smoothstep(0, 0.6, t));
		const guest = this.view?.catalog ? this.locate(watch.guest, watch.clock, _at) : null;
		if (guest) escort.place(this.frame, guest, this.#fromPose);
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

	/** Blends the world, letting things fade where they stand instead of shrinking away. */
	#mix(to: World, t: number): void {
		const from = this.#fromWorld;
		const out = blendWorld(from, to, t, this.world);
		if (t >= 1) return;
		out.drivesOpacity = fade(from.drivesOpacity, to.drivesOpacity, t);
		if (to.drivesOpacity < 0.01) out.drives = from.drives;
		else if (from.drivesOpacity < 0.01) out.drives = to.drives;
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
	#clearGround(t: number, from: Pose, to: Pose): void {
		if (t <= 0 || t >= 1) return;
		const { pose } = this;
		const wanted = Math.min(0.1 * pose.dist, 1.5e6) * smoothstep(0, 0.12, t) * smoothstep(1, 0.88, t);
		for (let i = 0; i < 24; i++) {
			const p = cameraPosition(pose, this.#at);
			const clearance = p.length() - EARTH_RADIUS;
			if (clearance >= wanted) break;
			_toward.copy(p).normalize();
			_backward.set(0, 0, 1).applyQuaternion(pose.quat);
			_axis.crossVectors(
				_backward,
				pose.focus.lengthSq() > 1 ? _toward.copy(pose.focus).normalize() : _toward
			);
			if (_axis.lengthSq() < 1e-8) _axis.copy(NORTH);
			pose.quat.premultiply(_turn.setFromAxisAngle(_axis.normalize(), 2.5 * DEG));
		}
		// The cabin and the station stand on ground of their own, higher than a smooth Earth.
		const { home, station } = this.layers.remote;
		if (home + station <= 0) return;
		const room = (p: Pose) => roomAbove(cameraPosition(p, this.#at), p.dist);
		const lack = wanted + Math.min(0, room(from), room(to)) - room(pose);
		if (lack > 0) pose.focus.addScaledVector(_toward.copy(this.#at).normalize(), lack);
	}
}

/** Names that a step has in its picture at a moment. */
const marksAt = (step: Step | null, time: number): readonly Mark[] =>
	(step?.marks ?? []).filter(({ from, to }) => time >= from && time < to);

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

const _toward = new Vector3();
const _backward = new Vector3();
const _axis = new Vector3();
const _turn = new Quaternion();
const _at = new Vector3();

const fade = (a: number, b: number, t: number) =>
	b > a ? lerp(a, b, smoothstep(0.45, 0.95, t)) : lerp(a, b, smoothstep(0, 0.4, t));
