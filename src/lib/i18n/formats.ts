/** Numbers, lengths and dates as the locale writes them. */
export class Formats {
	readonly #cache = new Map<string, Intl.NumberFormat>();

	constructor(readonly locale: string) {}

	#number(options: Intl.NumberFormatOptions): Intl.NumberFormat {
		const key = JSON.stringify(options);
		let f = this.#cache.get(key);
		if (!f) this.#cache.set(key, (f = new Intl.NumberFormat(this.locale, options)));
		return f;
	}

	number(value: number | bigint, digits = 0): string {
		return this.#number({ minimumFractionDigits: digits, maximumFractionDigits: digits }).format(value);
	}

	/** As many digits as needed, up to `digits`. */
	decimal(value: number, digits = 2): string {
		return this.#number({ maximumFractionDigits: digits }).format(value);
	}

	/** A quantity with a spelled-out or abbreviated unit, such as "19,990 kilometers". */
	unit(value: number, unit: string, display: 'short' | 'long' = 'short', digits = 0): string {
		return this.#number({
			style: 'unit',
			unit,
			unitDisplay: display,
			minimumFractionDigits: digits,
			maximumFractionDigits: digits
		}).format(value);
	}

	/**
	 * A length in the unit people would use for it. The number of digits is fixed within each
	 * unit, so a running value does not change its width more than it must.
	 */
	length(metres: number): string {
		if (metres < 0.1) return this.unit(metres * 1000, 'millimeter', 'short', 2);
		if (metres < 1) return this.unit(metres * 100, 'centimeter', 'short', 1);
		if (metres < 1000) return this.unit(metres, 'meter', 'short', metres < 100 ? 2 : 1);
		const km = metres / 1000;
		return this.unit(km, 'kilometer', 'short', km < 100 ? 2 : km < 1000 ? 1 : 0);
	}

	/** A round length for the scale bar. */
	round(metres: number): string {
		if (metres < 0.001) {
			const mm = this.#clean(metres * 1000);
			return this.unit(mm, 'millimeter', 'short', Math.max(0, -Math.floor(Math.log10(mm))));
		}
		if (metres < 0.01) return this.unit(this.#clean(metres * 1000), 'millimeter');
		if (metres < 1) return this.unit(this.#clean(metres * 100), 'centimeter');
		if (metres < 1000) return this.unit(this.#clean(metres), 'meter');
		return this.unit(this.#clean(metres / 1000), 'kilometer');
	}

	#clean = (x: number) => Number(x.toPrecision(3));

	/** A share of one, such as "57%". */
	percent(share: number, digits = 0): string {
		return this.#number({
			style: 'percent',
			minimumFractionDigits: digits,
			maximumFractionDigits: digits
		}).format(share);
	}

	/** A large count in words, such as "9.04 billion", with a number of digits that mean something. */
	large(value: number, significant: number): string {
		return this.#number({
			notation: 'compact',
			compactDisplay: 'long',
			maximumSignificantDigits: significant
		}).format(value);
	}

	/** Several things after one another, such as "Facebook, Instagram, and WhatsApp". */
	list(items: readonly string[]): string {
		return new Intl.ListFormat(this.locale, { style: 'long', type: 'conjunction' }).format(items);
	}

	/** A month of a year, such as "February 2018". Months count from 1. */
	month(year: number, month: number): string {
		return new Intl.DateTimeFormat(this.locale, { year: 'numeric', month: 'long', timeZone: 'UTC' }).format(
			Date.UTC(year, month - 1, 15)
		);
	}

	date(iso: string): string {
		return new Intl.DateTimeFormat(this.locale, { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(iso));
	}
}
