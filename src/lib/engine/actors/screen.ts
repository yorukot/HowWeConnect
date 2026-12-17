/**
 * The screen of the phone: which network it is on, and nothing else.
 *
 * A picture with three layers is made once: what is always there, the sign for Wi-Fi, and
 * the name of the mobile network, which is the only writing and comes from the texts of the
 * interface. The shader shows one of the two signs, with a moment of neither in between.
 */
import { canvasFont } from '../fonts';
import {
	type BufferGeometry,
	CanvasTexture,
	LinearFilter,
	LinearMipmapLinearFilter,
	Mesh,
	ShaderMaterial,
	Vector2,
	Vector3
} from 'three';
import { DEG } from '../../world/math';
import { color } from '../palette';
import { PAPER, type PaperUniforms } from '../shaders/paper';

const WIDTH = 384;
const HEIGHT = 832;

export class PhoneScreen {
	readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;
	readonly #picture: CanvasTexture;

	/**
	 * @param geometry the glass, lying flat at its place in the neighbourhood
	 * @param phone where the phone lies and how it is turned, from the layout file
	 * @param paper what the models around it fade into the paper with
	 */
	constructor(
		geometry: BufferGeometry,
		phone: { at: number[]; turn: number },
		label: string,
		paper: PaperUniforms
	) {
		const a = -phone.turn * DEG;
		const right = new Vector2(Math.cos(a), Math.sin(a));
		const down = new Vector2(-right.y, right.x);
		// The size of the glass along its own axes, whatever texture coordinates it came with.
		const p = geometry.getAttribute('position');
		const v = new Vector2();
		let [l, r, t, b] = [Infinity, -Infinity, Infinity, -Infinity];
		for (let i = 0; i < p.count; i++) {
			v.set(p.getX(i), p.getZ(i));
			[l, r] = [Math.min(l, v.dot(right)), Math.max(r, v.dot(right))];
			[t, b] = [Math.min(t, v.dot(down)), Math.max(b, v.dot(down))];
		}
		this.#picture = paint(label);
		const material = new ShaderMaterial({
			// It lies in the glass of the model.
			polygonOffset: true,
			polygonOffsetFactor: -2,
			polygonOffsetUnits: -16,
			uniforms: {
				...paper,
				uPicture: { value: this.#picture },
				uMobile: { value: 0 },
				uRight: { value: new Vector3(right.x, right.y, 0).divideScalar(r - l) },
				uDown: { value: new Vector3(down.x, down.y, 0).divideScalar(b - t) },
				uCorner: { value: new Vector2(l / (r - l), t / (b - t)) },
				uGlass: { value: color('ink').set('#1d2125') },
				uInk: { value: color('paper') }
			},
			vertexShader: /* glsl */ `
				uniform vec3 uRight, uDown;
				uniform vec2 uCorner;
				varying vec2 vUv;
				varying vec3 vView;
				varying vec3 vNormal, vPlace;
				void main() {
					vPlace = position;
					vUv = vec2(dot(position.xz, uRight.xy) - uCorner.x, 1.0 - dot(position.xz, uDown.xy) + uCorner.y);
					vec4 p = modelViewMatrix * vec4(position, 1.0);
					vView = p.xyz;
					vNormal = normalMatrix * normal;
					gl_Position = projectionMatrix * p;
				}`,
			fragmentShader: /* glsl */ `
				uniform sampler2D uPicture;
				uniform float uMobile;
				uniform vec3 uGlass, uInk;
				varying vec2 vUv;
				varying vec3 vView;
				varying vec3 vNormal, vPlace;
				${PAPER}
				void main() {
					vec3 layers = texture2D(uPicture, vUv).rgb;
					float wifi = 1.0 - smoothstep(0.0, 0.42, uMobile);
					float mobile = smoothstep(0.58, 1.0, uMobile);
					float ink = max(layers.r, max(layers.g * wifi, layers.b * mobile));
					// A trace of the sky on the glass.
					float sheen = pow(1.0 - abs(dot(normalize(vNormal), normalize(vView))), 3.0);
					vec3 c = mix(uGlass + sheen * 0.16, uInk, ink * 0.94);
					gl_FragColor = vec4(mix(c, uPaper, inPaper()), 1.0);
					#include <colorspace_fragment>
				}`
		});
		this.mesh = new Mesh(geometry, material);
		this.mesh.visible = false;
	}

	/** @param mobile 0 Wi-Fi, 1 the mobile network */
	update(mobile: number): void {
		this.mesh.material.uniforms.uMobile!.value = mobile;
	}

	dispose(): void {
		this.mesh.removeFromParent();
		this.#picture.dispose();
		this.mesh.material.dispose();
	}
}

/** Red: always there. Green: Wi-Fi. Blue: the mobile network. */
function paint(label: string): CanvasTexture {
	const canvas = document.createElement('canvas');
	canvas.width = WIDTH;
	canvas.height = HEIGHT;
	const c = canvas.getContext('2d')!;
	c.globalCompositeOperation = 'lighter';
	c.fillStyle = '#000';
	c.fillRect(0, 0, WIDTH, HEIGHT);
	c.lineCap = 'round';

	/** Four bars, growing to the right, standing on a line. */
	const bars = (x: number, base: number, size: number, ink: string) => {
		c.fillStyle = ink;
		for (let i = 0; i < 4; i++) {
			const h = size * (0.34 + 0.22 * i);
			c.beginPath();
			c.roundRect(x + i * size * 0.3, base - h, size * 0.19, h, size * 0.05);
			c.fill();
		}
	};
	const waves = (x: number, base: number, size: number, ink: string) => {
		c.strokeStyle = c.fillStyle = ink;
		c.lineWidth = size * 0.115;
		for (const r of [0.36, 0.63, 0.9]) {
			c.beginPath();
			c.arc(x, base, r * size, -Math.PI * 0.75, -Math.PI * 0.25);
			c.stroke();
		}
		c.beginPath();
		c.arc(x, base - size * 0.05, size * 0.1, 0, 7);
		c.fill();
	};
	const font = canvasFont('label');
	const word = (x: number, base: number, size: number, ink: string, align: CanvasTextAlign) => {
		c.fillStyle = ink;
		c.textAlign = align;
		c.font = font(size);
		c.fillText(label, x, base);
	};
	const ALWAYS = 'rgb(235,0,0)';
	const DIM = 'rgb(70,0,0)';
	const WIFI = 'rgb(0,255,0)';
	const MOBILE = 'rgb(0,0,255)';
	// The line at the top, as small as it would be.
	bars(WIDTH - 132, 62, 24, ALWAYS);
	waves(WIDTH - 78, 62, 25, WIFI);
	word(WIDTH - 92, 62, 25, MOBILE, 'left');
	c.strokeStyle = ALWAYS;
	c.lineWidth = 2.5;
	c.beginPath();
	c.roundRect(WIDTH - 50, 43, 28, 17, 5);
	c.stroke();
	c.fillStyle = ALWAYS;
	c.fillRect(WIDTH - 46, 47, 15, 9);
	// The same again in the middle, large enough for the story.
	c.strokeStyle = DIM;
	c.lineWidth = 3;
	c.beginPath();
	c.arc(WIDTH / 2, HEIGHT * 0.43, 122, 0, 7);
	c.stroke();
	waves(WIDTH / 2, HEIGHT * 0.43 + 44, 86, WIFI);
	word(WIDTH / 2, HEIGHT * 0.43 + 36, 104, MOBILE, 'center');
	bars(WIDTH / 2 - 33, HEIGHT * 0.43 + 208, 58, ALWAYS);
	c.fillStyle = DIM;
	c.beginPath();
	c.roundRect(WIDTH / 2 - 66, HEIGHT - 34, 132, 8, 4);
	c.fill();

	const texture = new CanvasTexture(canvas);
	texture.minFilter = LinearMipmapLinearFilter;
	texture.magFilter = LinearFilter;
	texture.anisotropy = 8;
	return texture;
}
