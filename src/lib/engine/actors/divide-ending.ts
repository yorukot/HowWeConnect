/**
 * Draws the part `ending` of Part 08 (`src/lib/divide/ending.ts`): what the computer at home shows
 * when the tour comes back to it.
 *
 * The screen of the monitor in the flat of Part 04 shows a drawing of the opening of this site, made
 * once on a canvas: the paper, the Earth of the first picture, its sentence and number as plain marks,
 * and the bar of the tour. It is not a picture of the page, so nothing can repeat itself in it, and
 * nothing of the visitor's own screen is ever read. The texture exists only while the screen is on
 * show and is given back to the GPU as soon as it is not.
 */
import { canvasFont } from '../fonts';
import {
	CanvasTexture,
	LinearFilter,
	Mesh,
	MeshBasicMaterial,
	PlaneGeometry,
	SRGBColorSpace,
	Vector3
} from 'three';
import { asset } from '$app/paths';
import type { Divide } from '../../divide/state';
import { TRAFFIC_ZB } from '../../physics/facts';
import home from '../../travel/layout/home.json';
import { inQuarter, QUARTER } from '../../travel/place';
import { PALETTE } from '../palette';
import type { View } from '../view';
import type { DivideActor, DivideKit } from './divide-kit';

/** The visible part of the monitor's glass, in metres (scripts/assets/build_devices.py, `monitor`). */
const GLASS = { width: 0.5979, height: 0.3363, low: 0.142, front: 0.0245 } as const;
const MONITOR = home.devices.monitor.at;
/** Middle of the glass, a millimetre in front of it, in metres of the neighbourhood. */
export const SCREEN_AT: readonly [number, number, number] = [
	MONITOR[0]!,
	MONITOR[1]! + GLASS.low + GLASS.height / 2,
	MONITOR[2]! + GLASS.front + 0.001
];
export const SCREEN_SIZE = { width: GLASS.width, height: GLASS.height } as const;

const WIDTH = 1280;
const HEIGHT = Math.round((WIDTH * GLASS.height) / GLASS.width);

class Screen {
	readonly mesh: Mesh<PlaneGeometry, MeshBasicMaterial>;
	readonly #texture: CanvasTexture;
	readonly #at = inQuarter(...SCREEN_AT, new Vector3());
	#gone = false;

	constructor(kit: DivideKit) {
		const canvas = document.createElement('canvas');
		canvas.width = WIDTH;
		canvas.height = HEIGHT;
		this.#texture = new CanvasTexture(canvas);
		this.#texture.colorSpace = SRGBColorSpace;
		this.#texture.minFilter = LinearFilter;
		this.#texture.generateMipmaps = false;
		this.#texture.anisotropy = 4;
		this.mesh = new Mesh(
			new PlaneGeometry(GLASS.width, GLASS.height),
			new MeshBasicMaterial({
				map: this.#texture,
				transparent: true,
				opacity: 0,
				toneMapped: false,
				polygonOffset: true,
				polygonOffsetFactor: -2,
				polygonOffsetUnits: -8
			})
		);
		this.mesh.frustumCulled = false;
		this.mesh.renderOrder = 2;
		kit.near.add(this.mesh);
		const c = canvas.getContext('2d')!;
		// The Earth of the first picture is the poster that the page shows before anything is drawn.
		const earth = new Image();
		const font = canvasFont('display')((150 * HEIGHT) / 900);
		const draw = () => {
			if (this.#gone) return;
			paint(c, earth.complete && earth.naturalWidth ? earth : null, font);
			this.#texture.needsUpdate = true;
			kit.onChange();
		};
		paint(c, null, font);
		earth.decoding = 'async';
		earth.onload = draw;
		earth.src = asset('assets/earth.webp' as Parameters<typeof asset>[0]);
		// The number in the typeface of the page, once it is there.
		document.fonts?.load(font, TRAFFIC_ZB).then(draw, () => {});
	}

	update(view: View, on: number): void {
		this.mesh.material.opacity = on;
		this.mesh.visible = on > 0.002;
		if (this.mesh.visible) view.place(this.mesh, this.#at, QUARTER.quat, view.nearUnit);
	}

	dispose(): void {
		this.#gone = true;
		this.mesh.removeFromParent();
		this.mesh.geometry.dispose();
		this.mesh.material.dispose();
		this.#texture.dispose();
	}
}

/**
 * The opening of the site as a drawing, laid out as in a window of 1440 by 900 pixels that is as high
 * as the screen: the Earth on the right, the first sentence as lines of ink and its number on the left,
 * the bar of the tour in the middle below.
 */
function paint(c: CanvasRenderingContext2D, earth: HTMLImageElement | null, font: string): void {
	const [w, h] = [WIDTH, HEIGHT];
	// One pixel of that window, and where its left edge, middle and bottom are on the screen.
	const px = h / 900;
	const left = (x: number) => x * px;
	const middle = (x: number) => w / 2 + (x - 720) * px;
	c.fillStyle = PALETTE.paper;
	c.fillRect(0, 0, w, h);
	if (earth) {
		// The disc fills 76 % of the poster; in the first picture it is 90 % of the height, right of the middle.
		const disc = 0.9 * h;
		const size = disc / 0.76;
		c.drawImage(earth, 0.7 * w - size / 2, 0.5 * h - size / 2, size, size);
	}
	const ink = PALETTE.ink;
	const grey = '#6b6f6c';
	const bar = (x: number, y: number, width: number, height: number, color: string) => {
		c.fillStyle = color;
		c.beginPath();
		c.roundRect(x, y * px, width * px, height * px, (height * px) / 2);
		c.fill();
	};
	// Masthead and language.
	bar(left(32), 31, 122, 10, ink);
	bar(left(176), 31, 62, 10, grey);
	// The sentence above the number, in two lines.
	bar(left(32), 214, 262, 19, ink);
	bar(left(32), 253, 300, 19, ink);
	// The number itself, as the first picture writes it.
	const lang = typeof document === 'undefined' ? 'en' : document.documentElement.lang || 'en';
	let figure = TRAFFIC_ZB;
	try {
		figure = Number(TRAFFIC_ZB).toLocaleString(lang);
	} catch {
		// The number as it is written in the data.
	}
	c.fillStyle = ink;
	c.textBaseline = 'alphabetic';
	c.font = font;
	c.fillText(figure, left(30), 410 * px);
	bar(left(30) + c.measureText(figure).width + 12 * px, 388, 116, 14, ink);
	// The bar of the tour: the parts as dashes, and the button that goes on.
	for (let i = 0; i < 8; i++) bar(middle(498 + i * 56), 831, i ? 36 : 6, 2, i ? '#c9c9c2' : ink);
	bar(middle(612), 851, 84, 11, '#b9bbb6');
	c.strokeStyle = PALETTE.data;
	c.lineWidth = 2.4 * px;
	c.beginPath();
	c.roundRect(middle(757), 832 * px, 88 * px, 52 * px, 3 * px);
	c.stroke();
	bar(middle(772), 851, 46, 12, ink);
	// The question mark in its circle.
	c.strokeStyle = grey;
	c.lineWidth = 1.6 * px;
	c.beginPath();
	c.arc(left(43), 858 * px, 9.5 * px, 0, Math.PI * 2);
	c.stroke();
}

export function create(kit: DivideKit): DivideActor {
	let screen: Screen | null = null;
	return {
		update(view: View, divide: Divide) {
			const { presence, screen: on } = divide.ending;
			if (presence > 0.002 && on > 0.002) screen ??= new Screen(kit);
			else if (screen) {
				// Nothing of it is needed again before the tour comes back here.
				screen.dispose();
				screen = null;
			}
			screen?.update(view, on);
		},
		dispose() {
			screen?.dispose();
			screen = null;
		}
	};
}
