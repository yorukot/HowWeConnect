/**
 * Light between satellites, the two ways across the Pacific with a signal on each, light in glass beside
 * light in empty space, a thousand requests, and one message.
 *
 * A link is drawn as a fine line, because nobody could see it: in space nothing turns the light of a
 * laser towards an observer. It is a drawing and looks like one.
 *
 * Where a signal is follows from the time that light needs for every piece of its way: each piece
 * carries the moments at which the signal enters and leaves it, and the shader compares them with the
 * clock. The points at the heads are calculated once more on the processor with the same numbers.
 * Nothing is built while something moves. Positions are in units of the radius of the Earth.
 *
 * Seven draw calls at most, about 8,000 triangles; a scene uses three or four of them.
 */
import {
	BufferAttribute,
	BufferGeometry,
	Color,
	DynamicDrawUsage,
	InstancedBufferAttribute,
	InstancedBufferGeometry,
	Mesh,
	Points,
	type Scene,
	ShaderMaterial,
	Vector2,
	Vector3,
	Vector4
} from 'three';
import { PACIFIC_LINE } from '../../ocean/pacific';
import { EARTH_RADIUS } from '../../physics/facts';
import { type Pattern, TEACHING } from '../../space/constellation';
import {
	ARRIVED,
	type Bar,
	CHAIN,
	cities,
	course,
	JOURNEY,
	lanesIn,
	legAt,
	lightIn,
	type LinkScene,
	net,
	onChain,
	onCourse,
	PAIRS,
	pairAt,
	placeOn,
	requests,
	summitOf,
	waysOf
} from '../../space/link-views';
import { EARTH_SPIN, orbitOf } from '../../space/orbit';
import type { Paths } from '../../space/race';
import { GROUP_INDEX, LICENSED, type Path } from '../../space/route';
import { makeFrame } from '../../tour/frame';
import { ORIGIN } from '../../world/layout';
import { DEG, lerp, saturate, smoothstep } from '../../world/math';
import { color } from '../palette';
import type { TierSpec } from '../quality';
import { BEHIND_GLOBE, RIBBON } from '../shaders/line';
import { type Daylight, dusk, inkAt, NIGHT } from '../shaders/space';
import type { View } from '../view';

/** Colours on paper, and in dark space. */
const LOOK = {
	uInk: [color('ink'), new Color(NIGHT.ink)],
	uCasing: [color('paper'), new Color(NIGHT.space)],
	uBlue: [color('data'), new Color(NIGHT.data)],
	uWarm: [color('accent'), new Color('#ff9a6b')],
	uGlassTone: [color('deep').lerp(color('coast'), 0.25), new Color('#5f7f9c')]
} as const;
type Look = keyof typeof LOOK;
const LOOKS = Object.keys(LOOK) as Look[];
/** Colours by number, as the shaders take them. */
const [INK, BLUE, WARM, GREY] = [0, 1, 2, 3];
/**
 * How dark the 995 requests are that did not come from satellites, and the discs of their cities. They are
 * grey like the people of the last step: nobody knows which of them went through a cable, so they may not
 * wear its blue.
 */
const CROWD = { point: 0.74, disc: 0.5 } as const;

/** Kinds of line. The message has two, `ground` and `aloft`, in the colours of the ways of the race. */
const WAYS = { space: 0, glass: 1, ground: 2, stem: 3, height: 4, fall: 5, aloft: 6 } as const;
const WAY_COUNT = Object.keys(WAYS).length;
/** Kinds of mark. */
const [DISC, RING, CRAFT] = [0, 1, 2];
const MARKS = 64;

const COVERAGE = RIBBON.slice(RIBBON.indexOf('float coverage'));
const QUAD = [0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0];
const SQUARE = [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0];
function instanced(corners: readonly number[], count: number): InstancedBufferGeometry {
	const geometry = new InstancedBufferGeometry();
	geometry.setAttribute('position', new BufferAttribute(new Float32Array(corners), 3));
	geometry.setIndex([0, 1, 2, 0, 2, 3]);
	geometry.instanceCount = count;
	return geometry;
}
const turns = (angle: number) => angle - 2 * Math.PI * Math.floor(angle / (2 * Math.PI));
type Material = ShaderMaterial;

/** A pattern of satellites for the shader, at a moment: see `SATELLITE`. */
function setPattern(pattern: Pattern, clock: number, walk: Vector4, tilt: Vector4): void {
	const { planes, perPlane, step, spread, node, phase, inclination, altitude } = pattern;
	const rate = RATES.get(pattern) ?? orbitOf({ altitude, inclination, node, phase }).rate;
	RATES.set(pattern, rate);
	walk.set(
		turns(node * DEG - EARTH_SPIN * clock),
		(spread / planes) * DEG,
		turns(phase * DEG + rate * clock),
		((360 * step) / (planes * perPlane)) * DEG
	);
	tilt.set(
		Math.cos(inclination * DEG),
		Math.sin(inclination * DEG),
		1 + altitude / EARTH_RADIUS,
		(2 * Math.PI) / perPlane
	);
}
const RATES = new Map<Pattern, number>();

export type LinksAnchor = 'first' | 'space' | 'glass' | 'message' | 'lane-space' | 'lane-glass' | 'five';

export class Links {
	readonly #shared;
	readonly #meshes: (Mesh<BufferGeometry, Material> | Points<BufferGeometry, Material>)[] = [];
	readonly #net: Mesh<BufferGeometry, Material>;
	readonly #shell: Points<BufferGeometry, Material>;
	readonly #licensed: Points<BufferGeometry, Material>;
	readonly #ways: Mesh<BufferGeometry, Material>;
	readonly #crowd: Mesh<BufferGeometry, Material>;
	readonly #marks: Mesh<BufferGeometry, Material>;
	readonly #lanes: Mesh<BufferGeometry, Material>;
	readonly #at = new InstancedBufferAttribute(new Float32Array(MARKS * 4), 4);
	readonly #form = new InstancedBufferAttribute(new Float32Array(MARKS * 4), 4);
	/** The lines of every pair that has been shown. */
	readonly #lines = new Map<number, InstancedBufferGeometry>();
	#marked = 0;
	#view: View | null = null;
	#state: LinkScene | null = null;
	#clock = 0;

	constructor(scene: Scene, _spec: TierSpec) {
		const look = (key: Look) => ({ value: LOOK[key][0].clone() });
		this.#shared = {
			uCam: { value: new Vector3() },
			uViewport: { value: new Vector2(1, 1) },
			uDpr: { value: 1 },
			uInk: look('uInk'),
			uCasing: look('uCasing'),
			uBlue: look('uBlue'),
			uWarm: look('uWarm'),
			uGlassTone: look('uGlassTone')
		};
		const material = (
			vertexShader: string,
			fragmentShader: string,
			uniforms: Record<string, { value: unknown }>
		) =>
			new ShaderMaterial({
				transparent: true,
				depthTest: false,
				depthWrite: false,
				uniforms: { ...this.#shared, ...uniforms },
				vertexShader,
				fragmentShader
			});
		const add = <T extends Mesh<BufferGeometry, Material> | Points<BufferGeometry, Material>>(
			object: T,
			order: number
		): T => {
			object.frustumCulled = false;
			object.renderOrder = order;
			object.visible = false;
			scene.add(object);
			this.#meshes.push(object);
			return object;
		};
		const walk = () => ({ uWalk: { value: new Vector4() }, uTilt: { value: new Vector4() } });

		const { links, reached } = net();
		const lines = instanced(QUAD, links.length);
		const { perPlane } = TEACHING;
		const ends = new Float32Array(links.length * 4);
		const grow = new Float32Array(links.length * 2);
		links.forEach(({ from, to, level, chain }, i) => {
			ends.set(
				[Math.floor(from / perPlane), from % perPlane, Math.floor(to / perPlane), to % perPlane],
				i * 4
			);
			grow.set([level, chain], i * 2);
		});
		lines.setAttribute('aEnds', new InstancedBufferAttribute(ends, 4));
		lines.setAttribute('aGrow', new InstancedBufferAttribute(grow, 2));
		this.#net = add(
			new Mesh(
				lines,
				material(NET_VERTEX, NET_FRAGMENT, {
					...walk(),
					uFirst: { value: 0 },
					uFront: { value: 0 },
					uHop: { value: -1 },
					uGlow: { value: 0 },
					uWidth: { value: 1 },
					uOpacity: { value: 0 },
					uNear: { value: 0 }
				})
			),
			3
		);

		const shell = (pattern: Pattern, levels: readonly number[] | null) =>
			add(
				new Points(
					seats(pattern, levels),
					material(SHELL_VERTEX, SHELL_FRAGMENT, {
						...walk(),
						uFront: { value: 0 },
						uSize: { value: 2 },
						uTones: { value: new Vector2(1, 1) },
						uLimb: { value: 0 },
						uOpacity: { value: 0 }
					})
				),
				3.5
			);
		this.#shell = shell(TEACHING, reached);
		this.#licensed = shell(LICENSED, null);

		this.#ways = add(
			new Mesh(
				this.#geometryOf(0),
				material(WAY_VERTEX, WAY_FRAGMENT, {
					uWay: { value: Array.from({ length: WAY_COUNT }, () => new Vector4()) },
					uPulse: { value: Array.from({ length: WAY_COUNT }, () => new Vector4()) },
					uPaint: { value: Array.from({ length: WAY_COUNT }, () => new Color()) },
					uEdge: { value: 1 }
				})
			),
			3.2
		);

		const all = requests();
		const crowd = instanced(SQUARE, all.length);
		const place = (pick: (r: (typeof all)[number]) => Vector3) =>
			new InstancedBufferAttribute(new Float32Array(all.flatMap((r) => pick(r).toArray())), 3);
		crowd.setAttribute(
			'aFrom',
			place((r) => r.from)
		);
		crowd.setAttribute(
			'aTo',
			place((r) => r.to)
		);
		crowd.setAttribute(
			'aSky',
			place((r) => (r.sky ?? ORIGIN).clone().divideScalar(EARTH_RADIUS))
		);
		crowd.setAttribute(
			'aDelay',
			new InstancedBufferAttribute(
				Float32Array.from(all, (r) => r.delay),
				1
			)
		);
		this.#crowd = add(
			new Mesh(
				crowd,
				material(CROWD_VERTEX, CROWD_FRAGMENT, {
					uRun: { value: 0 },
					uDown: { value: 0 },
					uSize: { value: new Vector2(1, 2) },
					uOpacity: { value: 0 }
				})
			),
			5.2
		);

		const marks = instanced(SQUARE, 0);
		for (const [name, attribute] of [
			['aAt', this.#at],
			['aForm', this.#form]
		] as const) {
			attribute.setUsage(DynamicDrawUsage);
			marks.setAttribute(name, attribute);
		}
		this.#marks = add(new Mesh(marks, material(MARK_VERTEX, MARK_FRAGMENT, {})), 5);

		this.#lanes = add(
			new Mesh(
				instanced(SQUARE, 1),
				material(LANE_VERTEX, LANE_FRAGMENT, {
					uSpaceBar: { value: new Vector4() },
					uGlassBar: { value: new Vector4() },
					uTurns: { value: new Vector2() },
					uHeads: { value: new Vector2() },
					uSlow: { value: GROUP_INDEX },
					uWave: { value: 0.03 },
					uOpen: { value: 0 },
					uShine: { value: 0 }
				})
			),
			8
		);
	}

	/**
	 * @param clock seconds of the teaching model, see `lasersClock`
	 * @param light paper or dark space: `Heavens.light`
	 */
	update(view: View, state: LinkScene, clock: number, light: Daylight): void {
		this.#view = view;
		this.#state = state;
		this.#clock = clock;
		this.#marked = 0;
		for (const mesh of this.#meshes) mesh.visible = false;
		const s = this.#shared;
		const { dpr } = view;
		const { night } = light;
		const ink = inkAt(night);
		s.uCam.value.copy(view.position).divideScalar(EARTH_RADIUS);
		s.uViewport.value.set(view.width * dpr, view.height * dpr);
		s.uDpr.value = dpr;
		for (const key of LOOKS) dusk(LOOK[key][0], LOOK[key][1], night, s[key].value);
		// Dark and light ink have a tone between them that cannot be seen: they go out, and come back light.
		if (night > 0 && night < 1) s.uInk.value.copy(LOOK.uInk[ink.light ? 1 : 0]);

		const small = Math.min(view.width, view.height) < 600;
		this.#drawNet(view, state, clock, small, ink.strength, night);
		this.#drawWays(view, state, small, ink.strength, night);
		this.#drawCrowd(view, state, small);
		this.#drawMessage(view, state, small);
		this.#drawLanes(view, state, night);

		const marks = this.#marks;
		marks.visible = this.#marked > 0;
		if (marks.visible) {
			(marks.geometry as InstancedBufferGeometry).instanceCount = this.#marked;
			for (const attribute of [this.#at, this.#form]) {
				attribute.clearUpdateRanges();
				attribute.addUpdateRange(0, this.#marked * 4);
				attribute.needsUpdate = true;
			}
		}
		for (const mesh of this.#meshes)
			if (mesh.visible && mesh !== this.#lanes) view.place(mesh, ORIGIN, null, view.farUnit, EARTH_RADIUS);
	}

	#geometryOf(pair: number): InstancedBufferGeometry {
		let made = this.#lines.get(pair);
		if (!made) this.#lines.set(pair, (made = wayGeometry(waysOf(pair))));
		return made;
	}

	/** A mark at a point given in metres; sizes are diameters in CSS pixels. */
	#mark(at: Vector3, size: number, kind: number, tone: number, alpha: number, turn = 0): void {
		if (alpha < 0.004 || this.#marked >= MARKS) return;
		const i = this.#marked++ * 4;
		const [p, f] = [this.#at.array as Float32Array, this.#form.array as Float32Array];
		p[i] = at.x / EARTH_RADIUS;
		p[i + 1] = at.y / EARTH_RADIUS;
		p[i + 2] = at.z / EARTH_RADIUS;
		p[i + 3] = turn;
		f[i] = size;
		f[i + 1] = kind;
		f[i + 2] = tone;
		f[i + 3] = alpha;
	}

	readonly #p = new Vector3();
	readonly #q = new Vector3();
	readonly #r = new Vector3();

	#drawNet(view: View, state: LinkScene, clock: number, small: boolean, ink: number, night: number): void {
		const there = state.net > 0.002;
		this.#net.visible = this.#shell.visible = there;
		if (!there) return;
		const { dpr } = view;
		const front = state.spread * net().levels;
		const u = this.#net.material.uniforms;
		setPattern(TEACHING, clock, u.uWalk!.value, u.uTilt!.value);
		u.uFirst!.value = state.first;
		u.uFront!.value = front;
		u.uHop!.value = state.hop;
		u.uGlow!.value = state.space;
		// Near by a line may be a little stronger; a whole net of them has to be fine.
		const near = 1 - smoothstep(3e6, 1.4e7, view.altitude);
		u.uWidth!.value = lerp(small ? 0.6 : 0.7, small ? 1.2 : 1.5, near) * dpr;
		u.uOpacity!.value = state.net * lerp(night > 0.5 ? 0.62 : 0.72, 0.95, near);
		u.uNear!.value = near;

		const v = this.#shell.material.uniforms;
		setPattern(TEACHING, clock, v.uWalk!.value, v.uTilt!.value);
		v.uFront!.value = front;
		v.uSize!.value = lerp(small ? 1.9 : 2.5, 3.4, near) * dpr;
		v.uTones!.value.set(0.26, 0.95);
		v.uOpacity!.value = state.net * ink;

		// The satellites of the chain are small craft while the camera is close.
		const craft = near * state.net * ink;
		if (craft > 0.01)
			for (let i = 0; i < CHAIN.length; i++) {
				const at = onChain(i, clock, this.#p);
				const ahead = onChain(i < CHAIN.length - 1 ? i + 1 : i - 1, clock, this.#q);
				const far = at.distanceTo(view.position);
				// Close to one of them the model of the spacecraft takes the place of the mark: from 40 km on
				// its 35 m are less than two pixels.
				const apart = smoothstep(2e4, 1.4e5, far);
				const size = Math.min(small ? 26 : 40, (small ? 26 : 34) * (view.dist / far) ** 0.8);
				this.#mark(
					at,
					lerp(5, size, near),
					CRAFT,
					INK,
					craft * apart * (i < 2 ? 1 : saturate(front - i + 2)),
					this.#heading(view, at, ahead)
				);
			}
		if (state.space > 0.002 && state.first > 0.5)
			this.#mark(onChain(state.hop, clock, this.#r), small ? 7 : 8, DISC, WARM, state.space);
	}

	/** The direction on screen from one point to another, for marks that point somewhere. */
	#heading(view: View, from: Vector3, to: Vector3): number {
		const a = view.project(from, _a);
		const [x, y] = [a.x, a.y];
		const b = view.project(to, _a);
		return Math.atan2(y - b.y, b.x - x);
	}

	#drawWays(view: View, state: LinkScene, small: boolean, ink: number, night: number): void {
		const u = this.#ways.material.uniforms;
		const { dpr } = view;
		this.#ways.geometry = this.#geometryOf(pairAt(state.pair));
		const ways = u.uWay!.value as Vector4[];
		const pulses = u.uPulse!.value as Vector4[];
		const paints = u.uPaint!.value as Color[];
		const { uWarm, uBlue, uInk } = this.#shared;
		for (const way of ways) way.x = 0;
		for (const pulse of pulses) pulse.set(0, 1, 0, 1);

		const strength = state.strength;
		if (strength > 0.002 || state.message > 0.002) {
			const { space, glass } = waysOf(state.pair);
			const line = (small ? 1.5 : 2) * dpr;
			const ms = 1000;
			ways[WAYS.glass]!.set(
				strength * smoothstep(0, 0.01, state.cable),
				line,
				state.cable * glass.delay * ms,
				0
			);
			ways[WAYS.space]!.set(
				strength * smoothstep(0, 0.01, state.route),
				line,
				state.route * space.delay * ms,
				0
			);
			ways[WAYS.stem]!.set(strength * 0.3 * ink, 0.75 * dpr, state.route * space.delay * ms, 0);
			ways[WAYS.height]!.set(strength * 0.9 * ink, 1.1 * dpr, state.height, 0);
			paints[WAYS.glass]!.copy(uBlue.value);
			paints[WAYS.space]!.copy(uWarm.value);
			paints[WAYS.stem]!.copy(uWarm.value);
			paints[WAYS.height]!.copy(uInk.value);
			// What a signal has not reached yet steps back, so that the line shows how far it has come.
			const rest = night > 0.5 ? 0.42 : 0.4;
			pulses[WAYS.glass]!.set(state.elapsed, state.tail, state.glass, rest);
			pulses[WAYS.space]!.set(state.elapsed, state.tail, state.space, rest);

			const m = state.message;
			paints[WAYS.ground]!.copy(uBlue.value);
			paints[WAYS.aloft]!.copy(uWarm.value);
			for (const way of [WAYS.ground, WAYS.aloft]) {
				ways[way]!.set(m, line, 1, 0);
				pulses[way]!.set(state.sent, 0.05, 1, 0.34);
			}
		}
		const five = state.crowd * (1 - smoothstep(0.02, 0.3, state.run));
		if (five > 0.002) {
			ways[WAYS.fall]!.set(0.75 * five, 1.1 * dpr, 1, 0);
			paints[WAYS.fall]!.copy(uWarm.value);
		}
		u.uEdge!.value = 1.4 * dpr;
		this.#ways.visible = ways.some(shown);

		const v = this.#licensed.material.uniforms;
		const shell = strength * smoothstep(0, 0.35, state.route) * ink;
		this.#licensed.visible = shell > 0.002;
		if (this.#licensed.visible) {
			setPattern(LICENSED, PAIRS[pairAt(state.pair)]!.moment, v.uWalk!.value, v.uTilt!.value);
			v.uSize!.value = (small ? 1.4 : 1.8) * dpr;
			v.uTones!.value.set(0.42, 0.42);
			v.uLimb!.value = 1;
			v.uOpacity!.value = shell;
		}
		if (strength > 0.002) this.#drawRace(state, small, ink);
	}

	/** Cities, the satellites on the way, and both signals. */
	#drawRace(state: LinkScene, small: boolean, ink: number): void {
		const { space, glass } = waysOf(state.pair);
		const { strength } = state;
		const first = space.segments[0]!.from;
		const last = space.segments.at(-1)!.to;
		const ring = small ? 8 : 10;
		const cable = smoothstep(0, 0.02, state.cable);
		this.#mark(first, ring, RING, INK, strength * ink * cable);
		this.#mark(last, ring, RING, INK, strength * ink * smoothstep(0.9, 1, state.cable));
		const reached = state.route * space.delay;
		const node = small ? 2.2 : 4.6;
		for (let i = 1; i < space.segments.length; i++) {
			const { from, start } = space.segments[i]!;
			const there = saturate((reached - start) * 400);
			// A satellite is lit as the signal passes it.
			const lit = state.space * saturate(1 - Math.abs(state.elapsed / 1000 - start) / 0.0012);
			this.#mark(from, node * (1 + 0.35 * lit), DISC, INK, strength * there * ink);
		}
		const end = Math.max(space.delay, glass.delay);
		this.#head(glass, state, state.glass * strength, BLUE, end, small);
		this.#head(space, state, state.space * strength, WARM, end, small);
	}

	/** A signal. On arrival it stays at the city: the first one fills the ring, the second goes round it. */
	#head(path: Path, state: LinkScene, alpha: number, tone: number, end: number, small: boolean): void {
		const seconds = state.elapsed / 1000;
		const ring = small ? 8 : 10;
		const at = placeOn(path, seconds, this.#p);
		if (seconds < path.delay) this.#mark(at, small ? 7.5 : 9, DISC, tone, alpha);
		else if (path.delay < end) this.#mark(at, ring * 0.62, DISC, tone, alpha);
		else this.#mark(at, ring + 5, RING, tone, alpha);
	}

	#drawCrowd(view: View, state: LinkScene, small: boolean): void {
		this.#crowd.visible = state.crowd > 0.002;
		if (!this.#crowd.visible) return;
		const u = this.#crowd.material.uniforms;
		u.uRun!.value = state.run;
		u.uDown!.value = state.down;
		u.uSize!.value.set(small ? 1.5 : 2.5, small ? 5 : 7).multiplyScalar(view.dpr);
		u.uOpacity!.value = state.crowd;
		// The satellites from which the five came stay where they are.
		const left = state.crowd * (1 - smoothstep(0.1, 0.5, state.run));
		for (const { sky } of requests()) if (sky) this.#mark(sky, small ? 11 : 15, RING, WARM, left);
		// Every city has a mark whose area grows with the requests that have arrived.
		for (const { at, arrivals } of cities()) {
			let n = 0;
			while (n < arrivals.length && arrivals[n]! <= state.run) n++;
			if (n === 0) continue;
			const size = (small ? 1.05 : 1.7) * Math.sqrt(n) + (small ? 2 : 3);
			this.#mark(this.#p.copy(at).multiplyScalar(EARTH_RADIUS), size, DISC, GREY, state.crowd);
		}
	}

	#drawMessage(view: View, state: LinkScene, small: boolean): void {
		const m = state.message;
		if (m <= 0.002) return;
		const { stops, legs } = course();
		const size = small ? 7 : 9;
		const craft = small ? 22 : 30;
		this.#mark(stops.ship, size, RING, INK, m);
		this.#mark(stops.first, craft, CRAFT, INK, m, this.#heading(view, stops.first, stops.second));
		this.#mark(stops.second, craft, CRAFT, INK, m, this.#heading(view, stops.second, stops.station));
		this.#mark(stops.station, size, RING, INK, m);
		// The place where the cable comes ashore appears with the message.
		this.#mark(stops.shore, size * 0.6, DISC, INK, m * saturate((state.sent - legs[4]!.from) / 0.01));
		this.#mark(stops.server, size, RING, INK, m);
		const tone = legAt(state.sent).through === 'space' ? WARM : BLUE;
		this.#mark(onCourse(state.sent, this.#p), small ? 8 : 10, DISC, tone, m);
	}

	// ── Two lanes ────────────────────────────────────────────────────────────

	#shape = { width: 0, height: 0, bars: lanesIn(makeFrame(1440, 900)) };
	#bars(view: View) {
		const shape = this.#shape;
		if (shape.width !== view.width || shape.height !== view.height)
			this.#shape = {
				width: view.width,
				height: view.height,
				bars: lanesIn(makeFrame(view.width, view.height))
			};
		return this.#shape.bars;
	}

	/** A lane grows out of a piece of the way that it stands for, and goes back into it. Returns its direction. */
	#layLane(view: View, to: Bar, path: Path, share: number, open: number, out: Vector4): number {
		const a = view.project(placeOn(path, path.delay * share, this.#p), _a);
		const [x, y] = [a.x, a.y];
		const b = view.project(placeOn(path, path.delay * share * 1.04, this.#p), _a);
		out
			.set(
				lerp(x, to.x, open),
				view.height - lerp(y, to.y, open),
				10 * (to.half / 10) ** open,
				1.2 * (to.high / 1.2) ** open
			)
			.multiplyScalar(view.dpr);
		return lerp(Math.atan2(y - b.y, b.x - x), to.turn, open);
	}

	#drawLanes(view: View, state: LinkScene, night: number): void {
		const open = state.lanes;
		this.#lanes.visible = open > 0.002;
		if (!this.#lanes.visible) return;
		const u = this.#lanes.material.uniforms;
		const bars = this.#bars(view);
		const { space, glass } = waysOf(state.pair);
		const turn = u.uTurns!.value as Vector2;
		turn.x = this.#layLane(view, bars.space, space, 0.4, open, u.uSpaceBar!.value);
		turn.y = this.#layLane(view, bars.glass, glass, 0.5, open, u.uGlassBar!.value);
		u.uHeads!.value.set(lightIn('space', state.beat, GROUP_INDEX), lightIn('glass', state.beat, GROUP_INDEX));
		// About 26 crests in empty space, fewer where they could not be told apart.
		u.uWave!.value = Math.max(0.038, 15 / (2 * bars.space.half));
		u.uOpen!.value = open;
		u.uShine!.value = night;
	}

	// ── Names ────────────────────────────────────────────────────────────────

	/** Where a part is that moves or that has no place on the Earth. False while it is not there. */
	anchor(part: LinksAnchor, out: Vector3): boolean {
		const [view, state] = [this.#view, this.#state];
		if (!view || !state) return false;
		if (part === 'first') {
			onChain(0.5, this.#clock, out);
			return state.net * state.first > 0.5;
		}
		if (part === 'message') {
			onCourse(state.sent, out);
			return state.message > 0.5;
		}
		if (part === 'five') {
			out.copy(requests().at(-1)!.sky!);
			return state.crowd > 0.5;
		}
		if (part === 'lane-space' || part === 'lane-glass') {
			const bar = this.#bars(view)[part === 'lane-space' ? 'space' : 'glass'];
			// The upper left corner of the lane, as a point in front of the camera.
			// Well before the ground: behind it the name would count as hidden by the Earth.
			const depth = 0.5 * view.altitude;
			const size = view.metresPerPixel(depth);
			out
				.copy(view.position)
				.addScaledVector(view.back, -depth)
				.addScaledVector(view.right, (bar.x - bar.half - view.width * (0.5 + view.shiftX)) * size)
				.addScaledVector(view.up, (view.height * (0.5 - view.shiftY) - (bar.y - bar.high)) * size);
			return state.lanes > 0.5;
		}
		const { space, glass } = waysOf(state.pair);
		placeOn(part === 'space' ? space : glass, state.elapsed / 1000, out);
		return state[part] * state.strength > 0.5;
	}

	dispose(): void {
		for (const geometry of this.#lines.values()) geometry.dispose();
		for (const mesh of this.#meshes) {
			mesh.removeFromParent();
			mesh.geometry.dispose();
			mesh.material.dispose();
		}
	}
}

const _a = new Vector3();
const shown = (way: Vector4) => way.x > 0.002;

// ── Geometry ────────────────────────────────────────────────────────────────

/** One point for every satellite of a pattern: orbit, place in it, and the level at which it is reached. */
function seats({ planes, perPlane }: Pattern, levels: readonly number[] | null): BufferGeometry {
	const count = planes * perPlane;
	const data = new Float32Array(count * 3);
	for (let i = 0; i < count; i++)
		data.set([Math.floor(i / perPlane), i % perPlane, levels ? levels[i]! : 0], i * 3);
	const geometry = new BufferGeometry();
	geometry.setAttribute('aSeat', new BufferAttribute(data, 3));
	geometry.setDrawRange(0, count);
	return geometry;
}

/** Every line that keeps its place: both ways, what stands below them, and the course of the message. */
function wayGeometry({ space, glass }: Paths): InstancedBufferGeometry {
	const a: number[] = [];
	const b: number[] = [];
	const run: number[] = [];
	const lay = (p: Vector3, q: Vector3, from: number, to: number, way: number) => {
		a.push(p.x / EARTH_RADIUS, p.y / EARTH_RADIUS, p.z / EARTH_RADIUS);
		b.push(q.x / EARTH_RADIUS, q.y / EARTH_RADIUS, q.z / EARTH_RADIUS);
		run.push(from, to, way);
	};
	/** A line over the ground in short pieces; it may begin new pieces at the corners of the cable. */
	const along = (
		point: (share: number, out: Vector3) => Vector3,
		from: number,
		to: number,
		way: number,
		shares: readonly number[]
	) => {
		for (let i = 1; i < shares.length; i++)
			lay(
				point(shares[i - 1]!, new Vector3()),
				point(shares[i]!, new Vector3()),
				lerp(from, to, shares[i - 1]!),
				lerp(from, to, shares[i]!),
				way
			);
	};
	const fine = Array.from({ length: 121 }, (_, i) => i / 120);
	const bends = PACIFIC_LINE.at.map((x) => x / PACIFIC_LINE.length);
	const corners = [...new Set([...fine, ...bends])].sort((x, y) => x - y);
	const few = Array.from({ length: 9 }, (_, i) => i / 8);

	for (const s of space.segments) lay(s.from, s.to, s.start * 1000, (s.start + s.delay) * 1000, WAYS.space);
	for (const s of space.segments.slice(1)) {
		const foot = s.from.clone().setLength(EARTH_RADIUS);
		lay(foot, s.from, s.start * 1000, s.start * 1000, WAYS.stem);
	}
	const top = space.segments[summitOf(space)]!.from;
	lay(top.clone().setLength(EARTH_RADIUS), top, 0, 1, WAYS.height);
	for (const s of glass.segments)
		along(
			(k, out) => s.point(k, out),
			s.start * 1000,
			(s.start + s.delay) * 1000,
			WAYS.glass,
			s.kind === 'land' ? few : s.kind === 'sea' ? corners : fine
		);
	for (const leg of course().legs) {
		const shares = leg.id === 'sea' ? corners.map((k) => 1 - k).reverse() : leg.id === 'land' ? few : [0, 1];
		along(
			(k, out) => leg.point(k, out),
			leg.from,
			leg.to,
			leg.through === 'space' ? WAYS.aloft : WAYS.ground,
			shares
		);
	}
	for (const { sky, from } of requests())
		if (sky) lay(sky, from.clone().multiplyScalar(EARTH_RADIUS), 0, 1, WAYS.fall);

	const geometry = instanced(QUAD, run.length / 3);
	geometry.setAttribute('aA', new InstancedBufferAttribute(new Float32Array(a), 3));
	geometry.setAttribute('aB', new InstancedBufferAttribute(new Float32Array(b), 3));
	geometry.setAttribute('aRun', new InstancedBufferAttribute(new Float32Array(run), 3));
	return geometry;
}

// ── Shaders ─────────────────────────────────────────────────────────────────

/**
 * A satellite of an evenly spread pattern by the number of its orbit and its place in it: the same as
 * `build` and `positionAt` in src/lib/space, worked out for one moment.
 */
const SATELLITE = /* glsl */ `
uniform vec4 uWalk;                     // node and phase of the first orbit, and their steps, as node, step, phase, step
uniform vec4 uTilt;                     // cosine and sine of the inclination, radius, angle between neighbours
vec3 satellite(float plane, float slot) {
	float node = uWalk.x + plane * uWalk.y, at = uWalk.z + plane * uWalk.w - slot * uTilt.w;
	vec2 n = vec2(cos(node), sin(node)), o = vec2(cos(at), sin(at));
	return vec3(n.x * o.x - n.y * uTilt.x * o.y, uTilt.y * o.y, -n.y * o.x - n.x * uTilt.x * o.y) * uTilt.z;
}
`;
/** The far half of the shell, seen past the edge of the Earth, steps back. */
const FAR = /* glsl */ `
float farSide(vec3 p, vec3 cam) {
	return smoothstep(0.1, -0.25, dot(normalize(p), normalize(cam - p)));
}
`;

const NET_VERTEX = /* glsl */ `
attribute vec4 aEnds;                   // orbit and place of both satellites
attribute vec2 aGrow;                   // level, and place in the chain of the first signal
uniform float uFirst, uFront, uWidth, uDpr;
varying vec3 vP;
varying float vEdge, vAlong;
flat varying float vChain, vFresh, vFull;
${SATELLITE}
${RIBBON}
void main() {
	vec3 a = satellite(aEnds.x, aEnds.y), b = satellite(aEnds.z, aEnds.w);
	float since = uFront - aGrow.x + 1.0;
	float grown = aGrow.x < 0.5 ? uFirst : clamp(since, 0.0, 1.0);
	b = mix(a, b, grown);
	vP = mix(a, b, position.x);
	vAlong = position.x * grown;
	vChain = aGrow.y;
	vFresh = aGrow.x < 0.5 ? 0.0 : 1.0 - smoothstep(1.0, 3.0, since);
	vFull = aGrow.y < -0.5 ? uWidth : max(uWidth, 5.0 * uDpr);
	gl_Position = ribbon(
		projectionMatrix * modelViewMatrix * vec4(a, 1.0),
		projectionMatrix * modelViewMatrix * vec4(b, 1.0), position.x, position.y, vFull, vEdge);
	if (grown <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;
const NET_FRAGMENT = /* glsl */ `
uniform vec3 uCam, uWarm;
uniform float uHop, uGlow, uWidth, uOpacity, uDpr;
varying vec3 vP;
varying float vEdge, vAlong;
flat varying float vChain, vFresh, vFull;
${BEHIND_GLOBE}
${FAR}
${COVERAGE}
void main() {
	if (behindGlobe(vP, uCam) > 0.5) discard;
	float tone = uOpacity * mix(1.0, 1.3, vFresh) * (1.0 - 0.72 * farSide(vP, uCam));
	float a = coverage(vEdge, uWidth) * min(tone, 1.0);
	if (vChain > -0.5 && uGlow > 0.0) {
		// The signal leaves a short streak that grows thin.
		float behind = uHop - vChain - vAlong;
		float fade = clamp(1.0 - behind / 0.34, 0.0, 1.0) * step(0.0, behind);
		a = max(a, coverage(vEdge, mix(uWidth, 4.4 * uDpr, fade * fade)) * smoothstep(0.0, 0.5, fade) * uGlow);
	}
	if (a < 0.004) discard;
	gl_FragColor = vec4(uWarm, a);
	#include <colorspace_fragment>
}`;

const SHELL_VERTEX = /* glsl */ `
attribute vec3 aSeat;
uniform vec3 uCam;
uniform vec2 uTones;                    // before and after the net has reached it
uniform float uFront, uSize, uOpacity, uLimb; // uLimb: only those beside the edge of the Earth
varying float vAlpha, vSize;
${SATELLITE}
${BEHIND_GLOBE}
${FAR}
void main() {
	vec3 p = satellite(aSeat.x, aSeat.y);
	float tone = mix(uTones.x, uTones.y, clamp(uFront - aSeat.z + 1.0, 0.0, 1.0));
	vAlpha = uOpacity * tone * (1.0 - behindGlobe(p, uCam)) * (1.0 - 0.6 * farSide(p, uCam));
	vAlpha *= smoothstep(0.03, 0.12, distance(p, uCam));
	vAlpha *= mix(1.0, 1.0 - smoothstep(0.12, 0.42, dot(normalize(p), normalize(uCam - p))), uLimb);
	vSize = uSize;
	gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
	gl_PointSize = uSize + 2.0;
	if (vAlpha < 0.004) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;
const SHELL_FRAGMENT = /* glsl */ `
uniform vec3 uInk;
varying float vAlpha, vSize;
void main() {
	float d = length(gl_PointCoord - 0.5) * (vSize + 2.0);
	float a = clamp(vSize * 0.5 + 0.5 - d, 0.0, 1.0) * vAlpha;
	if (a < 0.004) discard;
	gl_FragColor = vec4(uInk, a);
	#include <colorspace_fragment>
}`;

const WAY_VERTEX = /* glsl */ `
attribute vec3 aA, aB, aRun;            // both ends; run at both ends, and which way it is
uniform vec4 uWay[${WAY_COUNT}];        // opacity, width, how far it is drawn
uniform vec3 uPaint[${WAY_COUNT}];
uniform vec4 uPulse[${WAY_COUNT}];      // where the signal is, length of its tail, strength, tone of what lies ahead
uniform float uEdge, uDpr;
varying vec3 vP;
varying float vEdge, vRun;
flat varying vec4 vWay, vPulse;
flat varying vec3 vPaint;
${RIBBON}
void main() {
	int i = int(aRun.z + 0.5);
	vWay = uWay[i];
	vPulse = uPulse[i];
	vPaint = uPaint[i];
	vP = mix(aA, aB, position.x);
	vRun = mix(aRun.x, aRun.y, position.x);
	float full = max(vWay.y + 2.0 * uEdge, step(0.001, vPulse.z) * 5.4 * uDpr);
	gl_Position = ribbon(
		projectionMatrix * modelViewMatrix * vec4(aA, 1.0),
		projectionMatrix * modelViewMatrix * vec4(aB, 1.0), position.x, position.y, full, vEdge);
	if (vWay.x < 0.002 || aRun.x > vWay.z) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;
const WAY_FRAGMENT = /* glsl */ `
uniform vec3 uCam, uCasing;
uniform float uEdge, uDpr;
varying vec3 vP;
varying float vEdge, vRun;
flat varying vec4 vWay, vPulse;
flat varying vec3 vPaint;
${BEHIND_GLOBE}
${COVERAGE}
void main() {
	float height = length(vP);
	if (behindGlobe(vP * max(1.0, 1.0004 / height), uCam) > 0.5) discard;
	float pixel = max(length(vec2(dFdx(vRun), dFdy(vRun))), 1e-9);
	float drawn = clamp((vWay.z - vRun) / pixel + 0.5, 0.0, 1.0);
	float line = coverage(vEdge, vWay.y);
	float tone = 1.0;
	if (vPulse.z > 0.0) {
		float behind = vPulse.x - vRun;
		float passed = clamp(behind / pixel + 0.5, 0.0, 1.0);
		tone = mix(1.0, mix(vPulse.w, 1.0, passed), vPulse.z);
		// Behind the head the line is broader and grows thin again.
		float fade = clamp(1.0 - behind / vPulse.y, 0.0, 1.0) * passed;
		line = max(line, coverage(vEdge, mix(vWay.y, 4.8 * uDpr, fade * fade)) * step(0.02, fade) * vPulse.z);
	}
	float a = line * tone;
	// A fine edge in the colour of the paper keeps the line apart from coasts and from other lines.
	float edge = coverage(vEdge, vWay.y + 2.0 * uEdge) * 0.5 * step(1.5 * uDpr, vWay.y + 0.6 * uDpr);
	float all = max(a, edge);
	gl_FragColor = vec4(mix(uCasing, vPaint, a / max(all, 1e-4)), all * drawn * vWay.x);
	if (gl_FragColor.a < 0.004) discard;
	#include <colorspace_fragment>
}`;

const CROWD_VERTEX = /* glsl */ `
attribute vec3 aFrom, aTo, aSky;        // directions on the ground; where one of the five begins
attribute float aDelay;
uniform vec3 uCam;
uniform vec2 uViewport, uSize;          // diameter of a point, and of one of the five
uniform float uRun, uDown, uOpacity;
varying vec2 vAt;
varying float vLong, vRadius, vAlpha, vWarm;
${BEHIND_GLOBE}
/** The same as \`progressOf\`. */
float progress(float run) {
	float x = clamp((run - aDelay * ${(1 - JOURNEY).toFixed(3)}) / ${JOURNEY.toFixed(3)}, 0.0, 1.0);
	return x * x * x * (x * (x * 6.0 - 15.0) + 10.0);
}
vec3 over(float k) {
	float w = acos(clamp(dot(aFrom, aTo), -0.99999, 0.99999));
	return (aFrom * sin((1.0 - k) * w) + aTo * sin(k * w)) / sin(w) * 1.0006;
}
void main() {
	vWarm = step(0.5, dot(aSky, aSky));
	float now = progress(uRun);
	vec3 p = over(now), q = over(progress(uRun - 0.012));
	if (vWarm > 0.5 && uDown < 1.0) {
		p = mix(aSky, aFrom, uDown);
		q = mix(aSky, aFrom, max(uDown - 0.1, 0.0));
	}
	vec4 a = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
	vec4 b = projectionMatrix * modelViewMatrix * vec4(q, 1.0);
	vec2 tail = (b.xy / b.w - a.xy / a.w) * uViewport * 0.5;
	vLong = length(tail);
	vec2 dir = vLong > 1e-3 ? tail / vLong : vec2(1.0, 0.0);
	vRadius = 0.5 * mix(uSize.x, uSize.y, vWarm);
	float reach = vRadius + mix(1.0, 3.0, vWarm);
	vAt = vec2(position.x > 0.0 ? vLong + reach : -reach, position.y * reach);
	gl_Position = a;
	gl_Position.xy += (dir * vAt.x + vec2(-dir.y, dir.x) * vAt.y) * 2.0 / uViewport * a.w;
	float facing = dot(normalize(p), normalize(uCam - p));
	vAlpha = uOpacity * (1.0 - behindGlobe(p, uCam)) * mix(smoothstep(0.0, 0.16, facing) * (1.0 - smoothstep(${ARRIVED.toFixed(3)}, 0.995, now)), 1.0, vWarm);
	if (vAlpha < 0.004) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;
const CROWD_FRAGMENT = /* glsl */ `
uniform vec3 uInk, uWarm, uCasing;
varying vec2 vAt;
varying float vLong, vRadius, vAlpha, vWarm;
void main() {
	float along = clamp(vAt.x, 0.0, vLong);
	float d = length(vAt - vec2(along, 0.0)) - vRadius * (1.0 - 0.75 * along / max(vLong, 1e-3) * step(1e-3, vLong));
	float a = clamp(0.5 - d, 0.0, 1.0) * (1.0 - 0.7 * along / max(vLong, 1.0));
	float edge = clamp(2.2 - d, 0.0, 1.0) * vWarm * 0.85;
	float all = max(a, edge);
	if (all < 0.01) discard;
	gl_FragColor = vec4(mix(uCasing, mix(uInk, uWarm, vWarm), a / all), all * vAlpha * mix(${CROWD.point.toFixed(2)}, 1.0, vWarm));
	#include <colorspace_fragment>
}`;

const MARK_VERTEX = /* glsl */ `
attribute vec4 aAt, aForm;              // place and direction; size, kind, colour, strength
uniform vec3 uCam;
uniform vec2 uViewport;
uniform float uDpr;
varying vec2 vAt;
varying float vAlpha;
flat varying float vSize, vKind, vTone;
${BEHIND_GLOBE}
void main() {
	vec3 p = aAt.xyz * max(1.0, 1.0006 / length(aAt.xyz));
	vSize = aForm.x * uDpr;
	vKind = aForm.y;
	vTone = aForm.z;
	vAlpha = aForm.w * (1.0 - behindGlobe(p, uCam));
	float reach = vSize * 0.5 + 2.5 * uDpr;
	vAt = position.xy * reach;
	float c = cos(aAt.w), s = sin(aAt.w);
	gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
	gl_Position.xy += vec2(vAt.x * c - vAt.y * s, vAt.x * s + vAt.y * c) * 2.0 / uViewport * gl_Position.w;
	if (vAlpha < 0.004) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;
const MARK_FRAGMENT = /* glsl */ `
uniform vec3 uInk, uBlue, uWarm, uCasing;
uniform float uDpr;
varying vec2 vAt;
varying float vAlpha;
flat varying float vSize, vKind, vTone;
float box(vec2 p, vec2 half_) {
	vec2 d = abs(p) - half_;
	return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}
void main() {
	float r = vSize * 0.5;
	float d = length(vAt) - r;
	float inside = -1e3;
	float pale = 0.0;
	if (vKind > 1.5) {
		// Seen from outside: a body, and an array to each side of the direction of flight, drawn as outlines.
		float array = box(vec2(vAt.x, abs(vAt.y) - 0.64 * r), vec2(0.2, 0.36) * r);
		float body = min(box(vAt, vec2(0.25, 0.14) * r), box(vAt, vec2(max(0.03 * r, 0.4), 0.64 * r)));
		d = min(array, body);
		pale = clamp(0.5 - max(array + 1.1 * uDpr, -body), 0.0, 1.0);
	} else if (vKind > 0.5) inside = r - 1.5 * uDpr - length(vAt);
	float fill = clamp(0.5 - max(d, inside), 0.0, 1.0);
	float edge = clamp(0.5 - d + 1.3 * uDpr, 0.0, 1.0) * 0.85;
	float all = max(fill, edge);
	if (all < 0.01) discard;
	fill *= 1.0 - 0.68 * pale;
	vec3 grey = mix(uCasing, uInk, ${CROWD.disc.toFixed(2)});
	vec3 ink = vTone < 0.5 ? uInk : vTone < 1.5 ? uBlue : vTone < 2.5 ? uWarm : grey;
	gl_FragColor = vec4(mix(uCasing, ink, fill / all), all * vAlpha);
	#include <colorspace_fragment>
}`;

/**
 * Light of one colour in a rod of glass and beside it. Both pulses enter at the same moment and have the
 * same number of crests; in glass the crests stand closer together and the whole pulse is slower, both
 * by the group index. (The crests themselves would be 1.5 percent closer to those in empty space: the
 * phase index is 1.444. That cannot be seen here.)
 */
const LANE_VERTEX = /* glsl */ `
void main() {
	gl_Position = vec4(position.xy, 0.0, 1.0);
}`;
const LANE_FRAGMENT = /* glsl */ `
uniform vec4 uSpaceBar, uGlassBar;      // middle, half the length, half the height, in pixels
uniform vec2 uTurns, uHeads;
uniform vec3 uInk, uBlue, uWarm, uCasing, uGlassTone;
uniform float uDpr, uSlow, uWave, uOpen, uShine;
vec2 within(vec4 bar, float turn) {
	vec2 d = gl_FragCoord.xy - bar.xy;
	float c = cos(turn), s = sin(turn);
	return vec2(d.x * c + d.y * s, d.y * c - d.x * s);
}
/** Puts ink over what is there already. */
void lay(inout vec4 under, vec3 ink, float a) {
	float rest = under.a * (1.0 - a);
	under = vec4((ink * a + under.rgb * rest) / max(a + rest, 1e-4), a + rest);
}
float stroke(float d, float width) {
	return clamp(width * 0.5 + 0.5 - abs(d), 0.0, 1.0);
}
float light(vec2 q, vec4 bar, float head, float slow) {
	float x = (q.x + bar.z) / (2.0 * bar.z);
	if (head < 0.0 || x < 0.0 || x > 1.0) return 0.0;
	float u = (x - head) * slow;
	float wide = uWave * 1.25;
	float shape = exp(-u * u / (2.0 * wide * wide));
	float k = 6.283185307 / uWave;
	float y = bar.w * 0.66 * shape * cos(k * u);
	float slope = bar.w * 0.66 * shape * (-k * sin(k * u) - cos(k * u) * u / (wide * wide)) * slow / (2.0 * bar.z);
	float d = (q.y - y) / sqrt(1.0 + slope * slope);
	return stroke(d, 2.0 * uDpr) * smoothstep(0.04, 0.3, shape);
}
void main() {
	float open = smoothstep(0.55, 1.0, uOpen);
	// What lies behind steps back, as if thin paper were laid over it.
	vec4 c = vec4(uCasing, 0.965 * smoothstep(0.05, 0.8, uOpen));
	vec2 s = within(uSpaceBar, uTurns.x), g = within(uGlassBar, uTurns.y);

	// The rod: matte glass with a soft light along its upper side, and a cut face at the left end.
	float e = uGlassBar.w * 0.34;
	float v = g.y / uGlassBar.w;
	float bulge = e * sqrt(max(0.0, 1.0 - v * v));
	float body = min(min(g.x + uGlassBar.z + bulge, uGlassBar.z + bulge - g.x), uGlassBar.w - abs(g.y));
	float rod = clamp(body + 0.5, 0.0, 1.0);
	float face = (length(vec2((g.x + uGlassBar.z) / e, v)) - 1.0) * e;
	float shade = 0.30 + 0.34 * v * v * v * v - 0.16 * exp(-pow((v - 0.45) / 0.2, 2.0));
	lay(c, uGlassTone, rod * mix(shade, shade * 0.8, uShine));
	lay(c, mix(uCasing, uGlassTone, 0.25 + 0.3 * uShine), clamp(0.5 - face, 0.0, 1.0) * 0.75 * open);
	lay(c, uInk, max(stroke(body, 1.1 * uDpr) * step(-2.0, body), stroke(face, 1.1 * uDpr)) * 0.5);

	// Empty space has no body: only where it begins and ends is marked.
	float ends = stroke(abs(s.x) - uSpaceBar.z, uDpr) * step(abs(s.y), uSpaceBar.w);
	float axis = stroke(s.y, uDpr) * step(abs(s.x), uSpaceBar.z) * step(0.5, fract(s.x / (9.0 * uDpr)));
	lay(c, uInk, max(ends * 0.55, axis * 0.2) * open);
	if (uOpen < 0.98) {
		// On the way from and to the globe the lanes are the two lines themselves.
		lay(c, uWarm, stroke(s.y, 2.0 * uDpr) * step(abs(s.x), uSpaceBar.z) * (1.0 - open) * smoothstep(0.0, 0.06, uOpen));
		lay(c, uBlue, stroke(g.y, 2.0 * uDpr) * step(abs(g.x), uGlassBar.z) * (1.0 - open) * smoothstep(0.0, 0.06, uOpen));
	}

	// Where light has arrived, the end of its lane keeps its colour until the next two set out.
	float there = smoothstep(1.0, 1.05, uHeads.x) * open, also = smoothstep(1.0, 1.05, uHeads.y) * open;
	lay(c, uWarm, stroke(s.x - uSpaceBar.z, 2.6 * uDpr) * step(abs(s.y), uSpaceBar.w) * there);
	lay(c, uBlue, stroke(body, 2.6 * uDpr) * step(uGlassBar.z - 0.5 * uDpr, g.x) * also);
	lay(c, uWarm, light(s, uSpaceBar, uHeads.x, 1.0) * open);
	lay(c, uBlue, light(g, uGlassBar, uHeads.y, uSlow) * open);
	if (c.a < 0.004) discard;
	gl_FragColor = c;
	#include <colorspace_fragment>
}`;
