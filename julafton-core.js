/* MMM-Julafton — shared, side-effect-free logic.
 *
 * Loaded in two places:
 *   - MMM-Julafton.js (browser, via getScripts) uses computeView to decide
 *     what the row says and how the candles stand.
 *   - Tests require it directly.
 *
 * There is no node_helper and no network: julafton is 24 December, the
 * advents follow from the calendar and midsommarafton is the Friday between
 * 19 and 25 June, so everything here is arithmetic.
 *
 * All dates are plain calendar dates ("YYYY-MM-DD"). Arithmetic is done in
 * UTC on those dates, so daylight-saving changes can never shift a day.
 */
(function (root, factory) {
	if (typeof module === "object" && module.exports) {
		module.exports = factory();
	} else {
		root.JulaftonCore = factory();
	}
})(typeof self !== "undefined" ? self : this, function () {
	"use strict";

	const DAY_MS = 24 * 60 * 60 * 1000;

	/* ---------------------------------------------------------------- dates */

	function pad(n) {
		return String(n).padStart(2, "0");
	}

	function toUTC(dateStr) {
		const [y, m, d] = dateStr.split("-").map(Number);
		return Date.UTC(y, m - 1, d);
	}

	function fromUTC(ms) {
		const d = new Date(ms);
		return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
	}

	function addDays(dateStr, n) {
		return fromUTC(toUTC(dateStr) + n * DAY_MS);
	}

	/** Whole days from a to b (b - a). */
	function diffDays(a, b) {
		return Math.round((toUTC(b) - toUTC(a)) / DAY_MS);
	}

	/** 0 = Sunday … 6 = Saturday */
	function weekday(dateStr) {
		return new Date(toUTC(dateStr)).getUTCDay();
	}

	function year(dateStr) {
		return Number(dateStr.slice(0, 4));
	}

	/** Today's date as "YYYY-MM-DD" in the given IANA time zone. */
	function todayIn(timeZone, now) {
		const date = now || new Date();
		try {
			// en-CA formats as YYYY-MM-DD.
			return new Intl.DateTimeFormat("en-CA", {
				timeZone: timeZone || "Europe/Stockholm",
				year: "numeric",
				month: "2-digit",
				day: "2-digit"
			}).format(date);
		} catch {
			return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
		}
	}

	/* -------------------------------------------------------------- the jul */

	function julaftonOf(y) {
		return `${y}-12-24`;
	}

	/**
	 * The four advent Sundays of a given year.
	 *
	 * Fourth advent is the last Sunday on or before 24 December — equivalently
	 * the fourth Sunday before Christmas Day — and the other three are the
	 * Sundays before it. First advent therefore always falls between
	 * 27 November and 3 December, and when 24 December is itself a Sunday it
	 * is both fourth advent and julafton.
	 */
	function adventsOf(y) {
		const eve = julaftonOf(y);
		const fourth = addDays(eve, -weekday(eve));
		return [addDays(fourth, -21), addDays(fourth, -14), addDays(fourth, -7), fourth];
	}

	/** 1 → "1:a", 2 → "2:a", 3 → "3:e", 4 → "4:e" */
	function ordinal(n) {
		return n === 1 || n === 2 ? `${n}:a` : `${n}:e`;
	}

	/* ------------------------------------------------------------- candles */

	/**
	 * How much of a candle is left after it has been burning for `days`.
	 *
	 * A candle lit on first advent has four weeks to go before julafton, so
	 * the four together stand as a descending staircase — the picture of
	 * advent you can read without reading anything. The rate is gentle
	 * (one seventh of the wax per week) and floored, so no candle ever burns
	 * out and the shortest is still obviously a candle. It shrinks by about a
	 * pixel a day: invisible between one morning and the next, plain over a week.
	 */
	const BURN_PER_WEEK = 0.14;
	const MIN_HEIGHT = 0.44;

	function candleHeight(daysLit) {
		if (daysLit <= 0) return 1;
		return Math.max(MIN_HEIGHT, 1 - (BURN_PER_WEEK * daysLit) / 7);
	}

	/**
	 * The four candles on `today`: whether each is lit and how tall it stands.
	 * Candle i is lit on advent i and burns from then on. Before first advent
	 * all four are full height and dark — nothing has started yet.
	 */
	function candleModel(today, advents) {
		return advents.map((date, i) => {
			const lit = date <= today;
			const daysLit = lit ? diffDays(date, today) : 0;
			return { index: i + 1, date, lit, daysLit, height: candleHeight(daysLit) };
		});
	}

	/* ------------------------------------------------------------ midsommar */

	/** Midsommarafton: the Friday that falls on 19–25 June. */
	function midsommaraftonOf(y) {
		const first = `${y}-06-19`;
		return addDays(first, (5 - weekday(first) + 7) % 7);
	}

	function clamp01(n) {
		return Math.max(0, Math.min(1, n));
	}

	/**
	 * How far the midsommarstång has been dressed with `days` to go.
	 *
	 * The pole does for midsommar what the candles do for advent: it says
	 * where you are without the words. It stands bare when the countdown
	 * wakes, and is dressed in the order it is done on the green:
	 *
	 *   leaves    0..1  birch leaves wound up the pole from the foot — the
	 *                   first half of the wait
	 *   crossbar  0..1  then out along the crossbar from the middle
	 *   wreaths   0..2  then the two rings, hung one at a time
	 *   flowers   0..1  and flowers last, over the final days
	 *   ribbons         only on the day itself
	 *
	 * `dressed` is the whole of it, 0 (bare) to 1 (the eve).
	 */
	function poleModel(days, wakeUpDays) {
		const span = Math.max(1, wakeUpDays);
		const dressed = clamp01(1 - Math.max(0, days) / span);
		return {
			dressed,
			leaves: clamp01(dressed / 0.5),
			crossbar: clamp01((dressed - 0.5) / 0.2),
			wreaths: dressed >= 0.85 ? 2 : dressed >= 0.75 ? 1 : 0,
			flowers: clamp01((dressed - 0.85) / 0.15),
			ribbons: days <= 0
		};
	}

	const MONTHS = ["januari", "februari", "mars", "april", "maj", "juni", "juli", "augusti", "september", "oktober", "november", "december"];

	/** The small line under the midsommar count: when the eve is. */
	function midsommarLine(today, eve) {
		const days = diffDays(today, eve);
		if (days === 1) return "Midsommarafton är i morgon";
		if (days <= 6) return "Midsommarafton är på fredag";
		return `Midsommarafton är fredag ${Number(eve.slice(8, 10))} ${MONTHS[Number(eve.slice(5, 7)) - 1]}`;
	}

	/**
	 * The midsommar view for `today`, or null when midsommar is not near.
	 * It covers the countdown, the eve and midsommardagen; the day after, the
	 * row goes back to counting to julafton.
	 */
	function midsommarView(today, opts) {
		const eve = midsommaraftonOf(year(today));
		const days = diffDays(today, eve);
		if (days > opts.midsommarWakeUpDays || days < -1) return null;

		const base = { season: "midsommar", target: eve, candles: [], showCandles: false, pole: poleModel(days, opts.midsommarWakeUpDays) };
		if (days === 0) {
			return Object.assign(base, { state: "midsommar", days: 0, line: "Idag är det midsommarafton!", adventLine: "Glad midsommar!" });
		}
		if (days === -1) {
			return Object.assign(base, { state: "midsommar", days: 0, line: "Glad midsommar!", adventLine: "Idag är det midsommardagen" });
		}
		return Object.assign(base, {
			state: "midsommar-countdown",
			days,
			line: `${days} ${days === 1 ? "dag" : "dagar"} till midsommar`,
			adventLine: midsommarLine(today, eve)
		});
	}

	/* ----------------------------------------------------------------- view */

	const VIEW_DEFAULTS = {
		// How many days out julafton has to be for the module to wake up to
		// the full row, counted inclusively. 60 days puts it at the end of
		// October: close enough that a countdown is news, late enough that it
		// isn't shouting at you in September.
		wakeUpDays: 60,
		// Midsommar is a second, smaller season in the same row: a
		// midsommarstång that is dressed as the eve comes closer. It wakes
		// two months out, in late April, so there is time to watch it dressed.
		midsommar: true,
		midsommarWakeUpDays: 60
	};

	const WEEKDAYS = ["söndag", "måndag", "tisdag", "onsdag", "torsdag", "fredag", "lördag"];

	/**
	 * Decide what the row shows on `today` ("YYYY-MM-DD", Stockholm).
	 *
	 * Returns { season, state, days, target, line, adventLine, candles,
	 * showCandles, pole }. `season` is "jul" or "midsommar", `adventLine` is
	 * the small line under the count whatever the season, and `pole` is the
	 * midsommarstång (see poleModel), null outside midsommar. The states:
	 *   "countdown"  julafton is ahead and near. The full row: candles, the
	 *                count, the advent line, the star.
	 *   "julafton"   it is the day itself. No number — "Idag är det julafton!"
	 *   "after"      25–31 December. Julafton has been and gone, so the count
	 *                restarts at next year's and the candles go: they belong to
	 *                advent, and advent is over. The line below is a greeting.
	 *   "quiet"      the long stretch of the year when jul is far off. One dim
	 *                line and a small star. The module keeps its place on the
	 *                mirror without taking any attention, and grows into the
	 *                full row by itself at wakeUpDays.
	 *   "midsommar-countdown"  midsommarafton is within midsommarWakeUpDays.
	 *                The pole, "12 dagar till midsommar", and when the eve is.
	 *   "midsommar"  midsommarafton and midsommardagen. No number.
	 */
	function computeView(today, options) {
		const opts = Object.assign({}, VIEW_DEFAULTS, options || {});
		const summer = opts.midsommar ? midsommarView(today, opts) : null;
		return summer || Object.assign({ season: "jul", pole: null }, julView(today, opts));
	}

	function julView(today, opts) {
		const thisYear = year(today);
		const eve = julaftonOf(thisYear);

		if (today === eve) {
			const advents = adventsOf(thisYear);
			const alsoAdvent = advents[3] === eve;
			return {
				state: "julafton",
				days: 0,
				target: eve,
				line: "Idag är det julafton!",
				adventLine: alsoAdvent ? "Idag är det även 4:e advent" : "God jul!",
				candles: candleModel(today, advents),
				showCandles: true
			};
		}

		if (today > eve) {
			// Between julafton and new year: count to next year's.
			const next = julaftonOf(thisYear + 1);
			return {
				state: "after",
				days: diffDays(today, next),
				target: next,
				line: countLine(diffDays(today, next)),
				adventLine: afterGreeting(today),
				candles: [],
				showCandles: false
			};
		}

		const days = diffDays(today, eve);
		if (days > opts.wakeUpDays) {
			return { state: "quiet", days, target: eve, line: countLine(days), adventLine: null, candles: [], showCandles: false };
		}

		const advents = adventsOf(thisYear);
		return {
			state: "countdown",
			days,
			target: eve,
			line: countLine(days),
			adventLine: adventLine(today, advents),
			candles: candleModel(today, advents),
			showCandles: true
		};
	}

	/** "27 dagar till julafton", and "1 dag" when there is one. */
	function countLine(days) {
		return `${days} ${days === 1 ? "dag" : "dagar"} till julafton`;
	}

	/**
	 * The small line under the count, during advent.
	 *
	 * It names the next advent and when it is, or says that today is one.
	 * After fourth advent there is no next one to name, so it says what the
	 * candles are doing instead — which is the last thing left to say.
	 */
	function adventLine(today, advents) {
		const todayIndex = advents.indexOf(today);
		if (todayIndex >= 0) return `Idag är det ${ordinal(todayIndex + 1)} advent`;

		const nextIndex = advents.findIndex((d) => d > today);
		if (nextIndex < 0) return "Alla fyra ljusen brinner";

		const date = advents[nextIndex];
		const days = diffDays(today, date);
		const when = days <= 6 ? `på ${WEEKDAYS[weekday(date)]}` : `om ${days} dagar`;
		return `${ordinal(nextIndex + 1)} advent ${when}`;
	}

	/** 25–31 December. Julafton is over; the week has its own greetings. */
	function afterGreeting(today) {
		const day = Number(today.slice(8, 10));
		if (day <= 26) return "God jul!";
		if (day <= 30) return "God fortsättning!";
		return "Gott nytt år!";
	}

	return {
		addDays,
		diffDays,
		weekday,
		todayIn,
		julaftonOf,
		adventsOf,
		midsommaraftonOf,
		poleModel,
		midsommarLine,
		ordinal,
		candleHeight,
		candleModel,
		computeView,
		countLine,
		adventLine,
		afterGreeting,
		BURN_PER_WEEK,
		MIN_HEIGHT,
		VIEW_DEFAULTS
	};
});
