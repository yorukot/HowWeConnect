import {
	BufferAttribute,
	type BufferGeometry,
	Color,
	DataTexture,
	DoubleSide,
	DynamicDrawUsage,
	FloatType,
	FrontSide,
	InstancedBufferAttribute,
	InstancedBufferGeometry,
	InstancedInterleavedBuffer,
	InterleavedBufferAttribute,
	Mesh,
	NearestFilter,
	RedIntegerFormat,
	RGBAFormat,
	type Scene,
	ShaderMaterial,
	SphereGeometry,
	UnsignedShortType,
	Vector2,
	Vector3,
	Vector4
} from 'three';
import { EARTH_RADIUS } from '../../physics/facts';
import { FOOTPRINT, PLACE_AT, SATELLITES, TEACHING } from '../../space/constellation';
import {
	CREW,
	finished,
	front,
	joined,
	type Link,
	linksTo,
	PEOPLE,
	deal,
	usersAt,
	widthOf
} from '../../space/cover-views';
import { EARTH_SPIN, positionsAt } from '../../space/orbit';
import { builtUp, CELL, EAST, NORTH } from '../../space/delhi';
import type { Coverage as State } from '../../space/state';
import { ORIGIN } from '../../world/layout';
import { clamp, DEG, lerp, saturate, smoothstep } from '../../world/math';
import { FOV_DEG } from '../../world/pose';
import { color } from '../palette';
import type { TierSpec } from '../quality';
import {
	CHOSEN,
	COLUMNS,
	CRAFT_FRAGMENT,
	CRAFT_VERTEX,
	GROUND_FRAGMENT,
	GROUND_VERTEX,
	ORBIT_FRAGMENT,
	ORBIT_VERTEX,
	ORBITS,
	PER_ROW,
	PERSON_FRAGMENT,
	PERSON_VERTEX,
	ROWS,
	SHARE_FRAGMENT,
	SHARE_VERTEX,
	SIGHT_FRAGMENT,
	SIGHT_VERTEX,
	SLOTS,
	TOWN_FRAGMENT,
	TOWN_VERTEX
} from '../shaders/coverage';
import { type Daylight, dusk, inkAt, NIGHT } from '../shaders/space';
import type { View } from '../view';

const ALL = SATELLITES.length;
const { perPlane } = TEACHING;
const PLACE = PLACE_AT.clone().normalize();
/** How dark built-up land is. */
const TOWN = 0.42;
/** Two lines to the place, one for each mark, and one more for each mark that two satellites share. */
const LINES = 2 + PEOPLE.length + CREW.length;

// ── Which satellites a piece of ground has to ask ───────────────────────────

/** Radians that satellites may move before the table is made again: a few times a second at most. */
const SLACK = 0.9 * DEG;

/**
 * For every cell of five degrees: how many satellites are in view from all of it, and which are in
 * view from a part. The shader compares only with the latter, and only where there are not two or
 * more of the former. The table holds for a while, as `SLACK` is taken into account.
 */
export class Table {
	readonly data = new Uint16Array(COLUMNS * (SLOTS + 1) * ROWS);
	/** Satellites that did not fit into a cell. Zero for the constellations of this part. */
	dropped = 0;
	/** Cosine and sine of the middle of each row and column. */
	readonly #rows = new Float64Array(ROWS * 2);
	readonly #columns = new Float64Array(COLUMNS * 2);
	/** Cosines of the angles within which a satellite matters to a cell, and is in view from all of it. */
	readonly #near = new Float64Array(ROWS);
	readonly #whole = new Float64Array(ROWS);
	readonly #reach: number;
	readonly #sure = new Uint8Array(COLUMNS * ROWS);
	readonly #open = new Uint8Array(COLUMNS * ROWS);

	constructor(foot: number, slack = SLACK) {
		const [dLat, dLon] = [Math.PI / ROWS, (2 * Math.PI) / COLUMNS];
		this.#reach = foot + slack + dLat;
		for (let j = 0; j < ROWS; j++) {
			const lat = (j + 0.5) * dLat - Math.PI / 2;
			this.#rows.set([Math.cos(lat), Math.sin(lat)], j * 2);
			// Half the diagonal of a cell, measured on the side nearer to the equator.
			const wide = Math.cos(Math.max(0, Math.abs(lat) - dLat / 2)) * dLon;
			const half = Math.hypot(dLat, wide) / 2;
			this.#near[j] = Math.cos(Math.min(Math.PI, foot + half + slack));
			this.#whole[j] = half + slack < foot ? Math.cos(foot - half - slack) : 2;
		}
		for (let i = 0; i < COLUMNS; i++) {
			const lon = (i + 0.5) * dLon - Math.PI;
			this.#columns.set([Math.cos(lon), Math.sin(lon)], i * 2);
		}
	}

	/**
	 * @param satellites unit vector and weight of each; only a weight of 1 can be in view from all of a cell
	 * @param first entries below this one are complete
	 */
	fill(satellites: Float32Array, count: number, first = count): void {
		const { data } = this;
		const [sure, open, rows, columns] = [this.#sure, this.#open, this.#rows, this.#columns];
		const reach = this.#reach;
		const width = COLUMNS * (SLOTS + 1);
		sure.fill(0);
		open.fill(0);
		for (let s = 0; s < count; s++) {
			const x = satellites[4 * s]!;
			const y = satellites[4 * s + 1]!;
			const z = satellites[4 * s + 2]!;
			const lat = Math.asin(clamp(y, -1, 1));
			const low = Math.max(0, Math.floor(((lat - reach) / Math.PI + 0.5) * ROWS));
			const high = Math.min(ROWS - 1, Math.floor(((lat + reach) / Math.PI + 0.5) * ROWS));
			const middle = Math.round((Math.atan2(-z, x) / (2 * Math.PI) + 0.5) * COLUMNS - 0.5);
			const weighty = s < first;
			for (let j = low; j <= high; j++) {
				const near = this.#near[j]!;
				const whole = this.#whole[j]!;
				const up = y * rows[2 * j + 1]!;
				const flat = rows[2 * j]!;
				// From the column below the satellite to both sides, until it is too far away.
				for (let side = 1; side >= -1; side -= 2)
					for (let k = side > 0 ? 0 : 1; k <= COLUMNS / 2 - (side > 0 ? 0 : 1); k++) {
						const i = (middle + side * k + 2 * COLUMNS) % COLUMNS;
						const close = up + flat * (x * columns[2 * i]! - z * columns[2 * i + 1]!);
						if (close < near) break;
						const cell = j * COLUMNS + i;
						if (weighty && close > whole) sure[cell]!++;
						else if (++open[cell]! <= SLOTS) data[j * width + i * (SLOTS + 1) + open[cell]!] = s;
					}
			}
		}
		this.dropped = 0;
		for (let j = 0; j < ROWS; j++)
			for (let i = 0; i < COLUMNS; i++) {
				const cell = j * COLUMNS + i;
				const enough = sure[cell]! >= 2;
				const many = enough ? 0 : open[cell]!;
				if (many > SLOTS) this.dropped += many - SLOTS;
				data[j * width + i * (SLOTS + 1)] = Math.min(3, sure[cell]!) | (Math.min(SLOTS, many) << 2);
			}
	}
}

// ── Colours ─────────────────────────────────────────────────────────────────

/** Colours on the paper globe, and in dark space. */
const LOOK = {
	uBody: [color('ink'), new Color(NIGHT.ink)],
	uCasing: [color('paper'), new Color(NIGHT.space)],
	uSignal: [color('data'), new Color(NIGHT.data)],
	uOne: [color('data'), new Color(NIGHT.data)],
	uTwo: [color('data'), new Color(NIGHT.data)],
	uLine: [color('data'), new Color(NIGHT.data)],
	uColor: [color('ink').lerp(color('coast'), 0.4), new Color(NIGHT.ink)]
} as const;
type Look = keyof typeof LOOK;
const LOOKS = Object.keys(LOOK) as Look[];
/** One in view, two or more, the outer edge, the outline of a chosen one. */
const TONES = [new Vector4(0.15, 0.25, 0.55, 0.7), new Vector4(0.2, 0.31, 0.65, 0.75)] as const;

const QUAD = [0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0];
const SQUARE = [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0];
function instanced(corners: readonly number[], count: number): InstancedBufferGeometry {
	const geometry = new InstancedBufferGeometry();
	geometry.setAttribute('position', new BufferAttribute(new Float32Array(corners), 3));
	geometry.setIndex([0, 1, 2, 0, 2, 3]);
	geometry.instanceCount = count;
	return geometry;
}

/** The teaching constellation, the ground that sees it, and the people who share it. */
export class Coverage {
	readonly #xyz = new Float32Array(ALL * 3);
	readonly #rows = Math.ceil(ALL / PER_ROW);
	readonly #satellites = new DataTexture(
		new Float32Array(PER_ROW * this.#rows * 4),
		PER_ROW,
		this.#rows,
		RGBAFormat,
		FloatType
	);
	readonly #table = new Table(FOOTPRINT);
	readonly #cells = new DataTexture(
		this.#table.data,
		COLUMNS * (SLOTS + 1),
		ROWS,
		RedIntegerFormat,
		UnsignedShortType
	);
	/** Time and number of satellites for which the table was made. */
	readonly #made = { clock: NaN, whole: -1, count: -1 };
	readonly #meshes: Mesh[] = [];
	readonly #ground: Mesh;
	readonly #craft: Mesh;
	readonly #orbits: Mesh;
	readonly #shares: Mesh;
	readonly #people: Mesh;
	readonly #sight: Mesh;
	readonly #town: Mesh;
	/** Where each line ends, and from which satellite it comes, how wide and how strong. */
	readonly #home = new InstancedBufferAttribute(new Float32Array(LINES * 3), 3);
	readonly #share = new InstancedBufferAttribute(new Float32Array(LINES * 4), 4);
	readonly #person = new InstancedBufferAttribute(new Float32Array((PEOPLE.length + 1) * 2), 2);
	/** People from one side of a beam to the other, for each satellite of the crew. */
	readonly #orders = CREW.map(() => PEOPLE.map((_, i) => i));
	readonly #screen = new Float32Array(PEOPLE.length * 2);
	/** For each mark and each of the crew, how much of its line goes there. */
	readonly #dealt = new Float32Array(PEOPLE.length * CREW.length);
	#lines = 0;
	readonly #shared;

	constructor(scene: Scene, spec: TierSpec) {
		for (const t of [this.#satellites, this.#cells]) {
			t.minFilter = t.magFilter = NearestFilter;
			t.generateMipmaps = false;
		}
		this.#cells.internalFormat = 'R16UI';
		this.#cells.unpackAlignment = 2;
		const look = (key: Look) => ({ value: LOOK[key][0].clone() });
		this.#shared = {
			uSatellites: { value: this.#satellites },
			uChosen: { value: Array.from({ length: CHOSEN }, () => new Vector4(-1, 0, 0, 0)) },
			uViewport: { value: new Vector2(1, 1) },
			uCam: { value: new Vector3() },
			uRadius: { value: 1 + TEACHING.altitude / EARTH_RADIUS },
			uFoot: { value: FOOTPRINT },
			uBody: look('uBody'),
			uCasing: look('uCasing'),
			uSignal: look('uSignal'),
			uOne: look('uOne'),
			uTwo: look('uTwo'),
			uLine: look('uLine'),
			uColor: look('uColor')
		};
		const fine = spec.triangles > 200_000;
		const add = (
			geometry: BufferGeometry,
			order: number,
			vertexShader: string,
			fragmentShader: string,
			uniforms: Record<string, { value: unknown }>
		) => {
			const material = new ShaderMaterial({
				transparent: true,
				depthTest: false,
				depthWrite: false,
				uniforms: { ...this.#shared, ...uniforms },
				vertexShader,
				fragmentShader,
				side: geometry instanceof SphereGeometry ? FrontSide : DoubleSide
			});
			const mesh = new Mesh(geometry, material);
			mesh.frustumCulled = false;
			mesh.renderOrder = order;
			mesh.visible = false;
			scene.add(mesh);
			this.#meshes.push(mesh);
			return mesh;
		};

		// A little larger than the ground, so that its flat triangles never cut into it: the shader
		// finds the point of the sphere itself.
		this.#ground = add(
			new SphereGeometry(1.0004, fine ? 192 : 128, fine ? 128 : 80),
			0.5,
			GROUND_VERTEX,
			GROUND_FRAGMENT,
			{
				uTable: { value: this.#cells },
				uTones: { value: TONES[0].clone() },
				uOpacity: { value: 1 },
				uPixel: { value: 1 },
				uHeld: { value: 0 },
				uVeil: { value: 0 }
			}
		);

		const bits = fine ? 128 : 72;
		const orbits = instanced(QUAD, ORBITS * bits);
		const part = new Float32Array(ORBITS * bits * 3);
		for (let i = 0; i < ORBITS * bits; i++)
			part.set([Math.floor(i / bits), (i % bits) / bits, ((i % bits) + 1) / bits], i * 3);
		orbits.setAttribute('aPart', new InstancedBufferAttribute(part, 3));
		const vectors = () => ({ value: Array.from({ length: ORBITS }, () => new Vector3()) });
		this.#orbits = add(orbits, 2, ORBIT_VERTEX, ORBIT_FRAGMENT, {
			uP: vectors(),
			uQ: vectors(),
			uArc: { value: Array.from({ length: ORBITS }, () => new Vector4()) },
			uWidth: { value: 1 }
		});

		const rays = 28;
		const sight = instanced(QUAD, rays);
		const bearing = Float32Array.from({ length: rays }, (_, i) => (i / rays) * 2 * Math.PI);
		sight.setAttribute('aBearing', new InstancedBufferAttribute(bearing, 1));
		this.#sight = add(sight, 2, SIGHT_VERTEX, SIGHT_FRAGMENT, {
			uFirst: { value: new Vector3() },
			uWidth: { value: 1 },
			uStrength: { value: 0 },
			uColor: this.#shared.uLine
		});

		const land = new InstancedInterleavedBuffer(builtUp(), 5);
		const town = instanced(SQUARE, land.count);
		town.setAttribute('aMiddle', new InterleavedBufferAttribute(land, 3, 0));
		town.setAttribute('aTown', new InterleavedBufferAttribute(land, 2, 3));
		this.#town = add(town, 1, TOWN_VERTEX, TOWN_FRAGMENT, {
			uEast: { value: EAST },
			uNorth: { value: NORTH },
			uCell: { value: CELL },
			uPixel: { value: 1 },
			uStrength: { value: 0 },
			uColor: this.#shared.uBody
		});

		const shares = instanced(QUAD, LINES);
		this.#home.setUsage(DynamicDrawUsage);
		this.#share.setUsage(DynamicDrawUsage);
		shares.setAttribute('aHome', this.#home);
		shares.setAttribute('aShare', this.#share);
		this.#shares = add(shares, 3, SHARE_VERTEX, SHARE_FRAGMENT, {
			uCity: { value: PLACE },
			uStroke: { value: 1 }
		});

		const spots = new Float32Array(PEOPLE.length * 3);
		PEOPLE.forEach((p, i) => p.toArray(spots, i * 3));
		const people = instanced(SQUARE, PEOPLE.length);
		this.#person.setUsage(DynamicDrawUsage);
		people.setAttribute('aHome', new InstancedBufferAttribute(spots, 3));
		people.setAttribute('aPerson', this.#person);
		this.#people = add(people, 4, PERSON_VERTEX, PERSON_FRAGMENT, {
			uMark: { value: new Vector4() },
			uPlace: { value: 0 },
			uLinked: { value: 0 },
			uPerson: { value: 1 },
			uStroke: { value: 1 },
			uQuiet: { value: 0.4 }
		});

		const craft = instanced(SQUARE, ALL);
		const poles = new Float32Array(ALL * 3);
		const pole = new Vector3();
		SATELLITES.forEach((s, i) => pole.crossVectors(s.p, s.q).toArray(poles, i * 3));
		craft.setAttribute('aPole', new InstancedBufferAttribute(poles, 3));
		this.#craft = add(craft, 5, CRAFT_VERTEX, CRAFT_FRAGMENT, {
			uCity: { value: PLACE },
			uTurn: { value: new Vector2(1, 0) },
			uRight: { value: new Vector3() },
			uUp: { value: new Vector3() },
			uPoint: { value: 4 },
			uCraft: { value: 24 },
			uPerPixel: { value: 1 },
			uOpacity: { value: 1 }
		});
	}

	/** Satellites that fell out of a cell of the table; always zero, for tests. */
	get dropped(): number {
		return this.#table.dropped;
	}

	/**
	 * @param clock seconds of the teaching model: `Space.clock`
	 * @param light paper or dark space: `Heavens.light`
	 */
	update(view: View, state: State, clock: number, light: Daylight): void {
		const there = state.presence > 0.002 && state.count > 0.001;
		for (const mesh of this.#meshes) mesh.visible = there;
		if (!there) return;
		const { presence } = state;
		const count = Math.min(ALL, Math.ceil(state.count - 1e-6));
		this.#place(clock, state.count, count);

		const s = this.#shared;
		const { dpr, farUnit } = view;
		const small = Math.min(view.width, view.height) < 600;
		s.uCam.value.copy(view.position).divideScalar(EARTH_RADIUS);
		s.uViewport.value.set(view.width * dpr, view.height * dpr);
		const { night } = light;
		for (const key of LOOKS) dusk(LOOK[key][0], LOOK[key][1], night, s[key].value);
		// Dark and light ink have a tone between them that cannot be seen: they go out, and come back light.
		const ink = inkAt(night);
		if (night > 0 && night < 1) {
			s.uBody.value.copy(LOOK.uBody[ink.light ? 1 : 0]);
			s.uColor.value.copy(LOOK.uColor[ink.light ? 1 : 0]);
		}
		for (const mesh of this.#meshes) view.place(mesh, ORIGIN, null, farUnit, EARTH_RADIUS);

		this.#choose(state);

		const ground = (this.#ground.material as ShaderMaterial).uniforms;
		ground.uOpacity!.value = presence * state.area;
		ground.uTones!.value.copy(TONES[0]).lerp(TONES[1], night);
		// While the belt grows, its edge becomes finer: what counts is the area.
		const tones = ground.uTones!.value as Vector4;
		tones.z *= lerp(1, 0.6, smoothstep(1, 200, state.count));
		// Two in view is news while there are few. Where the belt is closed, everything has the same tone.
		const even = smoothstep(90, 420, state.count);
		const mean = lerp(tones.x, tones.y, 0.4);
		tones.x = lerp(tones.x, mean, even);
		tones.y = lerp(tones.y, mean, even);
		// Over the city the ground of its satellites keeps its tone, and the rest steps back.
		ground.uHeld!.value = tones.x;
		const back = lerp(1, 0.62, state.city);
		ground.uVeil!.value = 0.34 * state.city * presence;
		tones.x *= back;
		tones.y *= back;
		ground.uPixel!.value = dpr;
		this.#ground.visible = state.area > 0.002;

		const town = (this.#town.material as ShaderMaterial).uniforms;
		town.uStrength!.value = TOWN * state.city * presence * ink.strength;
		town.uPixel!.value = view.metresPerPixel(1) / dpr;
		this.#town.visible = town.uStrength!.value > 0.002;

		this.#drawOrbits(state, clock, dpr, ink.strength);
		this.#drawSight(state, dpr);
		this.#drawShares(view, state, small);

		const craft = (this.#craft.material as ShaderMaterial).uniforms;
		const turn = EARTH_SPIN * clock;
		craft.uTurn!.value.set(Math.cos(turn), Math.sin(turn));
		craft.uRight!.value.copy(view.right);
		craft.uUp!.value.copy(view.up);
		craft.uPoint!.value = (small ? 3 : 3.7) * dpr * lerp(1.25, 1, smoothstep(28, 400, state.count));
		craft.uCraft!.value = (small ? 26 : 36) * dpr;
		craft.uPerPixel!.value = (2 * Math.tan((FOV_DEG / 2) * DEG)) / (view.height * dpr);
		craft.uOpacity!.value = presence * ink.strength;
		(this.#craft.geometry as InstancedBufferGeometry).instanceCount = count;
	}

	/** Positions of all satellites, and now and then the table of who may see them. */
	#place(clock: number, state: number, count: number): void {
		positionsAt(SATELLITES, clock, this.#xyz, count);
		const out = this.#satellites.image.data as Float32Array;
		const size = 1 / SATELLITES[0]!.radius;
		let whole = 0;
		for (let i = 0; i < count; i++) {
			for (let k = 0; k < 3; k++) out[4 * i + k] = this.#xyz[3 * i + k]! * size;
			const w = joined(i, state);
			out[4 * i + 3] = w;
			if (w >= 1 && whole === i) whole++;
		}
		this.#satellites.needsUpdate = true;
		const made = this.#made;
		const moved = Math.abs(clock - made.clock) * SATELLITES[0]!.rate;
		if (moved < SLACK * 0.94 && count <= made.count && whole >= made.whole) return;
		// Those that come next are in it already, with no weight yet.
		const ready = Math.min(ALL, count + 24);
		if (ready > count) {
			positionsAt(SATELLITES, clock, this.#xyz, ready);
			for (let i = count; i < ready; i++) {
				for (let k = 0; k < 3; k++) out[4 * i + k] = this.#xyz[3 * i + k]! * size;
				out[4 * i + 3] = 0;
			}
		}
		this.#table.fill(out, ready, whole);
		this.#cells.needsUpdate = true;
		made.clock = clock;
		made.whole = whole;
		made.count = ready;
	}

	/** The satellites that stand out: the first one, and those that serve the city. */
	#choose(state: State): void {
		const chosen = this.#shared.uChosen.value;
		const alone = 1 - smoothstep(1.5, 9, state.count);
		for (let i = 0; i < CHOSEN; i++) {
			const c = chosen[i]!;
			const index = CREW[i] ?? -1;
			const on = index < 0 ? 0 : state.city * saturate(state.added + 1 - i) * state.presence;
			c.set(index, on, on * (i ? 0.45 : 1), on);
		}
		if (state.city <= 0) chosen[0]!.set(0, alone, 0, 0);
	}

	#drawOrbits(state: State, clock: number, dpr: number, ink: number): void {
		const u = (this.#orbits.material as ShaderMaterial).uniforms;
		const strength = state.planes * state.presence * ink;
		this.#orbits.visible = strength > 0.002 && state.count > 1;
		if (!this.#orbits.visible) return;
		const head = front(state.count);
		const last = Math.min(ALL / perPlane - 1, Math.max(0, Math.ceil(head / perPlane) - 1));
		// When a group is complete, its last lines go too. The very first orbit stays until others come.
		const over = 5 * finished(state.count);
		const turn = EARTH_SPIN * clock;
		const c = Math.cos(turn);
		const s = Math.sin(turn);
		for (let k = 0; k < ORBITS; k++) {
			const plane = last - k;
			const arc = u.uArc!.value[k] as Vector4;
			if (plane < 0) {
				arc.z = 0;
				continue;
			}
			const first = SATELLITES[plane * perPlane]!;
			const { p, q } = first;
			(u.uP!.value[k] as Vector3).set(p.x * c - p.z * s, p.y, p.z * c + p.x * s);
			(u.uQ!.value[k] as Vector3).set(q.x * c - q.z * s, q.y, q.z * c + q.x * s);
			const drawn = clamp(head / perPlane - plane, 0, 1);
			// The line shows where an orbit comes from; then its satellites are enough.
			const age = head / perPlane - plane - 1 + over;
			arc.set(first.phase + first.rate * clock, drawn, strength * 0.6 * (1 - smoothstep(0, 4, age)), -1);
		}
		u.uWidth!.value = dpr;
	}

	#drawSight(state: State, dpr: number): void {
		const strength = state.area * state.presence * (1 - smoothstep(1, 5, state.count));
		this.#sight.visible = strength > 0.002;
		if (!this.#sight.visible) return;
		const u = (this.#sight.material as ShaderMaterial).uniforms;
		const at = this.#satellites.image.data as Float32Array;
		u.uFirst!.value.set(at[0]!, at[1]!, at[2]!);
		u.uStrength!.value = strength * 0.22;
		u.uWidth!.value = dpr;
	}

	readonly #point = new Vector3();
	readonly #links: [Link, Link] = [
		{ satellite: -1, strength: 0 },
		{ satellite: -1, strength: 0 }
	];

	/** Lines from satellites to the place and to the people around it. */
	#drawShares(view: View, state: State, small: boolean): void {
		const { dpr } = view;
		const { city, presence } = state;
		const person = this.#person;
		const marks = person.array as Float32Array;
		this.#lines = 0;
		const links = linksTo(this.#satellites.image.data as Float32Array, Math.ceil(state.count), this.#links);
		const thin = (small ? 1.4 : 1.7) * dpr;
		const linked = links[0]!.strength + links[1]!.strength;
		for (let i = 0; i < 2; i++) {
			const { satellite, strength } = links[i]!;
			this.#line(PLACE, Math.max(0, satellite), 0, thin, strength * state.place * presence * (1 - city));
		}

		const people = city > 0.002 ? PEOPLE.length : 1;
		const active = state.active * PEOPLE.length;
		if (city > 0.002) {
			const beam = (small ? 26 : 40) * dpr;
			const width = beam * widthOf(usersAt(state.active), 1 + state.added);
			for (let i = 0; i < PEOPLE.length; i++) {
				this.#point.copy(PEOPLE[i]!).multiplyScalar(EARTH_RADIUS);
				view.project(this.#point, this.#point);
				this.#screen[2 * i] = this.#point.x;
				this.#screen[2 * i + 1] = this.#point.y;
				marks[2 * i] = city * presence;
				marks[2 * i + 1] = saturate(active - i);
			}
			deal(active, state.added, this.#dealt);
			for (let c = 0; c < CREW.length; c++) this.#drawBeam(view, c, state, width);
		}
		const u = (this.#people.material as ShaderMaterial).uniforms;
		u.uMark!.value.set(1.15 * dpr, 1.7 * dpr, 2.4 * dpr, lerp(6.5, 5.5, city) * dpr);
		u.uStroke!.value = 1.2 * dpr;
		(this.#shares.material as ShaderMaterial).uniforms.uStroke!.value = dpr;
		u.uPlace!.value = state.place * presence;
		u.uLinked!.value = lerp(saturate(linked), 1, city);
		(this.#people.geometry as InstancedBufferGeometry).instanceCount = people;
		(this.#shares.geometry as InstancedBufferGeometry).instanceCount = this.#lines;
		this.#home.needsUpdate = true;
		this.#share.needsUpdate = true;
		person.needsUpdate = true;
	}

	#line(home: Vector3, satellite: number, across: number, width: number, strength: number): void {
		const i = this.#lines++;
		home.toArray(this.#home.array, 3 * i);
		this.#share.setXYZW(i, satellite, across, width, strength);
	}

	readonly #top = new Vector3();
	readonly #foot = new Vector3();
	readonly #key = new Float64Array(PEOPLE.length);
	/** One satellite of the crew and everybody it serves, side by side in the order in which they are seen. */
	#drawBeam(view: View, c: number, state: State, width: number): void {
		const at = this.#satellites.image.data as Float32Array;
		const i = CREW[c]! * 4;
		const r = SATELLITES[0]!.radius;
		view.project(this.#top.set(at[i]!, at[i + 1]!, at[i + 2]!).multiplyScalar(r), this.#top);
		view.project(this.#foot.copy(PLACE_AT), this.#foot);
		const x = this.#foot.x - this.#top.x;
		const y = this.#foot.y - this.#top.y;
		const long = Math.max(1e-6, Math.hypot(x, y));
		// Across the beam, as in the shader, where y goes up.
		const key = this.#key;
		for (let p = 0; p < PEOPLE.length; p++)
			key[p] = (this.#screen[2 * p]! * y - this.#screen[2 * p + 1]! * x) / long;
		// Nearly in order since the last frame, which makes this the shortest way.
		const order = this.#orders[c]!;
		for (let k = 1; k < order.length; k++) {
			const p = order[k]!;
			const v = key[p]!;
			let j = k - 1;
			for (; j >= 0 && key[order[j]!]! > v; j--) order[j + 1] = order[j]!;
			order[j + 1] = p;
		}
		const dealt = this.#dealt;
		const crew = CREW.length;
		const share = this.#share;
		const { city } = state;
		const strength = city * state.presence;
		let total = 0;
		for (const p of order) total += width * dealt[p * crew + c]!;
		let across = -total / 2;
		for (const p of order) {
			const wide = width * dealt[p * crew + c]!;
			if (wide <= 0) continue;
			const middle = across + wide / 2;
			across += wide;
			if (p === 0 && share.getW(0) > 0 && share.getX(0) === CREW[c]!)
				// The line that is there already, from this satellite to the place, grows into its share.
				share.setXYZW(0, CREW[c]!, middle * city, lerp(share.getZ(0), wide, city), share.getW(0) + strength);
			else this.#line(PEOPLE[p]!, CREW[c]!, middle, wide, strength);
		}
	}

	dispose(): void {
		for (const mesh of this.#meshes) {
			mesh.removeFromParent();
			mesh.geometry.dispose();
			(mesh.material as ShaderMaterial).dispose();
		}
		this.#satellites.dispose();
		this.#cells.dispose();
	}
}
