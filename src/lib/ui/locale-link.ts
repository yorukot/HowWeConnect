import { goto } from '$app/navigation';
import { resolve } from '$app/paths';
import { DEFAULT_LOCALE } from '../i18n/registry';
import { prefs } from './prefs.svelte';

/** What of the page's address is kept in another language. */
type Where = Pick<URL, 'search' | 'hash'>;

export function guideHref(code: string): string {
	const path = resolve('/[[locale=locale]]/guide', code === DEFAULT_LOCALE ? {} : { locale: code });
	return path.replace(/\/?$/, '/');
}

/** The address of this page in another language; what follows the path is kept. */
export function localeHref(code: string, url: Where = { search: '', hash: '' }): string {
	const path = resolve('/[[locale=locale]]', code === DEFAULT_LOCALE ? {} : { locale: code });
	return `${path.replace(/\/?$/, '/')}${url.search}${url.hash}`;
}

/**
 * Puts another language in place of this one on the same page, and remembers it for the root
 * address. A click meant for a new tab or window is left to the browser: then this returns false.
 */
export function chooseLocale(e: MouseEvent, code: string, current: string, url: Where): boolean {
	if (e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return false;
	e.preventDefault();
	prefs.locale = code;
	prefs.save();
	// eslint-disable-next-line svelte/no-navigation-without-resolve -- localeHref resolves the path
	if (code !== current) void goto(localeHref(code, url), { reset: false });
	return true;
}
