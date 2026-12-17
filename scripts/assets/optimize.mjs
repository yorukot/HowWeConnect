/**
 * Turns the raw Blender exports into what the site ships: quantised, meshopt-compressed
 * geometry with WebP textures, at two texture sizes.
 * Run after the build scripts:  node scripts/assets/optimize.mjs
 */
import { mkdir, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { Logger, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';

const root = path.resolve(import.meta.dirname, '../..');
const source = path.join(root, '.work/assets');
const target = path.join(root, 'static/assets/models');

await MeshoptEncoder.ready;
await MeshoptDecoder.ready;
const io = new NodeIO()
	.setLogger(new Logger(Logger.Verbosity.WARN))
	.registerExtensions(ALL_EXTENSIONS)
	.registerDependencies({
		'meshopt.encoder': MeshoptEncoder,
		'meshopt.decoder': MeshoptDecoder
	});

/** name → texture sizes to publish; null keeps a single untextured or tiny-textured file. */
const MODELS = {
	hdd: [2048, 1024],
	'hdd-unit': [null],
	references: [null],
	crowd: [null],
	home: [1024],
	devices: [1024],
	street: [1024],
	city: [null],
	cell: [1024],
	exchange: [1024],
	interconnect: [null],
	subsea: [2048, 1024],
	coast: [1024],
	landing: [1024],
	ice: [1024],
	aircabin: [1024],
	mountain: [1024],
	aircraft: [2048, 1024],
	antennas: [1024],
	ship: [1024],
	space: [1024],
	orbiters: [2048, 1024],
	spacecraft: [2048, 1024]
};
/** Models of sixty metres and more whose window frames and rails are millimetres deep. */
const PRECISE = new Set(['aircraft', 'orbiters']);

await mkdir(target, { recursive: true });
const available = new Set(await readdir(source));
/** `node scripts/assets/optimize.mjs home cell` treats only these two. */
const only = process.argv.slice(2);
for (const [name, sizes] of Object.entries(MODELS)) {
	if (!available.has(`${name}.glb`) || (only.length && !only.includes(name))) continue;
	for (const size of sizes) {
		const doc = await io.read(path.join(source, `${name}.glb`));
		await doc.transform(dedup(), weld(), prune({ keepExtras: false }));
		// Base colour and relief tolerate lossy coding; palettes are a few pixels and must not.
		for (const texture of doc.getRoot().listTextures()) {
			const [w, h] = texture.getSize() ?? [0, 0];
			if (Math.max(w, h) <= 64 || (PRECISE.has(name) && Math.min(w, h) <= 8)) continue;
			const normal = /normal|grain/.test(texture.getName() + texture.getURI());
			const limit = size ?? 2048;
			const image = sharp(texture.getImage());
			const resized = Math.max(w, h) > limit ? image.resize({ height: limit }) : image;
			texture
				.setImage(
					await resized.webp({ quality: normal ? 86 : 84, smartSubsample: true, effort: 6 }).toBuffer()
				)
				.setMimeType('image/webp');
		}
		doc
			.createExtension(ALL_EXTENSIONS.find((e) => e.EXTENSION_NAME === 'EXT_texture_webp'))
			.setRequired(true);
		await doc.transform(
			meshopt({
				encoder: MeshoptEncoder,
				level: 'medium',
				quantizePosition: PRECISE.has(name) ? 16 : 14,
				quantizeNormal: 10,
				quantizeTexcoord: 13
			})
		);
		const file = `${name}${size ? `-${size / 1024}k` : ''}.glb`;
		await io.write(path.join(target, file), doc);
		console.log(file, `${((await stat(path.join(target, file))).size / 1024).toFixed(0)} kB`);
	}
}
