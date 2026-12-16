import { BufferAttribute, BufferGeometry, type Material, type Mesh, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { asset } from './assets';

export interface Part {
	geometry: BufferGeometry;
	material: Material;
}
/** Named parts of a model, in metres. */
export type Model = Map<string, Part[]>;

/**
 * Loads a model and unpacks its quantised coordinates into plain metres, so the same
 * geometry can be drawn singly or instanced without carrying node transforms around.
 */
export async function loadModel(name: string): Promise<Model> {
	const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
	const gltf = await loader.loadAsync(asset(`models/${name}.glb`));
	gltf.scene.updateMatrixWorld(true);
	const model: Model = new Map();
	for (const node of gltf.scene.children) {
		const parts: Part[] = [];
		node.traverse((o) => {
			const mesh = o as Mesh;
			if (!mesh.isMesh) return;
			parts.push({ geometry: unpack(mesh), material: mesh.material as Material });
			mesh.geometry.dispose();
		});
		model.set(node.name, parts);
	}
	return model;
}

function unpack(mesh: Mesh): BufferGeometry {
	const source = mesh.geometry;
	const out = new BufferGeometry();
	const v = new Vector3();
	for (const key of ['position', 'normal', 'uv'] as const) {
		const from = source.getAttribute(key);
		if (!from) continue;
		const size = key === 'uv' ? 2 : 3;
		const array = new Float32Array(from.count * size);
		for (let i = 0; i < from.count; i++) {
			if (key === 'uv') {
				array[i * 2] = from.getX(i);
				array[i * 2 + 1] = from.getY(i);
				continue;
			}
			v.fromBufferAttribute(from, i);
			if (key === 'position') v.applyMatrix4(mesh.matrixWorld);
			else v.transformDirection(mesh.matrixWorld);
			v.toArray(array, i * 3);
		}
		out.setAttribute(key, new BufferAttribute(array, size));
	}
	// Baked shade, which needs neither a transform nor more than a byte per channel.
	const shade = source.getAttribute('color');
	if (shade) {
		const array = new Uint8Array(shade.count * 3);
		for (let i = 0; i < shade.count; i++) {
			array[i * 3] = Math.round(shade.getX(i) * 255);
			array[i * 3 + 1] = Math.round(shade.getY(i) * 255);
			array[i * 3 + 2] = Math.round(shade.getZ(i) * 255);
		}
		out.setAttribute('color', new BufferAttribute(array, 3, true));
	}
	out.setIndex(source.getIndex());
	out.computeBoundingSphere();
	return out;
}

export function disposeModel(model: Model): void {
	for (const parts of model.values())
		for (const { geometry, material } of parts) {
			geometry.dispose();
			for (const value of Object.values(material))
				if (value && typeof value === 'object' && 'isTexture' in value)
					(value as { dispose(): void }).dispose();
			material.dispose();
		}
}
