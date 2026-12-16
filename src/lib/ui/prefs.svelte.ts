import type { QualitySetting } from '../engine/quality';

export type MotionSetting = 'system' | 'reduced' | 'full';
const KEY = 'how-we-connect';

/** The visitor's own display choices, kept on their device. */
class Preferences {
	quality = $state<QualitySetting>('auto');
	motion = $state<MotionSetting>('system');

	load(): void {
		try {
			const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as { quality?: string; motion?: string };
			if (['auto', 'low', 'medium', 'high'].includes(saved.quality ?? ''))
				this.quality = saved.quality as QualitySetting;
			if (['system', 'reduced', 'full'].includes(saved.motion ?? ''))
				this.motion = saved.motion as MotionSetting;
		} catch {
			// Storage may be blocked; the defaults are fine.
		}
	}

	save(): void {
		try {
			localStorage.setItem(KEY, JSON.stringify({ quality: this.quality, motion: this.motion }));
		} catch {
			// Nothing depends on this being remembered.
		}
	}
}

export const prefs = new Preferences();
