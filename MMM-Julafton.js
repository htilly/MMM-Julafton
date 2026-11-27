/* MMM-Julafton — a countdown to julafton, as one wide row.
 *
 * Four advent candles on the left, the count in the middle, a julstjärna on
 * the right. The candles are not decoration: one is lit per advent passed and
 * they burn down from the Sunday they were lit, so where you are in advent is
 * readable from across the room without reading the words.
 *
 * No network and no node_helper — see julafton-core.js.
 * Everything shown on the mirror is Swedish; code and comments are English.
 */
/* global Module, JulaftonCore */

Module.register("MMM-Julafton", {
	defaults: {
		header: "",
		showCandles: true,
		showStar: true,
		showAdventLine: true,
		// Flickering candle glow. Also off when the system asks for reduced motion.
		animate: true,
		// At this many days to julafton the full row appears; before that the
		// module shows one dim line instead. See computeView in julafton-core.js.
		wakeUpDays: 60,
		// What the long stretch of the year looks like: "small" keeps a dim
		// one-line countdown, "hidden" gives the space back to the mirror.
		quietMode: "small",
		// Shrinks the whole row — candles, type and star together — for a
		// mirror with no full-height band to spare. 1 is the design size.
		scale: 1,
		timeZone: "Europe/Stockholm",
		debugDate: null
	},

	getScripts() {
		return [this.file("julafton-core.js")];
	},

	getStyles() {
		return [this.file("MMM-Julafton.css")];
	},

	getHeader() {
		return this.config.header || "";
	},

	start() {
		// Re-render once when the date changes in Stockholm. Checking each
		// minute is cheap and avoids timer drift and DST arithmetic.
		this.renderedFor = this.today();
		setInterval(() => {
			const today = this.today();
			if (today !== this.renderedFor) {
				this.renderedFor = today;
				this.updateDom(1000);
			}
		}, 60 * 1000);
	},

	today() {
		if (this.config.debugDate) return this.config.debugDate;
		return JulaftonCore.todayIn(this.config.timeZone);
	},

	/* ------------------------------------------------------------- render */

	el(tag, className, text) {
		const node = document.createElement(tag);
		if (className) node.className = className;
		if (text !== undefined && text !== null) node.textContent = text;
		return node;
	},

	getDom() {
		const view = JulaftonCore.computeView(this.today(), { wakeUpDays: this.config.wakeUpDays });
		const root = this.el("div", `julafton julafton--${view.state}`);

		if (view.state === "quiet" && this.config.quietMode === "hidden") return root;
		if (this.config.animate) root.classList.add("julafton--animate");
		if (this.config.scale !== 1) root.style.setProperty("--jul-scale", String(this.config.scale));

		const row = this.el("div", "julafton-row");
		row.setAttribute("role", "img");
		row.setAttribute("aria-label", this.label(view));

		// The candle box is always in the row, empty when there is nothing to
		// light, so the count keeps the middle of the row all year.
		const candles = this.config.showCandles && view.showCandles ? view.candles : [];
		if (this.config.showCandles) row.appendChild(this.renderCandles(candles));

		const text = this.el("div", "julafton-text");
		text.appendChild(this.el("div", "julafton-count", view.line));
		if (this.config.showAdventLine && view.adventLine) {
			text.appendChild(this.el("div", "julafton-advent", view.adventLine));
		}
		row.appendChild(text);

		if (this.config.showStar) row.appendChild(this.renderStar());

		root.appendChild(row);
		return root;
	},

	/** One sentence for screen readers and for anything that can't see the row. */
	label(view) {
		const lit = view.candles.filter((c) => c.lit).length;
		const candles = view.showCandles ? ` ${lit} av 4 adventsljus tända.` : "";
		return `${view.line}.${view.adventLine ? ` ${view.adventLine}.` : ""}${candles}`;
	},

	/* --------------------------------------------------------- the candles
	 * Drawn rather than written: a mirror behind glass loses fine detail and
	 * emoji, and these have to carry information at a glance. A lit candle is
	 * a warm halo with a small bright core — on a dark screen a glow reads as
	 * flame far better than a drawn flame shape does.
	 */

	renderCandles(candles) {
		const BASE = 142; // where the wax meets the holder
		const WAX = 106; // full wax length
		const W = 24; // candle width
		const GAP = 20;
		const X0 = 20;
		const glow = `julafton-glow-${this.identifier}`;

		const box = this.el("div", "julafton-candles");
		if (candles.length === 0) return box;

		const parts = [];
		parts.push(`<rect class="julafton-holder" x="14" y="${BASE}" width="168" height="10" rx="4"/>`);

		candles.forEach((c, i) => {
			const cx = X0 + i * (W + GAP) + W / 2;
			const h = WAX * c.height;
			const top = BASE - h;
			parts.push(
				`<rect class="julafton-wax${c.lit ? " julafton-wax--lit" : ""}" x="${cx - W / 2}" y="${top.toFixed(1)}" width="${W}" height="${h.toFixed(1)}" rx="4"/>`
			);
			if (!c.lit) {
				// A wick, so four dark candles read as candles and not as a fence.
				parts.push(`<rect class="julafton-wick" x="${cx - 2}" y="${(top - 9).toFixed(1)}" width="4" height="10" rx="2"/>`);
				return;
			}
			// Each flame drifts on its own clock, so the group never pulses in unison.
			const delay = (i * 0.73).toFixed(2);
			parts.push(
				`<g class="julafton-flame" style="animation-delay:${delay}s;transform-origin:${cx}px ${(top - 12).toFixed(1)}px">` +
					`<circle class="julafton-halo" cx="${cx}" cy="${(top - 12).toFixed(1)}" r="22" fill="url(#${glow})"/>` +
					`<ellipse class="julafton-core" cx="${cx}" cy="${(top - 11).toFixed(1)}" rx="5" ry="8"/>` +
					`</g>`
			);
		});

		box.innerHTML =
			`<svg viewBox="0 0 196 160" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">` +
			`<defs><radialGradient id="${glow}">` +
			`<stop offset="0%" stop-color="var(--jul-flame)" stop-opacity="0.95"/>` +
			`<stop offset="45%" stop-color="var(--jul-gold)" stop-opacity="0.45"/>` +
			`<stop offset="100%" stop-color="var(--jul-gold)" stop-opacity="0"/>` +
			`</radialGradient></defs>${parts.join("")}</svg>`;
		return box;
	},

	/* ------------------------------------------------------------ the star
	 * A seven-pointed adventsstjärna, the one in every Swedish window in
	 * December. It is the fixed ornament of the row and says nothing: the
	 * candles do the talking, so the star is drawn once and never changes.
	 */

	renderStar() {
		const C = 80;
		const POINTS = 7;
		const pts = [];
		for (let i = 0; i < POINTS * 2; i++) {
			const r = i % 2 === 0 ? 72 : 30;
			const a = (Math.PI * i) / POINTS - Math.PI / 2;
			pts.push(`${(C + r * Math.cos(a)).toFixed(1)},${(C + r * Math.sin(a)).toFixed(1)}`);
		}
		const glow = `julafton-starglow-${this.identifier}`;

		const box = this.el("div", "julafton-star");
		box.innerHTML =
			`<svg viewBox="0 0 160 160" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">` +
			`<defs><radialGradient id="${glow}">` +
			`<stop offset="0%" stop-color="var(--jul-gold)" stop-opacity="0.5"/>` +
			`<stop offset="100%" stop-color="var(--jul-gold)" stop-opacity="0"/>` +
			`</radialGradient></defs>` +
			`<circle cx="${C}" cy="${C}" r="56" fill="url(#${glow})"/>` +
			`<polygon class="julafton-star-shape" points="${pts.join(" ")}"/>` +
			`</svg>`;
		return box;
	}
});
