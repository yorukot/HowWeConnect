import {
	CanvasTexture,
	ClampToEdgeWrapping,
	LinearFilter,
	LinearMipmapLinearFilter,
	RedFormat,
	type Texture,
	UnsignedByteType,
	Vector4
} from 'three';
import tiles from '../data/coast-tiles.json';
import { DEG } from '../world/math';
import { asset } from './assets';

const STEP = 360 / tiles.columns;
const COAST = new Set(tiles.coast);
const LAND = new Set(tiles.land);
/** More tiles than this along one side would be no finer than the map of the whole globe. */
const MOST = 4;

export interface TileWindow {
	/** First column (may be negative or past the last: the world is round) and first row from the north. */
	column: number;
	row: number;
	/** Tiles along each side. */
	size: number;
}

/** The square of tiles that covers a circle on the globe, or null if that takes too many. */
export function tilesAround(latDeg: number, lonDeg: number, radiusDeg: number): TileWindow | null {
	const top = Math.min(90, latDeg + radiusDeg);
	const bottom = Math.max(-90, latDeg - radiusDeg);
	const widest = Math.cos(latDeg * DEG);
	const s = Math.sin(radiusDeg * DEG);
	if (radiusDeg >= 90 || s >= widest) return null;
	const half = Math.asin(s / widest) / DEG;
	const first = Math.floor((lonDeg - half + 180) / STEP);
	const last = Math.floor((lonDeg + half + 180) / STEP);
	const upper = Math.max(0, Math.floor((90 - top) / STEP));
	const lower = Math.min(tiles.rows - 1, Math.floor((90 - bottom) / STEP));
	const size = Math.max(last - first, lower - upper) + 1;
	if (size > MOST) return null;
	return { column: first, row: Math.min(upper, tiles.rows - size), size };
}

const covers = (w: TileWindow, need: TileWindow) =>
	need.column >= w.column &&
	need.column + need.size <= w.column + w.size &&
	need.row >= w.row &&
	need.row + need.size <= w.row + w.size;

/**
 * A finer coastline for the part of the globe being looked at. Tiles are fetched when the
 * camera comes close, put together in one texture, and replaced when it moves on, so that
 * memory stays the same however far one travels.
 */
export class CoastDetail {
	readonly uniforms: {
		uCoastD: { value: Texture };
		uBoxD: { value: Vector4 };
		uDetail: { value: number };
	};
	readonly #limit: number;
	readonly #onLoad: () => void;
	#shown: TileWindow | null = null;
	#wanted: TileWindow | null = null;
	#texture: Texture | null = null;
	#request: AbortController | null = null;
	#disposed = false;

	constructor(placeholder: Texture, limit: number, onLoad: () => void) {
		this.#limit = limit;
		this.#onLoad = onLoad;
		this.uniforms = {
			uCoastD: { value: placeholder },
			uBoxD: { value: new Vector4(0, 0, 1, 1) },
			uDetail: { value: 0 }
		};
	}

	/** Call with what is in view, or null when the globe's own map is fine enough. */
	update(need: TileWindow | null, dt: number): void {
		const strength = this.uniforms.uDetail;
		const useful = need !== null && this.#shown !== null && overlaps(this.#shown, need);
		const step = dt > 0 ? dt / 0.5 : 1;
		strength.value = useful ? Math.min(1, strength.value + step) : Math.max(0, strength.value - step);
		if (!need) return;
		const current = this.#wanted ?? this.#shown;
		// Keep a map that still covers the view unless a much finer one is possible.
		if (current && covers(current, need) && current.size <= need.size + 1) return;
		void this.#load(need);
	}

	/** True while a change is still fading in, so that frames keep coming. */
	get fading(): boolean {
		const k = this.uniforms.uDetail.value;
		return k > 0 && k < 1;
	}

	async #load(window: TileWindow): Promise<void> {
		this.#request?.abort();
		const request = (this.#request = new AbortController());
		this.#wanted = window;
		const side = Math.min(this.#limit, window.size * tiles.size);
		const edge = side / window.size;
		const canvas = document.createElement('canvas');
		canvas.width = canvas.height = side;
		const ctx = canvas.getContext('2d')!;
		ctx.fillRect(0, 0, side, side);
		ctx.imageSmoothingQuality = 'high';
		try {
			await Promise.all(
				Array.from({ length: window.size ** 2 }, async (_, i) => {
					const x = i % window.size;
					const y = Math.floor(i / window.size);
					const column = (((window.column + x) % tiles.columns) + tiles.columns) % tiles.columns;
					const name = `${column}-${window.row + y}`;
					if (LAND.has(name)) {
						ctx.fillStyle = '#fff';
						ctx.fillRect(x * edge, y * edge, edge, edge);
					}
					if (!COAST.has(name)) return;
					const response = await fetch(asset(`textures/coast/${name}.webp`), { signal: request.signal });
					if (!response.ok) throw new Error(`coast ${name}: ${response.status}`);
					const image = await createImageBitmap(await response.blob(), { colorSpaceConversion: 'none' });
					ctx.drawImage(image, x * edge, y * edge, edge, edge);
					image.close();
				})
			);
		} catch {
			// The coarser coast stays; the next move of the camera tries again.
			if (this.#request === request) this.#wanted = null;
			return;
		}
		if (this.#disposed || this.#request !== request) return;
		const texture = new CanvasTexture(canvas);
		texture.format = RedFormat;
		texture.type = UnsignedByteType;
		texture.unpackAlignment = 1;
		texture.generateMipmaps = true;
		texture.minFilter = LinearMipmapLinearFilter;
		texture.magFilter = LinearFilter;
		texture.wrapS = texture.wrapT = ClampToEdgeWrapping;
		texture.anisotropy = 4;
		// The canvas is only needed until its pixels are on the graphics card.
		texture.onUpdate = () => (canvas.width = canvas.height = 1);
		this.#texture?.dispose();
		this.#texture = this.uniforms.uCoastD.value = texture;
		const west = -180 + window.column * STEP;
		const north = 90 - window.row * STEP;
		const span = window.size * STEP;
		this.uniforms.uBoxD.value.set(west * DEG, (north - span) * DEG, (west + span) * DEG, north * DEG);
		this.#shown = window;
		this.#wanted = null;
		this.#onLoad();
	}

	dispose(): void {
		this.#disposed = true;
		this.#request?.abort();
		this.#texture?.dispose();
	}
}

function overlaps(a: TileWindow, b: TileWindow): boolean {
	const apart = Math.abs(a.column + a.size / 2 - (b.column + b.size / 2)) % tiles.columns;
	const near = Math.min(apart, tiles.columns - apart);
	return (
		near < (a.size + b.size) / 2 &&
		Math.abs(a.row + a.size / 2 - (b.row + b.size / 2)) < (a.size + b.size) / 2
	);
}
