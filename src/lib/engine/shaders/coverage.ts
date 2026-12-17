/**
 * Which ground is in view of a satellite, and the fine lines and points of that scene.
 *
 * The area that sees a satellite is worked out for every pixel from the position of the satellite
 * and the half angle of its footprint (`footprintAngle` in src/lib/space/visibility.ts), so its edge
 * is exact from any distance and the same at every quality. Only the question which satellites a pixel
 * has to ask is answered beforehand, for cells of five degrees, and only now and then.
 *
 * Positions are in units of the radius of the Earth.
 */
import { BEHIND_GLOBE, RIBBON } from './line';

/** Cells of the table: around the Earth, and from pole to pole. */
export const COLUMNS = 72;
export const ROWS = 36;
/** Satellites that one cell can name. */
export const SLOTS = 31;
/** Satellites in one row of their texture. */
export const PER_ROW = 64;
/** Satellites that stand out: those that serve the chosen place. */
export const CHOSEN = 6;

const COVERAGE = RIBBON.slice(RIBBON.indexOf('float coverage'));

/** Positions by number, and the few that stand out. */
const SATELLITES = /* glsl */ `
uniform highp sampler2D uSatellites;
uniform vec4 uChosen[${CHOSEN}];        // number, size as a craft, strength of its outline and of its ground
vec4 satellite(int i) {
	return texelFetch(uSatellites, ivec2(i % ${PER_ROW}, i / ${PER_ROW}), 0);
}
`;

export const GROUND_VERTEX = /* glsl */ `
varying vec3 vP;
void main() {
	vP = position;
	gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

export const GROUND_FRAGMENT = /* glsl */ `
precision highp usampler2D;
uniform usampler2D uTable;
uniform vec3 uCam, uOne, uTwo, uLine;
uniform vec4 uTones;                    // one in view, two or more, the edge, the outline of a chosen one
uniform float uFoot, uOpacity, uPixel, uHeld, uVeil;
uniform vec3 uCasing;
varying vec3 vP;
${SATELLITES}

/** Angle from the edge of a footprint, positive inside, and the same in pixels. */
vec2 within(vec3 n, vec3 dx, vec3 dy, vec3 s) {
	vec3 to = s - n;
	float angle = 2.0 * asin(min(1.0, length(to) * 0.5));
	vec3 along = to - n * dot(to, n);
	along /= max(length(along), 1e-9);
	float inside = uFoot - angle;
	return vec2(inside, inside / max(length(vec2(dot(along, dx), dot(along, dy))), 1e-9));
}

void main() {
	// The point of the sphere itself, not of the flat triangle that stands for it.
	vec3 ray = normalize(vP - uCam);
	float b = dot(uCam, ray);
	float disc = b * b - dot(uCam, uCam) + 1.0;
	if (disc <= 0.0) discard;
	vec3 n = normalize(uCam + ray * (-b - sqrt(disc)));
	vec3 dx = dFdx(n), dy = dFdy(n);

	vec2 at = vec2(atan(-n.z, n.x) / 6.283185307 + 0.5, asin(clamp(n.y, -1.0, 1.0)) / 3.141592654 + 0.5);
	ivec2 cell = clamp(ivec2(at * vec2(${COLUMNS}.0, ${ROWS}.0)), ivec2(0), ivec2(${COLUMNS - 1}, ${ROWS - 1}));
	int first = cell.x * ${SLOTS + 1};
	uint head = texelFetch(uTable, ivec2(first, cell.y), 0).r;
	float count = float(head & 3u);
	int open = int(head >> 2);
	float edge = 0.0, own = 0.0;
	for (int i = 1; i <= ${SLOTS}; i++) {
		if (i > open) break;
		vec4 s = satellite(int(texelFetch(uTable, ivec2(first + i, cell.y), 0).r));
		float px = within(n, dx, dy, s.xyz).y;
		float inside = clamp(px + 0.5, 0.0, 1.0) * s.w;
		count += inside;
		float line = (1.0 - smoothstep(uPixel * 0.5, uPixel * 0.5 + 1.0, abs(px))) * s.w;
		if (line > edge) { edge = line; own = inside; }
	}
	// Only the outer edge of all together is a line.
	edge *= clamp(1.0 - (count - own), 0.0, 1.0) * uTones.z;
	float one = min(count, 1.0), more = clamp(count - 1.0, 0.0, 1.0);

	float ring = 0.0, held = 0.0;
	for (int i = 0; i < ${CHOSEN}; i++) {
		if (uChosen[i].z + uChosen[i].w <= 0.0) continue;
		float px = within(n, dx, dy, satellite(int(uChosen[i].x)).xyz).y;
		ring = max(ring, (1.0 - smoothstep(uPixel * 0.6, uPixel * 0.6 + 1.0, abs(px))) * uChosen[i].z);
		held = max(held, clamp(px + 0.5, 0.0, 1.0) * uChosen[i].w);
	}
	float line = max(edge, ring * uTones.w);
	float tone = max(mix(one * uTones.x, uTones.y, more), held * uHeld);
	float a = max(tone, line);
	if (a + uVeil < 0.002) discard;
	// Towards the limb the air takes it away, as it does the ground.
	float rim = pow(1.0 - clamp(dot(n, -ray), 0.0, 1.0), 3.2);
	vec3 color = mix(mix(uOne, uTwo, more), uLine, clamp(line / max(a, 1e-4), 0.0, 1.0));
	a *= (1.0 - 0.8 * rim) * uOpacity;
	// A veil under the tone, which quietens the ground where people are the subject.
	float veil = uVeil * (1.0 - rim);
	float all = a + veil * (1.0 - a);
	gl_FragColor = vec4(mix(uCasing, color, a / max(all, 1e-4)), all);
	#include <colorspace_fragment>
}`;

/** One satellite: a point, or the outline of a small craft lying level above the ground. */
export const CRAFT_VERTEX = /* glsl */ `
attribute vec3 aPole;
uniform vec2 uViewport, uTurn;          // turn of the Earth since time 0: cosine and sine
uniform vec3 uCam, uRight, uUp, uCity;
uniform float uRadius, uPoint, uCraft, uPerPixel, uOpacity;
varying vec2 vAt;
varying float vCraft, vAlpha, vSize;
${SATELLITES}
${BEHIND_GLOBE}
void main() {
	vec4 s = satellite(gl_InstanceID);
	vec3 p = s.xyz * uRadius;
	vCraft = 0.0;
	float serves = 0.0;
	for (int i = 0; i < ${CHOSEN}; i++)
		if (int(uChosen[i].x) == gl_InstanceID) {
			vCraft = max(vCraft, uChosen[i].y);
			serves = max(serves, uChosen[i].w);
		}
	vec3 pole = vec3(aPole.x * uTurn.x - aPole.z * uTurn.y, aPole.y, aPole.z * uTurn.x + aPole.x * uTurn.y);
	vec3 ahead = cross(pole, s.xyz);
	float away = distance(p, uCam);
	// The far half of the shell, seen past the edge of the Earth, steps back.
	float far = smoothstep(0.1, -0.25, dot(s.xyz, normalize(uCam - p)));
	vAlpha = s.w * uOpacity * (1.0 - behindGlobe(p, uCam)) * (1.0 - 0.6 * far);
	vSize = mix(uPoint, uCraft, vCraft);
	float unit = uPerPixel * away * (vSize * 0.5 + 1.5);
	vAt = position.xy * (vSize * 0.5 + 1.5);
	vec3 level = pole * position.x + ahead * position.y;
	vec3 facing = uRight * position.x + uUp * position.y;
	// One that serves the city turns square to its beam, which is as wide as the craft.
	vec4 a = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
	vec4 b = projectionMatrix * modelViewMatrix * vec4(uCity, 1.0);
	vec2 axis = (b.xy / b.w - a.xy / a.w) * uViewport;
	axis /= max(length(axis), 1e-6);
	vec2 turned = vec2(-axis.y, axis.x) * position.x + axis * position.y * 0.8;
	vec3 square = uRight * turned.x + uUp * turned.y;
	p += mix(facing, mix(level, square, step(0.001, serves)), step(0.001, vCraft)) * unit;
	gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
	if (vAlpha < 0.004) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;

export const CRAFT_FRAGMENT = /* glsl */ `
uniform vec3 uBody, uCasing;
varying vec2 vAt;
varying float vCraft, vAlpha, vSize;
float box(vec2 p, vec2 half_) {
	vec2 d = abs(p) - half_;
	return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}
void main() {
	float d = length(vAt) - vSize * 0.5;
	if (vCraft > 0.001) {
		float r = vSize * 0.5;
		float craft = box(vAt, vec2(0.17, 0.27) * r);
		craft = min(craft, box(vec2(abs(vAt.x) - 0.62 * r, vAt.y), vec2(0.36, 0.21) * r));
		craft = min(craft, box(vAt, vec2(0.6 * r, max(0.03 * r, 0.4))));
		d = mix(length(vAt) - r * 0.3, craft, smoothstep(0.0, 0.5, vCraft));
	}
	float soft = max(fwidth(d), 0.6);
	float fill = clamp(0.5 - d / soft, 0.0, 1.0);
	float casing = clamp(1.4 - d / soft, 0.0, 1.0);
	if (casing < 0.01) discard;
	gl_FragColor = vec4(mix(uCasing, uBody, fill), max(fill, casing * 0.75) * vAlpha);
	#include <colorspace_fragment>
}`;

/** Orbits, as far as satellites have been put into them. */
export const ORBITS = 8;
export const ORBIT_VERTEX = /* glsl */ `
attribute vec3 aPart;                   // which orbit, and from where to where along it
uniform vec3 uP[${ORBITS}], uQ[${ORBITS}];
uniform vec4 uArc[${ORBITS}];           // angle of its first satellite, share drawn, strength, direction
uniform float uRadius, uWidth;
varying vec3 vP;
varying float vEdge, vAlong, vStrength;
${RIBBON}
void main() {
	int i = int(aPart.x);
	vec4 arc = uArc[i];
	float from = min(aPart.y, arc.y), to = min(aPart.z, arc.y);
	float a = arc.x + arc.w * from * 6.283185307, b = arc.x + arc.w * to * 6.283185307;
	vec3 pa = (uP[i] * cos(a) + uQ[i] * sin(a)) * uRadius;
	vec3 pb = (uP[i] * cos(b) + uQ[i] * sin(b)) * uRadius;
	vP = mix(pa, pb, position.x);
	vAlong = arc.y - mix(from, to, position.x);
	vStrength = arc.z;
	gl_Position = ribbon(
		projectionMatrix * modelViewMatrix * vec4(pa, 1.0),
		projectionMatrix * modelViewMatrix * vec4(pb, 1.0), position.x, position.y, uWidth, vEdge);
	if (arc.z <= 0.0 || from >= to) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;

export const ORBIT_FRAGMENT = /* glsl */ `
uniform vec3 uCam, uColor;
uniform float uWidth;
varying vec3 vP;
varying float vEdge, vAlong, vStrength;
${BEHIND_GLOBE}
${COVERAGE}
void main() {
	if (behindGlobe(vP, uCam) > 0.5) discard;
	float far = smoothstep(0.1, -0.25, dot(normalize(vP), normalize(uCam - vP)));
	gl_FragColor = vec4(uColor, coverage(vEdge, uWidth) * vStrength * (1.0 - 0.6 * far));
	#include <colorspace_fragment>
}`;

/**
 * Straight lines from a satellite to people. Side by side at the satellite they are as wide as what it
 * has to give; each is as wide as what one person gets.
 */
export const SHARE_VERTEX = /* glsl */ `
attribute vec3 aHome;
attribute vec4 aShare;                  // satellite, place across the beam in pixels, width, strength
uniform vec3 uCity;
uniform float uRadius;
varying vec3 vP;
varying float vEdge, vWidth, vAlpha;
flat varying vec4 vEnd;                 // where the person is, in pixels, and the direction of the line
${SATELLITES}
${RIBBON}
void main() {
	vec3 from = satellite(int(aShare.x)).xyz * uRadius;
	vec4 a = projectionMatrix * modelViewMatrix * vec4(from, 1.0);
	vec4 b = projectionMatrix * modelViewMatrix * vec4(aHome, 1.0);
	vec4 c = projectionMatrix * modelViewMatrix * vec4(uCity, 1.0);
	vec2 axis = (c.xy / c.w - a.xy / a.w) * uViewport;
	axis /= max(length(axis), 1e-6);
	a.xy += vec2(-axis.y, axis.x) * aShare.y * 2.0 / uViewport * a.w;
	vP = mix(from, aHome, position.x);
	vWidth = max(aShare.z, 1.0);
	vAlpha = aShare.w * min(aShare.z, 1.0);
	vec2 begin = (a.xy / a.w * 0.5 + 0.5) * uViewport, end = (b.xy / b.w * 0.5 + 0.5) * uViewport;
	vec2 dir = (end - begin) / max(distance(begin, end), 1e-6);
	vEnd = vec4(end, dir);
	gl_Position = ribbon(a, b, position.x, position.y, vWidth, vEdge);
	// Beyond the person there is room for a round end.
	gl_Position.xy += dir * position.x * (vWidth * 0.5 + 1.0) * 2.0 / uViewport * gl_Position.w;
	if (vAlpha <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;

export const SHARE_FRAGMENT = /* glsl */ `
uniform vec3 uCam, uSignal;
uniform float uStroke;
varying vec3 vP;
varying float vEdge, vWidth, vAlpha;
flat varying vec4 vEnd;
${BEHIND_GLOBE}
${COVERAGE}
void main() {
	if (behindGlobe(vP, uCam) > 0.5) discard;
	vec2 from = gl_FragCoord.xy - vEnd.xy;
	float edge = dot(from, vEnd.zw) > 0.0 ? 2.0 * length(from) : abs(vEdge);
	float a = coverage(edge, vWidth);
	// A broad line is a band with a fine edge, so that the ground and the next one show through.
	float broad = smoothstep(2.5, 4.5, vWidth / uStroke);
	a *= 1.0 - 0.45 * broad * clamp((vWidth - 2.4 * uStroke - edge) * 0.5, 0.0, 1.0);
	gl_FragColor = vec4(uSignal, a * vAlpha);
	#include <colorspace_fragment>
}`;

/** People, and the chosen place: points of constant size on the ground. */
/** Built-up land: one square for each cell, as large as the part of it that is built up. */
export const TOWN_VERTEX = /* glsl */ `
attribute vec3 aMiddle;
attribute vec2 aTown;                   // how much is built up, how much of the tone is left
uniform vec3 uCam, uEast, uNorth;
uniform float uCell, uPixel, uStrength;
varying float vAlpha;
void main() {
	vec3 ray = uCam - aMiddle;
	float far = length(ray);
	// Where squares would be finer than the picture, their tone says it.
	float fine = 1.0 - smoothstep(1.2, 3.2, uCell / (far * uPixel));
	float size = uCell * mix(0.9 * sqrt(aTown.x), 1.0, fine);
	vAlpha = uStrength * aTown.y * mix(1.0, aTown.x * 0.9, fine) * smoothstep(0.0, 0.12, dot(aMiddle, ray / far));
	vec3 p = aMiddle + (uEast * position.x + uNorth * position.y) * 0.5 * size;
	gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;
export const TOWN_FRAGMENT = /* glsl */ `
uniform vec3 uColor;
varying float vAlpha;
void main() {
	gl_FragColor = vec4(uColor, vAlpha);
	#include <colorspace_fragment>
}`;

export const PERSON_VERTEX = /* glsl */ `
attribute vec3 aHome;
attribute vec2 aPerson;                 // there, and using the network
uniform vec2 uViewport;
uniform vec3 uCam;
uniform vec4 uMark;                     // size of a person at rest and in use, of the place and its ring
uniform float uPlace, uLinked, uPerson;
varying vec2 vAt;
varying float vActive, vAlpha, vRadius, vRing;
void main() {
	bool place = gl_InstanceID == 0;
	vActive = place ? uLinked : aPerson.y;
	vRadius = place ? uMark.z : mix(uMark.x, uMark.y, aPerson.y) * uPerson;
	vRing = place ? uMark.w : 0.0;
	float seen = dot(aHome, normalize(uCam - aHome));
	vAlpha = (place ? uPlace : aPerson.x) * smoothstep(0.0, 0.12, seen);
	float reach = max(vRadius, vRing) + 2.0;
	vAt = position.xy * reach;
	gl_Position = projectionMatrix * modelViewMatrix * vec4(aHome, 1.0);
	gl_Position.xy += vAt * 2.0 / uViewport * gl_Position.w;
	if (vAlpha <= 0.002) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;

export const PERSON_FRAGMENT = /* glsl */ `
uniform vec3 uBody, uCasing, uSignal;
uniform float uStroke, uQuiet;
varying vec2 vAt;
varying float vActive, vAlpha, vRadius, vRing;
void main() {
	float d = length(vAt);
	float fill = clamp(vRadius - d + 0.5, 0.0, 1.0);
	float casing = clamp(vRadius - d + 1.6, 0.0, 1.0) * step(0.001, vRing);
	float ring = vRing > 0.0 ? clamp(uStroke * 0.5 + 0.5 - abs(d - vRing + 1.0), 0.0, 1.0) : 0.0;
	float quiet = vRing > 0.0 ? 1.0 : mix(uQuiet, 1.0, vActive);
	float a = max(max(fill * quiet, casing * 0.8), ring);
	if (a < 0.01) discard;
	vec3 ink = mix(uBody, uSignal, vActive);
	gl_FragColor = vec4(mix(uCasing, ink, max(fill, ring)), a * vAlpha);
	#include <colorspace_fragment>
}`;

/** Lines of sight from the first satellite to the edge of the ground that sees it. */
export const SIGHT_VERTEX = /* glsl */ `
attribute float aBearing;
uniform float uFoot, uRadius, uWidth;
uniform vec3 uFirst;
varying vec3 vP;
varying float vEdge, vAlong;
${RIBBON}
void main() {
	vec3 e = normalize(cross(vec3(0.0, 1.0, 0.0), uFirst)), n = cross(uFirst, e);
	vec3 to = uFirst * cos(uFoot) + (e * cos(aBearing) + n * sin(aBearing)) * sin(uFoot);
	vec3 from = uFirst * uRadius;
	vP = mix(from, to, position.x);
	vAlong = position.x;
	gl_Position = ribbon(
		projectionMatrix * modelViewMatrix * vec4(from, 1.0),
		projectionMatrix * modelViewMatrix * vec4(to, 1.0), position.x, position.y, uWidth, vEdge);
}`;

export const SIGHT_FRAGMENT = /* glsl */ `
uniform vec3 uCam, uColor;
uniform float uWidth, uStrength;
varying vec3 vP;
varying float vEdge, vAlong;
${BEHIND_GLOBE}
${COVERAGE}
void main() {
	if (behindGlobe(vP, uCam) > 0.5) discard;
	gl_FragColor = vec4(uColor, coverage(vEdge, uWidth) * uStrength * smoothstep(0.02, 0.3, vAlong));
	#include <colorspace_fragment>
}`;
