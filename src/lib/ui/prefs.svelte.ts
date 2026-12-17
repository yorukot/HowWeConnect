import type { QualitySetting } from '../engine/quality';
import { findLocale } from '../i18n/registry';

export type MotionSetting = 'system' | 'reduced' | 'full';
const KEY = 'how-we-connect';

/** The visitor's own display choices, kept on their device. */
class Preferences {
	quality = $state<QualitySetting>('auto');
	motion = $state<MotionSetting>('system');
	/** The language last chosen in the menu. The root address opens in it (see the page's head). */
	locale = $state<string | null>(null);

	load(): void {
		try {
			const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as {
				quality?: string;
				motion?: string;
				locale?: string;
			};
			if (['auto', 'low', 'medium', 'high'].includes(saved.quality ?? ''))
				this.quality = saved.quality as QualitySetting;
			if (['system', 'reduced', 'full'].includes(saved.motion ?? ''))
				this.motion = saved.motion as MotionSetting;
			if (findLocale(saved.locale ?? '')) this.locale = saved.locale!;
		} catch {
			// Storage may be blocked; the defaults are fine.
		}
	}

	save(): void {
		try {
			const { quality, motion, locale } = this;
			localStorage.setItem(KEY, JSON.stringify(locale ? { quality, motion, locale } : { quality, motion }));
		} catch {
			// Nothing depends on this being remembered.
		}
	}
}

export const prefs = new Preferences();
