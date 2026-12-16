/**
 * Figures for the tests and for building the scenes before the published table is read in:
 * traffic volumes of the Global Internet Phenomena Report 2024 (Sandvine) as parts of the
 * total, with everything the report does not name collected in `other`.
 */
import type { MixData } from './show';

export const REFERENCE: MixData = {
	content: [
		{ id: 'on-demand-streaming', share: 57.1 },
		{ id: 'live-streaming', share: 6.8 },
		{ id: 'file-delivery', share: 11 },
		{ id: 'gaming', share: 4.8 },
		{ id: 'video-calls', share: 4.6 },
		{ id: 'web-browsing', share: 2.4 },
		{ id: 'messaging', share: 1.8 },
		{ id: 'voice-calls', share: 1.2 },
		{ id: 'other', share: 10.2 }
	],
	lead: { id: 'streaming', members: ['on-demand-streaming', 'live-streaming'] },
	mobile: [
		{ id: 'youtube', share: 14.8 },
		{ id: 'facebook', share: 12.6 },
		{ id: 'tiktok', share: 11.1 },
		{ id: 'instagram', share: 5.2 },
		{ id: 'snapchat', share: 4.8 },
		{ id: 'netflix', share: 4.6 },
		{ id: 'disney-plus', share: 1.6 },
		{ id: 'whatsapp', share: 1.5 },
		{ id: 'telegram', share: 0.95 },
		{ id: 'x', share: 0.89 },
		{ id: 'other', share: 41.8 }
	],
	fixed: [
		{ id: 'youtube', share: 13.1 },
		{ id: 'netflix', share: 9.7 },
		{ id: 'facebook', share: 6.9 },
		{ id: 'tiktok', share: 5.9 },
		{ id: 'operator-content', share: 5.9 },
		{ id: 'amazon-prime', share: 5 },
		{ id: 'disney-plus', share: 4.2 },
		{ id: 'xbox-live', share: 4 },
		{ id: 'instagram', share: 2.6 },
		{ id: 'snapchat', share: 1.6 },
		{ id: 'other', share: 41.3 }
	],
	owners: {
		youtube: 'alphabet',
		facebook: 'meta',
		instagram: 'meta',
		whatsapp: 'meta',
		tiktok: 'bytedance',
		snapchat: 'snap',
		netflix: 'netflix-inc',
		'disney-plus': 'disney',
		telegram: 'telegram-owner',
		x: 'x-corp',
		'amazon-prime': 'amazon',
		'xbox-live': 'microsoft'
	},
	residual: 'other',
	precision: 0.1,
	compared: [
		{ id: 'netflix', members: ['netflix'] },
		{ id: 'social', members: ['facebook', 'tiktok', 'instagram', 'snapchat'] }
	]
};
