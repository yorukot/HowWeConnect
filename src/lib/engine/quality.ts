export type Tier = 'low' | 'medium' | 'high';
export type QualitySetting = 'auto' | Tier;

export interface TierSpec {
	maxDpr: number;
	maxTexture: number;
	triangles: number;
	drawCalls: number;
	shadows: boolean;
}

export const TIERS: Record<Tier, TierSpec> = {
	low: { maxDpr: 1, maxTexture: 1024, triangles: 100_000, drawCalls: 50, shadows: false },
	medium: { maxDpr: 1.25, maxTexture: 2048, triangles: 300_000, drawCalls: 100, shadows: true },
	high: { maxDpr: 1.5, maxTexture: 4096, triangles: 800_000, drawCalls: 150, shadows: true }
};

const ORDER: Tier[] = ['low', 'medium', 'high'];

export interface DeviceHints {
	mobile: boolean;
	cores: number;
	memoryGb: number;
	renderer: string;
	maxTextureSize: number;
}

/** A conservative first guess; measurement takes over from there. */
export function initialTier(h: DeviceHints): Tier {
	if (/swiftshader|llvmpipe|software|basic render/i.test(h.renderer)) return 'low';
	if (h.maxTextureSize < 4096 || h.memoryGb <= 2 || h.cores <= 2) return 'low';
	if (h.mobile) return 'medium';
	if (/apple m\d|nvidia|radeon rx|geforce|rtx|arc\(tm\)/i.test(h.renderer)) return 'high';
	return 'medium';
}

const WINDOW = 90;
const SLOW = 1.4;
const COOLDOWN_MS = 12_000;
const UPGRADE_AFTER_MS = 25_000;

/**
 * Watches sustained frame cost while something is moving and steps the tier up or down.
 * Dropping needs a full window of slow frames; climbing needs a long quiet stretch and is
 * never retried for a tier that has already proved too slow on this device.
 */
export class AdaptiveQuality {
	tier: Tier;
	setting: QualitySetting = 'auto';
	readonly #samples = new Float32Array(WINDOW);
	#n = 0;
	#changedAt = 0;
	#goodSince = -1;
	#ceiling = 2;

	constructor(
		initial: Tier,
		readonly onChange: (tier: Tier) => void
	) {
		this.tier = initial;
	}

	set(setting: QualitySetting): void {
		this.setting = setting;
		this.#n = 0;
		this.#goodSince = -1;
		if (setting !== 'auto' && setting !== this.tier) {
			this.tier = setting;
			this.onChange(setting);
		}
	}

	/** @param cost milliseconds the frame took; @param budget milliseconds it was allowed */
	sample(cost: number, budget: number, now: number): void {
		if (this.setting !== 'auto') return;
		this.#samples[this.#n++ % WINDOW] = cost / budget;
		if (this.#n < WINDOW || now - this.#changedAt < COOLDOWN_MS) return;
		let slow = 0;
		let fast = 0;
		for (const s of this.#samples) {
			if (s > SLOW) slow++;
			else if (s < 1.12) fast++;
		}
		const index = ORDER.indexOf(this.tier);
		if (slow > WINDOW * 0.6 && index > 0) {
			this.#ceiling = index - 1;
			this.#move(index - 1, now);
			return;
		}
		if (fast < WINDOW * 0.95) this.#goodSince = -1;
		else if (this.#goodSince < 0) this.#goodSince = now;
		else if (now - this.#goodSince > UPGRADE_AFTER_MS && index < this.#ceiling) this.#move(index + 1, now);
	}

	#move(index: number, now: number): void {
		this.tier = ORDER[index]!;
		this.#changedAt = now;
		this.#n = 0;
		this.#goodSince = -1;
		this.onChange(this.tier);
	}
}
