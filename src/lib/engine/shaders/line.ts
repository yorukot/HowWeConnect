/** Expands a segment into a ribbon of constant width on screen, clipped at the near plane. */
export const RIBBON = /* glsl */ `
uniform vec2 uViewport;
vec4 ribbon(vec4 a, vec4 b, float along, float side, float widthPx, out float edge) {
	float nearZ = 1e-5;
	if (a.w < nearZ && b.w >= nearZ) a = mix(a, b, (nearZ - a.w) / (b.w - a.w));
	else if (b.w < nearZ && a.w >= nearZ) b = mix(b, a, (nearZ - b.w) / (a.w - b.w));
	vec2 pa = a.xy / a.w * uViewport, pb = b.xy / b.w * uViewport;
	vec2 dir = pb - pa;
	float len = length(dir);
	dir = len > 1e-6 ? dir / len : vec2(1.0, 0.0);
	vec2 normal = vec2(-dir.y, dir.x);
	float w = widthPx + 1.0;                    // one pixel of feather
	vec4 p = along < 0.5 ? a : b;
	p.xy += (normal * side * w + dir * (along - 0.5) * 0.6) / uViewport * p.w;
	edge = side * w;
	return p;
}
float coverage(float edge, float widthPx) {
	return clamp((widthPx + 1.0 - abs(edge)) * 0.5 + 0.5 * step(abs(edge), widthPx - 1.0), 0.0, 1.0);
}
`;

/** Analytic test against a unit sphere at the origin; `cam` and `p` share its units. */
export const BEHIND_GLOBE = /* glsl */ `
float behindGlobe(vec3 p, vec3 cam) {
	vec3 v = p - cam;
	float a = dot(v, v), b = dot(cam, v), c = dot(cam, cam) - 0.9995;
	float disc = b * b - a * c;
	if (disc <= 0.0 || b >= 0.0) return 0.0;
	return (-b - sqrt(disc)) / a < 1.0 ? 1.0 : 0.0;
}
`;

/**
 * Places a point of a cable while all cables go round the equator (src/lib/ocean/winding.ts):
 * on the ground, risen and simpler, in flight, or laid. Everything follows from \`uWound\`.
 */
export const WINDING = /* glsl */ `
uniform float uWound, uFlight, uRise, uStart, uPitch, uMiddle, uHeight;
vec3 onLoops(float run) {
	float lon = uStart + 6.283185307 * fract(run);
	float lat = (run - uMiddle) * uPitch;
	return vec3(cos(lat) * cos(lon), sin(lat), -cos(lat) * sin(lon));
}
/** \`laid\` is 0 in its place and 1 on the loops. */
vec3 placed(vec3 geo, vec3 simple, float run, float arrival, out float laid) {
	laid = 0.0;
	if (uWound <= 0.0 || run < 0.0) return geo;
	float up = smoothstep(0.0, uRise, uWound);
	float p = clamp(1.0 + (uWound - arrival) / uFlight, 0.0, 1.0);
	laid = p * p * p * (p * (p * 6.0 - 15.0) + 10.0);
	vec3 from = normalize(mix(geo, normalize(simple), up));
	vec3 to = onLoops(run);
	float w = acos(clamp(dot(from, to), -0.99995, 0.99995));
	vec3 dir = (from * sin((1.0 - laid) * w) + to * sin(laid * w)) / sin(w);
	float arc = sin(3.14159265 * laid) * min(w, 1.2);
	return normalize(dir) * (1.0 + uHeight * (up * (1.0 - laid) + 0.16 * laid + 2.2 * arc));
}
`;

/**
 * A piece of cable as "Beneath the ocean" draws it. Packed by src/lib/ocean/atlas.ts.
 * \`uShown\` is how far lines have grown: 2.5 is groups 0 and 1, and the third half grown.
 */
export const COURSE_VERTEX = /* glsl */ `
attribute vec3 aA, aB;
attribute vec4 aSmoothA, aSmoothB;
attribute vec4 aGrow, aWind, aInfo;
uniform vec2 uWidths, uTones;
uniform float uShown, uFull, uYield, uOpen, uBeyond;
varying vec3 vP;
varying float vEdge, vArrival, vRun, vShown, vWidth, vTone, vBroken;
${RIBBON}
${WINDING}
void main() {
	float end = position.x;
	float laidA, laidB;
	vec3 pa = placed(aA, aSmoothA.xyz, aWind.x, aWind.z, laidA);
	vec3 pb = placed(aB, aSmoothB.xyz, aWind.y, aWind.w, laidB);
	vec4 a = projectionMatrix * modelViewMatrix * vec4(pa, 1.0);
	vec4 b = projectionMatrix * modelViewMatrix * vec4(pb, 1.0);
	vP = mix(pa, pb, end);
	vArrival = mix(aGrow.x, aGrow.y, end);
	vRun = mix(aGrow.z, aGrow.w, end);
	float since = uShown - aInfo.y;
	vShown = clamp(since, 0.0, 1.0);
	// Lines stand out while they grow. Round the equator all are alike, and those that still
	// wait for their turn step back behind them.
	float laid = mix(laidA, laidB, end);
	// A line that is laid to show a length has no gaps: which kilometers are missing nobody says.
	vBroken = aInfo.z * (1.0 - laid);
	float fresh = (1.0 - smoothstep(0.7, 1.0, since)) * step(0.001, since);
	float weight = mix(aInfo.x / 255.0, 0.62, laid);
	float stand = fresh * 0.6;
	vWidth = mix(uWidths.x, uWidths.y, weight) * (1.0 + 0.45 * stand);
	vTone = mix(mix(uTones.x, uTones.y, weight), 1.0, stand);
	// The published total is a lower bound, so its line has an open end: it goes on.
	vTone *= 1.0 - uOpen * laid * smoothstep(-0.055, 0.0, mix(aWind.x, aWind.y, end) - 2.0 * uMiddle);
	vTone *= 1.0 - uYield * (1.0 - laid) * smoothstep(0.0, uRise, uWound);
	// Of one system on its own, what goes beyond the first trip stands out.
	float beyond = laid * step(1.0, 0.5 * (aWind.x + aWind.y));
	vWidth *= 1.0 + 0.7 * uBeyond * beyond;
	vTone *= 1.0 - 0.3 * uBeyond * (laid - beyond);
	if (uWound > 0.0 && aWind.x < 0.0) vTone *= 1.0 - smoothstep(0.0, uRise, uWound);
	gl_Position = ribbon(a, b, end, position.y, max(vWidth, uFull), vEdge);
	if (vShown <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;

/**
 * Printed (\`uPrint\` 1) the result is the darker of line and ground, as with one ink: where lines
 * cross or run together the tone stays the same. Otherwise lines lie over each other.
 */
export const COURSE_FRAGMENT = /* glsl */ `
varying vec3 vP;
varying float vEdge, vArrival, vRun, vShown, vWidth, vTone, vBroken;
uniform vec3 uCam, uColor, uBlue, uPaper;
uniform float uPrint, uOpacity, uCasing, uDash, uPulse, uGlow, uTail, uDot;
${BEHIND_GLOBE}
${RIBBON.slice(RIBBON.indexOf('float coverage'))}
void main() {
	float height = length(vP);
	if (behindGlobe(vP * max(1.0, 1.0004 / height), uCam) > 0.5) discard;
	vec3 n = vP / height;
	float limb = smoothstep(0.02, 0.26, dot(n, normalize(uCam - vP)));
	// One pixel, measured along the line.
	float pixel = max(length(vec2(dFdx(vArrival), dFdy(vArrival))), 1e-9);
	float a = coverage(vEdge, vWidth) * vTone;
	if (vShown < 1.0) a *= clamp((vShown - vArrival) / pixel + 0.5, 0.0, 1.0);
	if (vBroken > 0.01) {
		float f = abs(fract(vRun / uDash) - 0.5);
		float soft = max(length(vec2(dFdx(vRun), dFdy(vRun))) / uDash, 1e-5);
		a *= mix(1.0, clamp((0.29 - f) / soft + 0.5, 0.0, 1.0), vBroken);
	}
	vec3 color = uColor;
	float casing = 0.0;
	if (uCasing > 0.0) casing = coverage(vEdge, vWidth + uCasing) * 0.85 * step(vArrival, vShown);
	if (uGlow > 0.0) {
		// The pulse: a round head, and a streak behind it that grows thin.
		float behind = uPulse - vArrival;
		float from = behind / pixel;
		float fade = clamp(1.0 - behind / uTail, 0.0, 1.0) * clamp(from + 0.5, 0.0, 1.0);
		float streak = coverage(vEdge, mix(vWidth, uDot * 1.1, fade * fade)) * fade;
		float dot_ = 1.0 - smoothstep(uDot - 0.7, uDot + 0.7, length(vec2(from, vEdge * 0.5)));
		float ring = 1.0 - smoothstep(uDot + 0.7, uDot + 2.1, length(vec2(from, vEdge * 0.5)));
		a = mix(a, a * 0.42, uGlow);
		float light = max(streak, dot_) * uGlow;
		casing = max(casing * (1.0 - uGlow), ring * uGlow);
		color = mix(color, uBlue, light);
		a = max(a, light);
	}
	float all = max(a, casing);
	if (all * limb < 0.004) discard;
	gl_FragColor = vec4(mix(uPaper, color, all > 0.0 ? a / all : 1.0), all * limb * uOpacity);
	#include <colorspace_fragment>
	if (uPrint > 0.5) {
		// Compared with the ground, which is about this light: from white, faint tones would be lost.
		float ground = mix(1.0, 0.85, smoothstep(0.0, 0.16, gl_FragColor.a));
		gl_FragColor = vec4(mix(vec3(ground), gl_FragColor.rgb, gl_FragColor.a), 1.0);
	}
}`;
