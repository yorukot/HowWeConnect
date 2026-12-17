/**
 * Shared appearance of the Earth's surface, used by the whole globe and by the curved
 * ground patch around the site. Three nested maps are blended so the same place keeps
 * its look from a planetary view down to a city block.
 */
export const SURFACE_PARS = /* glsl */ `
uniform sampler2D uCoast0, uRelief0, uHeight0;
uniform sampler2D uCoast1, uRelief1, uHeight1;
uniform sampler2D uCoast2, uRelief2, uHeight2;
uniform vec4 uBox1, uBox2;      // west, south, east, north in radians
uniform vec2 uInset;            // strength of the regional and basin maps
uniform sampler2D uCoastD;      // finer coastline of wherever the camera is close to
uniform vec4 uBoxD;
uniform float uDetail;
uniform vec3 uLand, uHigh, uIce, uShallow, uDeep, uCoastInk, uGrid;
uniform float uReliefGain, uGraticule, uInk;
const float PI = 3.141592653589793;

vec4 readMap(sampler2D coast, sampler2D relief, sampler2D height, vec2 uv, vec2 dx, vec2 dy) {
	float c = textureGrad(coast, uv, dx, dy).r - 0.5;
	float perPixel = max(length(vec2(dFdx(c), dFdy(c))), 1e-5);
	return vec4(c / perPixel, textureGrad(relief, uv, dx, dy).r, textureGrad(height, uv, dx, dy).r, c);
}

float insideBox(vec2 uv) {
	vec2 edge = min(uv, 1.0 - uv);
	return smoothstep(0.0, 0.06, min(edge.x, edge.y));
}

float lineAt(float coord, float every, float width) {
	float f = fwidth(coord);
	float d = abs(fract(coord / every - 0.5) - 0.5) * every;
	return (1.0 - smoothstep(width * 0.5, width * 0.5 + 1.0, d / f)) * step(f, every * 0.2);
}

/**
 * Colour of the surface at the longitude and latitude ll = base + delta. Close to the site,
 * delta is exact to millimetres where ll itself is only good to about a metre.
 */
vec3 surfaceColor(vec2 base, vec2 delta, out float landOut) {
	vec2 ll = base + delta;
	vec2 dx = dFdx(delta), dy = dFdy(delta);
	dx.x -= round(dx.x / (2.0 * PI)) * 2.0 * PI;
	dy.x -= round(dy.x / (2.0 * PI)) * 2.0 * PI;

	vec2 scale0 = vec2(0.5 / PI, 1.0 / PI);
	vec4 m = readMap(uCoast0, uRelief0, uHeight0, ll * scale0 + 0.5, dx * scale0, dy * scale0);
	if (uInset.x > 0.0) {
		vec2 s = 1.0 / (uBox1.zw - uBox1.xy);
		vec2 uv = (base - uBox1.xy) * s + delta * s;
		float k1 = insideBox(uv) * uInset.x;
		vec4 r = readMap(uCoast1, uRelief1, uHeight1, uv, dx * s, dy * s);
		m = mix(m, r, k1);
	}
	if (uInset.y > 0.0) {
		vec2 s = 1.0 / (uBox2.zw - uBox2.xy);
		vec2 uv = (base - uBox2.xy) * s + delta * s;
		float k2 = insideBox(uv) * uInset.y;
		vec4 r = readMap(uCoast2, uRelief2, uHeight2, uv, dx * s, dy * s);
		// This sheet knows heights on land only. The depth of the sea stays that of the region.
		if (r.x < 0.0) r.z = min(m.z, 0.5);
		m = mix(m, r, k2);
	}

	if (uDetail > 0.0) {
		vec2 s = 1.0 / (uBoxD.zw - uBoxD.xy);
		vec2 from = ll - uBoxD.xy;
		from.x = mod(from.x, 2.0 * PI);
		vec2 uv = from * s;
		float c = textureGrad(uCoastD, uv, dx * s, dy * s).r - 0.5;
		float perPixel = max(length(vec2(dFdx(c), dFdy(c))), 1e-5);
		vec2 edge = min(uv, 1.0 - uv);
		m.x = mix(m.x, c / perPixel, smoothstep(0.0, 0.01, min(edge.x, edge.y)) * uDetail);
	}

	float land = clamp(m.x + 0.5, 0.0, 1.0);
	float h = m.z * 2.0 - 1.0;                  // signed square root of elevation
	float relief = (m.y - 0.5) * uReliefGain;

	float metres = h * h * 9000.0;
	vec3 ground = mix(uLand, uHigh, smoothstep(250.0, 3200.0, metres) * step(0.0, h));
	float lat = degrees(ll.y), lon = degrees(ll.x);
	float ice = smoothstep(-61.0, -64.0, lat);
	ice = max(ice, smoothstep(700.0, 1500.0, metres) * smoothstep(59.0, 62.0, lat) * step(-75.0, lon) * step(lon, -16.0));
	ground = mix(ground, uIce, ice);
	ground *= 1.0 + relief * mix(1.0, 0.55, ice);

	// The sea floor in four flat tints, as on a printed chart.
	float depth = h * h * 11000.0 * step(h, 0.0);
	// From close by, a cell of the depths covers many pixels. Sharp steps would show these cells, so they melt.
	float near = smoothstep(1500.0, 300.0, length(dy) * 6.371e6);
	float fine = max(fwidth(depth), 1.0);
	vec2 soft = max(vec2(fine), near * vec2(195.0, 800.0));
	float steps = 0.0;
	steps += smoothstep(200.0 - soft.x, 200.0 + soft.x, depth) * 0.34;
	steps += smoothstep(2500.0 - soft.y, 2500.0 + soft.y, depth) * 0.22;
	steps += smoothstep(4300.0 - soft.y, 4300.0 + soft.y, depth) * 0.24;
	steps += smoothstep(5800.0 - soft.y, 5800.0 + soft.y, depth) * 0.20;
	vec3 sea = mix(uShallow, uDeep, steps) * (1.0 + relief * 0.42);

	vec3 color = mix(sea, ground, land);
	float shore = 1.0 - smoothstep(0.25, 1.15, abs(m.x));
	color = mix(color, uCoastInk, shore * uInk);

	float nearPole = smoothstep(84.0, 78.0, abs(lat));
	float graticule = max(lineAt(lon, 15.0, 0.7) * nearPole, lineAt(lat, 15.0, 0.7));
	color = mix(color, uGrid, graticule * uGraticule);
	landOut = land;
	return color;
}
`;

/** Soft studio light from the upper left of the viewer, independent of where the Sun is. */
export const GLOBE_LIGHT = /* glsl */ `
uniform vec3 uLight, uHaze;
vec3 lightGlobe(vec3 color, vec3 n, vec3 v) {
	float diffuse = dot(n, uLight);
	float wrap = smoothstep(-0.55, 0.95, diffuse);
	vec3 shade = mix(vec3(0.70, 0.745, 0.80), vec3(1.035, 1.03, 1.015), wrap);
	color *= shade;
	float facing = clamp(dot(n, v), 0.0, 1.0);
	float rim = pow(1.0 - facing, 3.2);
	return mix(color, uHaze, rim * 0.72);
}
`;
