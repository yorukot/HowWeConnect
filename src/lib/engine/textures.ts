import {
	ClampToEdgeWrapping,
	LinearFilter,
	LinearMipmapLinearFilter,
	RedFormat,
	RepeatWrapping,
	SRGBColorSpace,
	Texture,
	UnsignedByteType
} from 'three';
import { asset } from './assets';

/**
 * Loads a map into a texture, with one byte per texel unless it carries colour. Decoding happens off the main
 * thread, oversized images are reduced to the tier's limit, and the decoded copy is freed
 * once it is on the GPU (a lost context rebuilds the stage and loads it again).
 */
export async function loadMap(
	name: string,
	maxSize: number,
	options: { wrap?: boolean; repeatY?: boolean; anisotropy?: number; color?: boolean } = {}
): Promise<Texture> {
	const response = await fetch(asset(`textures/${name}.webp`));
	if (!response.ok) throw new Error(`texture ${name}: ${response.status}`);
	const decode = { imageOrientation: 'flipY', colorSpaceConversion: 'none' } as const;
	let bitmap = await createImageBitmap(await response.blob(), decode);
	const largest = Math.max(bitmap.width, bitmap.height);
	if (largest > maxSize) {
		const k = maxSize / largest;
		const full = bitmap;
		bitmap = await createImageBitmap(full, {
			resizeWidth: Math.round(full.width * k),
			resizeHeight: Math.round(full.height * k),
			resizeQuality: 'high'
		});
		full.close();
	}
	const texture = new Texture(bitmap as unknown as HTMLImageElement);
	if (!options.color) texture.format = RedFormat;
	texture.type = UnsignedByteType;
	texture.flipY = false;
	texture.unpackAlignment = 1;
	if (options.color) texture.colorSpace = SRGBColorSpace;
	texture.generateMipmaps = true;
	texture.minFilter = LinearMipmapLinearFilter;
	texture.magFilter = LinearFilter;
	texture.wrapS = options.wrap ? RepeatWrapping : ClampToEdgeWrapping;
	texture.wrapT = options.repeatY ? RepeatWrapping : ClampToEdgeWrapping;
	texture.anisotropy = options.anisotropy ?? 4;
	texture.onUpdate = () => bitmap.close();
	texture.needsUpdate = true;
	return texture;
}

/** A one-texel stand-in so shaders are valid before the real map arrives. */
export function flatGray(value: number): Texture {
	const canvas = document.createElement('canvas');
	canvas.width = canvas.height = 1;
	const ctx = canvas.getContext('2d')!;
	ctx.fillStyle = `rgb(${value},${value},${value})`;
	ctx.fillRect(0, 0, 1, 1);
	const texture = new Texture(canvas);
	texture.needsUpdate = true;
	return texture;
}
