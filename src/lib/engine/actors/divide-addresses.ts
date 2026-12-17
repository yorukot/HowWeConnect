/**
 * Draws the part `addresses` of Part 08 (`src/lib/divide/addresses.ts`): the square of all IPv4 addresses
 * on a Hilbert curve, standing in space beside the Earth.
 *
 * One flat mesh in the near layer, so that the camera can come down to single addresses. Everything on
 * it is worked out per pixel: where along the curve an address lies (`xy2d`), what the registries say
 * about its block of 65,536 (three textures of 256 × 256, one texel per /16, laid out along the same
 * curve), and what IANA did with its block /8 (a texture of 16 × 16). The file is made by
 * `scripts/part-08/build_addresses.py` and holds sums only; inside a /16 a share is drawn as that part of
 * the block along its own small curve, and from afar as a lighter tint.
 */
import { asset } from '$app/paths';
import {
	Color,
	DataTexture,
	Mesh,
	NearestFilter,
	PlaneGeometry,
	Quaternion,
	RGBAFormat,
	ShaderMaterial,
	UnsignedByteType,
	Vector2,
	Vector3,
	Vector4
} from 'three';
import data from '../../data/divide-addresses.json';
import { type Addresses, type Area, APPLE_AREA, GATHERED, HOME_NETWORK } from '../../divide/addresses';
import { ADDRESS_MAP_FILE, type AddressMap, CELLS, CELL_SIDE, cellPlaces, loadAddressMap } from '../../divide/address-map';
import { addressNumber, d2xy, parsePrefix, prefixRect, SIDE } from '../../divide/hilbert';
import type { Divide } from '../../divide/state';
import { saturate } from '../../world/math';
import { PALETTE } from '../palette';
import type { DivideActor, DivideKit } from './divide-kit';
import type { View } from '../view';

/** The mesh reaches this far beyond the square on each side, as a share of its side, for the ring that finds IPv4 when it is too small to see. */
const MARGIN = 0.04;
const REGISTRIES = ['arin', 'ripencc', 'apnic', 'lacnic', 'afrinic'] as const;

/** Colours, as sRGB. Groups of what the addresses are for; the five registries; the sets picked out. */
const C = {
	empty: '#ebeae4',
	filled: '#c3ced6',
	unicast: '#cdd5d8',
	multicast: '#b4a7e9',
	reserved: '#a3abaf',
	private: PALETTE.accent,
	loopback: PALETTE.steel,
	linkLocal: PALETTE.grid,
	documentation: PALETTE.coast,
	legacy: '#8b9296',
	notGiven: '#e3e4de',
	registries: [PALETTE.data, PALETTE.violet, PALETTE.accent, '#12908a', '#b08a1e'],
	unregistered: '#e6e6e1',
	dim: '#e4e5e0',
	us: PALETTE.data,
	dod: '#0f1f5c',
	apple: PALETTE.accent,
	vn: PALETTE.violet,
	four: '#12908a',
	amazon: PALETTE.accent,
	gb: PALETTE.violet,
	free: '#12908a',
	v6: '#e3e5df',
	ink: PALETTE.ink,
	steel: PALETTE.steel,
	paper: PALETTE.paper
} as const;

const GROUP_COLOURS: Record<string, string> = {
	unicast: C.unicast,
	multicast: C.multicast,
	'other-reserved': C.reserved,
	private: C.private,
	loopback: C.loopback,
	'link-local': C.linkLocal,
	documentation: C.documentation
};
/** Groups drawn with lines across them, so that they differ from the rest by more than colour. */
const HATCHED = new Set(['other-reserved', 'loopback']);

const linear = (hex: string) => new Color(hex);

function textures(map: AddressMap) {
	const places = cellPlaces();
	const { planes, header } = map;
	const make = (fill: (cell: number, out: Uint8Array, o: number) => void) => {
		const bytes = new Uint8Array(CELLS * 4);
		for (let i = 0; i < CELLS; i++) fill(i, bytes, places[i]! * 4);
		const texture = new DataTexture(bytes, CELL_SIDE, CELL_SIDE, RGBAFormat, UnsignedByteType);
		texture.magFilter = texture.minFilter = NearestFilter;
		texture.generateMipmaps = false;
		texture.needsUpdate = true;
		return texture;
	};
	const p = planes;
	const registered = p.registered as Uint32Array;
	const cells = make((i, out, o) => {
		out[o] = p.category[i]!;
		out[o + 1] = p.registry[i]!;
		out[o + 2] = Math.round((255 * registered[i]!) / 65536);
		out[o + 3] = p.free[i]!;
	});
	const people = make((i, out, o) => {
		out[o] = p.us[i]!;
		out[o + 1] = p.dod[i]!;
		out[o + 2] = p.vn[i]!;
		out[o + 3] = p.four[i]!;
	});
	const holders = make((i, out, o) => {
		out[o] = p.amazon[i]!;
		out[o + 1] = p.gb[i]!;
	});
	// The blocks /8: month in which IANA gave each out (since January 1990), to whom, and whether it was the last of a registry.
	const bytes = new Uint8Array(256 * 4);
	const zero = header.slash8.monthZero.split('-').map(Number) as [number, number];
	const shift = (1990 - zero[0]) * 12 - (zero[1] - 1);
	const lastOf = new Map(REGISTRIES.map((id, k) => [data.lastSlash8[id], k + 1]));
	for (let n = 0; n < 256; n++) {
		const [x, y] = d2xy(16, n);
		const o = (y * 16 + x) * 4;
		const kind = header.slash8.kind[n]!;
		const registry = REGISTRIES.indexOf(kind as (typeof REGISTRIES)[number]);
		bytes[o] = Math.max(0, Math.min(254, header.slash8.month[n]! - shift));
		bytes[o + 1] = kind === 'legacy' ? 1 : registry >= 0 ? 2 + registry : 0;
		bytes[o + 2] = lastOf.get(n) ?? 0;
	}
	const blocks = new DataTexture(bytes, 16, 16, RGBAFormat, UnsignedByteType);
	blocks.magFilter = blocks.minFilter = NearestFilter;
	blocks.generateMipmaps = false;
	blocks.needsUpdate = true;
	return { cells, people, holders, blocks, shift };
}

export async function create(kit: DivideKit): Promise<DivideActor> {
	const map = await loadAddressMap(asset(ADDRESS_MAP_FILE as Parameters<typeof asset>[0]));
	const { cells, people, holders, blocks, shift } = textures(map);
	const { categories, groups } = map.header;
	const rect = (prefix: string) => {
		const { x, y, width, height } = prefixRect(parsePrefix(prefix));
		return new Vector4(x / SIDE, y / SIDE, width / SIDE, height / SIDE);
	};
	const area = ({ x, y, width, height }: Area) => new Vector4(x, y, width, height);
	const devices = HOME_NETWORK.devices.map((address) => {
		const [x, y] = d2xy(SIDE, addressNumber(address));
		return new Vector2(x / SIDE, y / SIDE);
	});

	const uniforms = {
		uCells: { value: cells },
		uPeople: { value: people },
		uHolders: { value: holders },
		uBlocks: { value: blocks },
		uKind: { value: categories.map((_, k) => linear(GROUP_COLOURS[groups[k]!] ?? C.unicast)) },
		uHatch: { value: categories.map((_, k) => (HATCHED.has(groups[k]!) ? 1 : 0)) },
		uPrivateKind: { value: categories.indexOf('private') },
		uReg: { value: [linear(C.unregistered), ...C.registries.map(linear)] },
		uApple: { value: area(APPLE_AREA) },
		uGatherVn: { value: area(GATHERED.vn) },
		uGatherFour: { value: area(GATHERED.four) },
		uHomeRect: { value: rect(HOME_NETWORK.prefix) },
		uDevices: { value: devices },
		uS: { value: new Float32Array(24) },
		uMonth: { value: 0 },
		uOrder: { value: 1 },
		uWider: { value: 0 },
		uDpr: { value: 1 }
	};
	const colours = Object.fromEntries(
		(Object.keys(C) as (keyof typeof C)[]).filter((k) => k !== 'registries').map((k) => [k, linear(C[k] as string)])
	) as Record<string, Color>;
	const material = new ShaderMaterial({
		uniforms: {
			...uniforms,
			...Object.fromEntries(Object.entries(colours).map(([k, v]) => [`c_${k}`, { value: v }]))
		},
		vertexShader: VERTEX,
		fragmentShader: FRAGMENT(categories.length, Object.keys(colours)),
		transparent: true,
		depthWrite: false
	});
	const mesh = new Mesh(new PlaneGeometry(1, 1, 64, 64), material);
	mesh.frustumCulled = false;
	mesh.visible = false;
	kit.near.add(mesh);
	kit.onChange();

	const at = new Vector3();
	const turn = new Quaternion();
	const S = uniforms.uS.value;
	const ORDER: (keyof Addresses)[] = [
		'presence',
		'fill',
		'curve',
		'grid',
		'kinds',
		'past',
		'registries',
		'dim',
		'us',
		'dod',
		'apple',
		'vn',
		'four',
		'amazon',
		'gb',
		'free',
		'last',
		'private',
		'detail',
		'home'
	];

	return {
		update(view: View, divide: Divide) {
			const s = divide.addresses;
			const presence = saturate(s.presence);
			mesh.visible = presence > 0.002;
			if (!mesh.visible) return;
			at.set(s.x, s.y, s.z);
			turn.set(s.qx, s.qy, s.qz, s.qw).normalize();
			view.place(mesh, at, turn, view.nearUnit, s.side * (1 + 2 * MARGIN));
			ORDER.forEach((key, k) => (S[k] = saturate(s[key])));
			uniforms.uMonth.value = s.month - shift;
			uniforms.uOrder.value = s.order;
			uniforms.uWider.value = s.wider;
			uniforms.uDpr.value = view.dpr;
		},
		dispose() {
			mesh.removeFromParent();
			mesh.geometry.dispose();
			material.dispose();
			for (const t of [cells, people, holders, blocks]) t.dispose();
		}
	};
}

// ── Shader ──────────────────────────────────────────────────────────────────

const VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
	vUv = uv;
	gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const FRAGMENT = (kinds: number, colours: string[]) => /* glsl */ `
precision highp float;
precision highp int;
uniform sampler2D uCells, uPeople, uHolders, uBlocks;
uniform vec3 uKind[${kinds}];
uniform float uHatch[${kinds}];
uniform int uPrivateKind;
uniform vec3 uReg[6];
uniform vec4 uApple, uHomeRect, uGatherVn, uGatherFour;
uniform vec2 uDevices[${HOME_NETWORK.devices.length}];
uniform float uS[24];
uniform float uMonth, uOrder, uWider, uDpr;
${colours.map((k) => `uniform vec3 c_${k};`).join('\n')}
varying vec2 vUv;

#define PRESENCE uS[0]
#define FILL uS[1]
#define CURVE uS[2]
#define GRID uS[3]
#define KINDS uS[4]
#define PAST uS[5]
#define REGISTRIES uS[6]
#define DIM uS[7]
#define US uS[8]
#define DOD uS[9]
#define APPLE uS[10]
#define VN uS[11]
#define FOUR uS[12]
#define AMAZON uS[13]
#define GB uS[14]
#define FREE uS[15]
#define LAST uS[16]
#define PRIVATE uS[17]
#define DETAIL uS[18]
#define HOME uS[19]

// Position along the Hilbert curve of the cell p of a square of n × n cells (n a power of two).
uint xy2d(uint n, uvec2 p) {
	uint d = 0u;
	for (uint s = n / 2u; s > 0u; s /= 2u) {
		uint rx = (p.x & s) > 0u ? 1u : 0u;
		uint ry = (p.y & s) > 0u ? 1u : 0u;
		d += s * s * ((3u * rx) ^ ry);
		if (ry == 0u) {
			if (rx == 1u) p = uvec2(n - 1u) - p;
			p = p.yx;
		}
	}
	return d;
}

uvec2 d2xy(uint n, uint d) {
	uvec2 p = uvec2(0u);
	uint t = d;
	for (uint s = 1u; s < n; s *= 2u) {
		uint rx = 1u & (t / 2u);
		uint ry = 1u & (t ^ rx);
		if (ry == 0u) {
			if (rx == 1u) p = uvec2(s - 1u) - p;
			p = p.yx;
		}
		p += uvec2(s * rx, s * ry);
		t /= 4u;
	}
	return p;
}

float segment(vec2 p, vec2 a, vec2 b) {
	vec2 ab = b - a;
	float h = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-20), 0.0, 1.0);
	return length(p - a - ab * h);
}

// Distance in pixels from p to the curve of order k.
float curveAt(vec2 p, float k, float px) {
	uint n = uint(exp2(k) + 0.5);
	vec2 cell = min(floor(p * float(n)), vec2(float(n) - 1.0));
	uint d = xy2d(n, uvec2(cell));
	vec2 c = (cell + 0.5) / float(n);
	float best = 1e9;
	if (d > 0u) best = min(best, segment(p, c, c + ((vec2(d2xy(n, d - 1u)) + 0.5) / float(n) - c) * 0.5));
	if (d < n * n - 1u) best = min(best, segment(p, c, c + ((vec2(d2xy(n, d + 1u)) + 0.5) / float(n) - c) * 0.5));
	return best / px;
}

// Lines around blocks of 1 / cells of the side: 1 on a line, fading where they would crowd.
float lines(vec2 p, float cells, float px, float width) {
	vec2 g = fract(p * cells);
	vec2 e = min(g, 1.0 - g) / (cells * px);
	float spacing = 1.0 / (cells * px);
	float fade = smoothstep(5.0, 16.0, spacing);
	return (1.0 - smoothstep(width * 0.5 - 0.5, width * 0.5 + 0.5, min(e.x, e.y))) * fade;
}

float hatch(float width) {
	vec2 f = gl_FragCoord.xy / uDpr;
	float h = abs(fract((f.x + f.y) / 7.0) - 0.5) * 7.0;
	return 1.0 - smoothstep(width - 0.5, width + 0.5, h);
}

// A share of a block /16: from afar a tint, near as that part of the block along its own curve.
float share(vec2 p, float value, float cellPx) {
	if (value <= 0.0) return 0.0;
	vec2 q = fract(p * 256.0) * 16.0;
	float k = float(xy2d(16u, uvec2(min(floor(q), vec2(15.0)))));
	float near = step(k + 0.5, value * 256.0);
	return mix(value, near, smoothstep(6.0, 18.0, cellPx));
}

bool within(vec2 p, vec4 r) {
	return p.x >= r.x && p.y >= r.y && p.x < r.x + r.z && p.y < r.y + r.w;
}

vec3 gather(vec3 c, vec2 p, float px, vec4 r, vec3 colour, float weight) {
	if (weight <= 0.0) return c;
	vec2 q = (p - r.xy) / r.zw;
	vec2 e = min(q, 1.0 - q) * r.zw / px;
	float edge = min(e.x, e.y);
	if (edge < -1.5) return c;
	float inside = smoothstep(-0.5, 0.5, edge);
	float rim = 1.0 - smoothstep(0.8, 1.8, abs(edge));
	c = mix(c, colour, weight * inside);
	return mix(c, c_ink, weight * rim * 0.9);
}

// The map of IPv4 at p, 0 to 1 from the top left, with px the side of a pixel.
vec3 ipv4(vec2 p, float px) {
	ivec2 cell = ivec2(min(floor(p * 256.0), vec2(255.0)));
	vec4 t0 = texelFetch(uCells, cell, 0);
	vec4 t1 = texelFetch(uPeople, cell, 0);
	vec4 t2 = texelFetch(uHolders, cell, 0);
	vec4 b8 = texelFetch(uBlocks, ivec2(min(floor(p * 16.0), vec2(15.0))), 0);
	int kind = int(t0.r * 255.0 + 0.5);
	int registry = int(t0.g * 255.0 + 0.5);
	float cellPx = 1.0 / (256.0 * px);

	// Laid along the curve so far, at a resolution finer than a pixel.
	uint d12 = xy2d(4096u, uvec2(min(floor(p * 4096.0), vec2(4095.0))));
	float laid = step(float(d12) + 0.5, FILL * 16777216.0);
	vec3 c = mix(c_empty, c_filled, laid);

	vec3 kindColour = mix(uKind[kind], c_paper, 0.35 * uHatch[kind] * hatch(1.2));
	c = mix(c, kindColour, KINDS * laid);

	// IANA's blocks as they were given out, month by month.
	float month = b8.r * 255.0;
	int to = int(b8.g * 255.0 + 0.5);
	vec3 given = to == 0 ? mix(c_unregistered, c_paper, 0.5 * hatch(1.2)) : to == 1 ? c_legacy : uReg[to - 1];
	float shown = smoothstep(month - 1.5, month, uMonth);
	c = mix(c, mix(c_notGiven, given, shown), PAST);

	// The registries today, lighter where less of the block is registered.
	vec3 now = registry == 0 ? mix(c_unregistered, c_paper, 0.4 * hatch(1.2)) : mix(c_unregistered, uReg[registry], 0.45 + 0.55 * t0.b);
	c = mix(c, now, REGISTRIES);

	c = mix(c, c_dim, DIM);
	c = mix(c, c_us, US * share(p, t1.r, cellPx));
	c = mix(c, c_dod, DOD * share(p, t1.g, cellPx));
	c = mix(c, c_vn, VN * share(p, t1.b, cellPx));
	c = mix(c, c_four, FOUR * share(p, t1.a, cellPx));
	c = mix(c, c_apple, APPLE * (within(p, uApple) ? 1.0 : 0.0));
	c = mix(c, c_amazon, AMAZON * share(p, t2.r, cellPx));
	c = mix(c, c_gb, GB * share(p, t2.g, cellPx));
	// So few addresses are free that from afar every block with some is marked whole.
	float free = t0.a > 0.0 ? max(share(p, t0.a, cellPx), 0.9 * (1.0 - smoothstep(6.0, 18.0, cellPx))) : 0.0;
	c = mix(c, c_free, FREE * free);

	// The last block /8 of each registry, outlined in its colour.
	int last = int(b8.b * 255.0 + 0.5);
	if (last > 0) {
		vec2 g = fract(p * 16.0);
		float edge = min(min(g.x, 1.0 - g.x), min(g.y, 1.0 - g.y)) / (16.0 * px);
		float ring = 1.0 - smoothstep(2.0, 3.0, edge);
		c = mix(c, uReg[last], LAST * max(ring, 0.25));
	}

	float priv = kind == uPrivateKind ? 1.0 : 0.0;
	c = mix(c, c_private, PRIVATE * priv);

	// One home network, made up: its block of 256 and the devices in it.
	if (HOME > 0.0) {
		// Everything around it pales, private or not, so that the edge of the private range is no wall.
		c = mix(c, mix(c, c_paper, 0.8), HOME * (within(p, uHomeRect) ? 0.0 : 1.0));
		for (int i = 0; i < ${HOME_NETWORK.devices.length}; i++) {
			vec2 a = (p - uDevices[i]) * 65536.0;
			if (a.x >= 0.0 && a.y >= 0.0 && a.x < 1.0 && a.y < 1.0) c = mix(c, c_ink, HOME * (i == 0 ? 1.0 : 0.82));
		}
	}

	// Lines around the blocks: /8 when asked for, smaller ones as the camera comes close.
	float grid = lines(p, 16.0, px, 1.4) * GRID * 0.9;
	grid = max(grid, lines(p, 256.0, px, 1.0) * max(GRID, DETAIL) * 0.75);
	grid = max(grid, lines(p, 4096.0, px, 1.0) * DETAIL * 0.7);
	grid = max(grid, lines(p, 65536.0, px, 1.0) * DETAIL * 0.75);
	c = mix(c, c_paper, grid * laid);

	// Viet Nam, and the four economies, gathered into one square of as many addresses beside Apple's block.
	c = gather(c, p, px, uGatherVn, c_vn, VN);
	c = gather(c, p, px, uGatherFour, c_four, FOUR);

	// The curve, blended between two orders.
	if (CURVE > 0.0) {
		float k0 = floor(uOrder);
		float f = uOrder - k0;
		float line = 1.0 - smoothstep(0.6, 1.6, curveAt(p, k0, px));
		if (f > 0.001) line = mix(line, 1.0 - smoothstep(0.6, 1.6, curveAt(p, k0 + 1.0, px)), f);
		c = mix(c, c_ink, CURVE * line * 0.85);
	}
	return c;
}

void main() {
	// p: 0 to 1 over the square from its top left corner; the mesh reaches a little beyond it.
	vec2 uv = (vUv - 0.5) * ${(1 + 2 * MARGIN).toFixed(4)} + 0.5;
	vec2 p = vec2(uv.x, 1.0 - uv.y);
	vec2 w = fwidth(p);
	float px = max(max(w.x, w.y), 1e-12);
	bool inside = p.x >= 0.0 && p.y >= 0.0 && p.x <= 1.0 && p.y <= 1.0;

	float scale = exp2(uWider);
	vec2 p4 = p * scale;
	float size4 = 1.0 / (scale * px);
	vec3 c;
	float a = 1.0;
	if (!inside) {
		a = 0.0;
		c = c_ink;
	} else if (p4.x < 1.0 && p4.y < 1.0) {
		c = ipv4(p4, px * scale);
	} else {
		// IPv6 beyond the square of IPv4: lines around blocks 16 times as wide, and 256 times, and so on.
		c = c_v6;
		float g = 0.0;
		for (int k = 1; k < 14; k++) {
			float cells = exp2(uWider - 4.0 * float(k));
			if (cells < 1.0) break;
			g = max(g, lines(p, cells, px, k % 2 == 0 ? 1.4 : 1.0) * (k % 2 == 0 ? 0.55 : 0.3));
		}
		c = mix(c, c_steel, g);
	}

	// Where IPv4 lies once it is too small to be seen: a ring around its corner, and its outline while it can be.
	if (uWider > 0.01) {
		float edge = max(abs(p4.x - 0.5), abs(p4.y - 0.5)) * 2.0;
		float outline = 1.0 - smoothstep(0.75, 1.75, abs(edge - 1.0) * size4 * 0.5);
		float findable = smoothstep(2.0, 8.0, size4);
		c = mix(c, c_private, outline * findable * smoothstep(0.0, 0.6, uWider));
		float r = length(p - 0.5 / scale) / px;
		float ring = 1.0 - smoothstep(0.6, 1.6, abs(r - 14.0));
		float lost = (1.0 - findable) * smoothstep(4.0, 8.0, uWider);
		c = mix(c, c_private, ring * lost);
		a = max(a, ring * lost);
	}

	// The outline of the square.
	float rim = max(max(-p.x, p.x - 1.0), max(-p.y, p.y - 1.0));
	float toEdge = min(min(abs(p.x), abs(1.0 - p.x)), min(abs(p.y), abs(1.0 - p.y))) / px;
	float border = (1.0 - smoothstep(0.5, 1.5, toEdge)) * (rim < px * 2.0 ? 1.0 : 0.0);
	c = mix(c, c_steel, border * 0.8);
	a = max(a, border);

	a *= PRESENCE;
	if (a < 0.003) discard;
	gl_FragColor = vec4(c, a);
	#include <colorspace_fragment>
}`;
