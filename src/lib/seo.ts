import { DEFAULT_LOCALE } from './i18n/registry';

export const EDITIONS = ['tour', 'guide'] as const;
export type Edition = (typeof EDITIONS)[number];

/** A static build has no request host. Keep the deployment path, including its final slash. */
const base = new URL(import.meta.env.VITE_SITE_URL || 'https://howweconnect.yorukot.me/');
if (base.protocol !== 'https:' || base.username || base.password || base.search || base.hash) {
	throw new Error('VITE_SITE_URL must be an HTTPS site root without credentials, query or fragment.');
}
base.pathname = base.pathname.replace(/\/?$/, '/');
export const SITE_URL = base.href;

export function pageUrl(code: string, edition: Edition): string {
	const language = code === DEFAULT_LOCALE ? '' : `${code}/`;
	return new URL(language + (edition === 'guide' ? 'guide/' : ''), SITE_URL).href;
}

/** Keep the JSON in the script's text node even if a translation contains </script>. */
export function jsonLd(data: object): string {
	return `<script type="application/ld+json">${JSON.stringify(data).replaceAll('<', '\\u003c')}</script>`;
}
