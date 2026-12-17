import { LOCALES } from '#lib/i18n/registry.ts';
import { EDITIONS, pageUrl } from '#lib/seo.ts';

export const prerender = true;

export function GET() {
	const entries = EDITIONS.flatMap((edition) =>
		LOCALES.map(({ code }) => {
			const url = pageUrl(code, edition).replaceAll('&', '&amp;');
			return `  <url><loc>${url}</loc></url>`;
		})
	);
	return new Response(
		`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.join('\n')}
</urlset>
`,
		{ headers: { 'Content-Type': 'application/xml; charset=utf-8' } }
	);
}
