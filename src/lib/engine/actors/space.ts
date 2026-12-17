/**
 * What surrounds the Earth when the paper has turned into night: the colour of the sky, the Sun as a
 * direction, and, if a scene asks for them, the bright stars at their true places.
 *
 * The stars are no decoration. They keep still while the Earth turns, so they show from where one
 * looks: among the stars they rest and the Earth turns, on the Earth they move. Where every point in
 * the picture is said to be a satellite they must be off, and they are unless asked for.
 */
import {
	AdditiveBlending,
	BufferAttribute,
	BufferGeometry,
	Color,
	Matrix3,
	Points,
	type Scene,
	ShaderMaterial,
	Vector3
} from 'three';
import { siderealAngle } from '../../space/frames';
import { geoToUnit, saturate, smoothstep } from '../../world/math';
import { type Daylight, skyColor, sunDirection } from '../shaders/space';
import type { View } from '../view';

export interface Sky {
	/** 0 paper, 1 dark space. */
	night: number;
	/** The clock of the part: simulated seconds after `epoch`. */
	clock: number;
	/** Light for the dark side, 0 to 1, see `Daylight`. */
	fill?: number;
	/** The bright stars, 0 to 1. */
	stars?: number;
}

export class Heavens {
	/** For everything that the Sun shines on. Always the same object. */
	readonly light: Daylight = { night: 0, fill: 0, sun: new Vector3(1, 0, 0) };
	/** The colour behind everything, to clear the picture with. */
	readonly background = new Color();
	readonly #stars: Points<BufferGeometry, ShaderMaterial>;

	/** @param epoch milliseconds since 1970 at which the clock is 0: that of the catalogue, as soon as it is known */
	constructor(
		scene: Scene,
		public epoch = 0
	) {
		skyColor(0, this.background);
		this.#stars = new Points(
			starGeometry(),
			new ShaderMaterial({
				// Not called transparent, so that three.js draws it with the solid things: before the Earth.
				transparent: false,
				depthTest: false,
				depthWrite: false,
				blending: AdditiveBlending,
				uniforms: { uTurn: { value: new Matrix3() }, uStrength: { value: 0 }, uDpr: { value: 1 } },
				vertexShader: /* glsl */ `
					attribute float aFlux;
					uniform mat3 uTurn;
					uniform float uStrength, uDpr;
					varying float vRadius, vLight;
					void main() {
						// Light is the area of the disc times its brightness: true between any two stars.
						// Weaker stars are smaller, not grey: a large grey disc is no star.
						float light = aFlux * uDpr * uDpr * uStrength;
						vRadius = max(sqrt(light / 3.14159), 0.55 * uDpr);
						vLight = min(light / (3.14159 * vRadius * vRadius), 1.0);
						gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * (uTurn * position), 1.0);
						gl_Position.z = 0.0;
						gl_PointSize = 2.0 * vRadius + 2.0;
					}`,
				fragmentShader: /* glsl */ `
					varying float vRadius, vLight;
					void main() {
						float d = length(gl_PointCoord - 0.5) * (2.0 * vRadius + 2.0);
						float a = clamp(vRadius + 0.5 - d, 0.0, 1.0) * vLight;
						if (a < 0.002) discard;
						gl_FragColor = vec4(vec3(1.0, 0.985, 0.96) * a, 1.0);
						#include <colorspace_fragment>
					}`
			})
		);
		this.#stars.frustumCulled = false;
		// Before the Earth and the Moon, which are drawn over them.
		this.#stars.renderOrder = -100;
		this.#stars.visible = false;
		scene.add(this.#stars);
	}

	/** Call first: the Earth, the Moon and the satellites take `light`, the stage takes `background`. */
	update(view: View, { night, clock, fill = 0, stars = 0 }: Sky): void {
		this.light.night = saturate(night);
		this.light.fill = saturate(fill);
		const now = this.epoch / 1000 + clock;
		sunDirection(now, this.light.sun);
		skyColor(night, this.background);
		const strength = stars * smoothstep(0.6, 1, night);
		this.#stars.visible = strength > 0.002;
		if (!this.#stars.visible) return;
		const turn = siderealAngle(now);
		const [c, s] = [Math.cos(turn), Math.sin(turn)];
		const u = this.#stars.material.uniforms;
		u.uTurn!.value.set(c, 0, -s, 0, 1, 0, s, 0, c);
		u.uStrength!.value = strength;
		u.uDpr!.value = view.dpr;
	}

	dispose(): void {
		this.#stars.removeFromParent();
		this.#stars.geometry.dispose();
		this.#stars.material.dispose();
	}
}

/** CSS pixels of full light that a star of magnitude 0 fills. */
const ZERO_MAGNITUDE = 5.5;

function starGeometry(): BufferGeometry {
	const bytes = Uint8Array.from(atob(STARS.replace(/\s/g, '')), (c) => c.charCodeAt(0));
	const count = bytes.length / 5;
	const data = new DataView(bytes.buffer);
	const position = new Float32Array(count * 3);
	const flux = new Float32Array(count);
	const v = new Vector3();
	for (let i = 0; i < count; i++) {
		const right = data.getUint16(i * 5) / 100;
		const declination = data.getUint16(i * 5 + 2) / 100 - 90;
		const magnitude = data.getUint8(i * 5 + 4) * 0.03 - 2;
		// In axes that keep still: x towards the March equinox, y north. Right ascension counts eastwards.
		geoToUnit(declination, right, v).toArray(position, i * 3);
		flux[i] = ZERO_MAGNITUDE * 10 ** (-0.4 * magnitude);
	}
	const geometry = new BufferGeometry();
	geometry.setAttribute('position', new BufferAttribute(position, 3));
	geometry.setAttribute('aFlux', new BufferAttribute(flux, 1));
	return geometry;
}

/**
 * The stars of magnitude 4.5 and brighter, five bytes each, high byte first: right ascension and
 * declination plus 90° in hundredths of a degree, for December 2026, and the visual magnitude plus 2 in
 * steps of 0.03. Of stars closer together than 0.05° only the brightest.
 * From the HYG database 4.4 by David Nash (codeberg.org/astronexus/hyg), which combines Hipparcos, the
 * Yale Bright Star Catalog and Gliese: CC BY-SA 4.0, so this list is under the same licence.
 */
const STARS = `
J68cnRMljg6RLlOvKppBVhsLWUJtKjJRRB8fNSNFHtgf90ks/iUsUAmkDNpSItQmDVJSmAuGV3RqJqZcSQ8Kc1wbGSmgYE7FHr5jYMkYz2Yt
my4UaYauF6RqSyELyGx5UzTibDuNJ8dwKPwX03UskC+Xd0mBDMp4ZxIUqHkf5CWleSAILld6Ng4H4Xog+CKxe4HgEN18IWkiZ30v4xCifUu0
OPV9FCU2q35sARW7fkD6Ozl/KfEY1IBQ6zZegDEhC+CBZ3ESW4EjTjS3gmLJCC2CJv4pjYMzUA2/g3fmDQeDEkpGEoQlfRwjhTePH7qFDJEs
X4Y8sCrbhgRjHDCHbwcY5odS1xTmhwD1LpSIBvUxIIgiFh9iiFb6QBWIhToQ5ohnJSgOiBKMMzKIDEMzvolFYSjKigWzOu6KSoQP+YwvUROA
jDZ5C/WMW2Qtj401nRImjU6dOI+Nd3Qy6o0EGzlMjWkzN0WNII8jDI4BCTpSj1A8DjiPXfAaSo9i0hW+j1ZNEJqPVasSpZBAyjkgkVaKLbCR
f34nEJJn8RPokgKyErCTRdk4EpNkxh0AlIdDLi+UK3kXsJR87DumlDb6DZ+Vec4wd5WHXSknlhHwJMuXYYYfApdRwxCimEH4Kx6YXm8bZJgg
nBw0mUdED0mZR/4cP5lvwBeAmVmyH3SaXFglopoLVytWmyFEFdqbI08xsZtJzxn1mwiOOr2bUaMqS5xX7BJEnB0tMCGcP0YPzJxKGwgYnGbL
FJWdKsgUpZ1rsBeDnXP5J1SdX0ohsJ5gITspnj7iCfKeSoQiiJ4g4yDbnk5VFMOeVyUc2Z5n/CTwnx4xIS+fYNErh59lKSjEn0fvDCagZqQ3
lKBbgBMLoCArGw6gYeIve6ACnQUJoWFrGB2hbF0ZPKEBbikloS+5GaKhXYMKWaEXCC+koWZNDXWhZuwPq6EWXyybokyEJ2Gif8kc6KILrgso
onPNNNCiJY8r8qJZ/QhKooLkC6yiEYITdKNwcBr2oyvPJl+jS+gyEaNdzBjtoxdoMtGjX/sZIqN+RCEHoxI9OBmkOWYJsKSFOy8EpCgZD1+l
SV4cpqWBmyMVpRdeHemmISErbKY5XCxlpmo1F0amTioaDaZocRN7pm/6KJemDM8w36dBizR7p1nqPy6nYv8UR6eAeRScpxX1NdunJT4XaKcp
bBnVp0dwGkOnHa40SqhK/wh+qFVFMhOocm8uGqh3Yx1rqCecLPapPO4zUKlwjj2bqWteFM2qNG0lcKo/khzGqkQSCnuqeQoQuKoiXhUwqzTX
NeKrY7INRatlMCzZq1f7EqurNvMwjKs33QzVrGUsMYasJu0SRqw4HzdMrGR6PNCsbhcYoKweHjNHrVZmCbutHHIl5a0d8RpurWOCJs6taKgU
r618bC8Croq4QYquWicTPq5friFMrmuwIgiufeE+xK4n5Arzr3ZtIt6vK/QSOK9Szhivr1hxGT2vb1Mv8a8WJwYwrwP7L0WwZewZYrCGYh0I
sB6uHNawO/8Hv7BaYjonsBrQDa2xPdELArEkxSvysWZQDSCxBpIQ97ESQTJesUfzOWCxZPwSQbFphR9XsXAsGF2xGOEKx7JB+ykgsi3xGWuy
C108FLIf0iI7sie6KC+yMgw617Jx8yRls1pJEaqzM5UloLNPsiLfsyDgJwu0PFoLJbRL4CRttIIPOfG0GmMpYbQIvhJKtBemKBC0USoS0rRZ
SA7EtHmqO1q0hRYncbQLMi7DtV3wFCG1aEAt+7V50AlWtTXgDBS1PF8sQLVwFCFEtTxsM962BPM5zLYG1B88ti6hDm62WYMwIrYQFiR3tlEt
EoO2O3Qpp7diCDJXtwpKHPy3KUoYOrdCZjAHt1guMuW3bEwRNbeFzg8rtygfFnK3KyMrubeF2j0St3UvKs24hess0rgV7h9guDjlJvm4OmEN
yrhudTA0uG9DGu24ggklobgaYyqsuDChJra4Q88Wp7lc4CHJuWduHSO5GUkV+7kiAB1fuVQZER65a3k/k7l2SQlWuQIIH8W5DW0PFblCeR1T
uWMKFEq5LYQsqbo1RDWJulVBLvm6WjAU9Loq7ymZuncZHkq6Cbs2NLofJSB+uiHAGmS6RYojybpIiwuBughWIAS7KHwwabsy4w5yuzfWE027
W6sYIrtm4wtyuxDBLdm7FCUmuLs7wh5Hu0yTBye7aFYJ37sJEyk0uxaJLJW7LYcUTLtjRBKYu4cTM7+7RQkJCLx4+ijlvBmFKUm8OAQ7vrxc
hikmvGpSD5e8g9sjNLxauC59vVvUF369Uog8Qb16vgxdvRyUJV29Mz0WKL10EypsvYfUGvG9A8I4RL4LbA8Mvh25Mze+OToKsb5FFzXDvn8b
HLK+E5oasr5pWi6VvoiUJH++HN8kIL4i7R2fvi41E0e+XPwk4L5qUCblvnTcJbC+FOwff78WHiycvyNUOFy/e6A0XL8UYCb/v1auI9q/aOI5
X79/YQT5v4YuIEC/CwQfLL9gAiqdv3yZMhC/NTsQt8BoayQ2wCCbCsHAImwbAcAmGSBnwG/xGq7Ackw3Y8CEEjbawBDdOQnAFiwz0sAZ1CoI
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
`;
