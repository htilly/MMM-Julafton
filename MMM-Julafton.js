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
		// Melted wax that now and then runs down a burning candle. Needs animate.
		drips: true,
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

	// A hidden module should not keep timers running for wax nobody sees.
	suspend() {
		this.stopDrips();
	},

	resume() {
		if (this.candleBox && this.candleBox.isConnected) this.startDrips(this.candleBox);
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
		this.stopDrips();
		this.candleBox = box;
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
			// An empty layer over the wax and under the flame; startDrips fills it.
			parts.push(
				`<g class="julafton-drips" data-left="${cx - W / 2}" data-width="${W}" data-top="${top.toFixed(1)}" data-height="${h.toFixed(1)}"></g>`
			);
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
		if (this.config.animate && this.config.drips) this.startDrips(box);
		return box;
	},

	/* ----------------------------------------------------------- the drips
	 * Now and then a bead of melted wax gathers at the rim of a burning
	 * candle, runs down it in fits and starts, sets, and slowly cools back
	 * into the candle. Where, when, how far and how fast are all random, and
	 * each candle keeps its own clock — so it is something you catch out of
	 * the corner of your eye, not a pattern you can watch repeat.
	 */

	startDrips(box) {
		this.stopDrips();
		if (typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
		box.querySelectorAll(".julafton-drips").forEach((layer) => this.scheduleDrip(layer, 1500 + Math.random() * 9000));
	},

	stopDrips() {
		(this.dripTimers || []).forEach((t) => clearTimeout(t));
		this.dripTimers = [];
	},

	scheduleDrip(layer, delay) {
		const timer = setTimeout(() => {
			this.dripTimers = this.dripTimers.filter((t) => t !== timer);
			// Nothing is drawn while the page is hidden or the row is being
			// swapped out, and a candle never carries more than three at once.
			if (layer.isConnected && !document.hidden && layer.childElementCount < 3) this.drip(layer);
			this.scheduleDrip(layer, 5000 + Math.random() * 14000);
		}, delay);
		this.dripTimers.push(timer);
	},

	drip(layer) {
		if (typeof layer.animate !== "function") return;
		const NS = "http://www.w3.org/2000/svg";
		const R = 3; // the bead's radius
		const left = Number(layer.dataset.left);
		const width = Number(layer.dataset.width);
		const top = Number(layer.dataset.top);
		const height = Number(layer.dataset.height);

		// Anywhere across the candle. Near an edge the bead hangs over the
		// side, which is where it shows best against the dark.
		const x = left + 1 + Math.random() * (width - 2);
		// Most drips set partway down; a few make it to the holder.
		const reach = 0.25 + 0.75 * Math.pow(Math.random(), 1.4);
		// The bead starts with its tip at the rim, and the trail covers the
		// stretch from the rim down to the bead's middle.
		const lead = R * 2.1;
		const y0 = top + 0.5 + lead;
		const run = Math.max(8, (height - lead - R - 1.5) * reach);

		const g = document.createElementNS(NS, "g");
		g.setAttribute("class", "julafton-drip");

		const trail = document.createElementNS(NS, "rect");
		trail.setAttribute("class", "julafton-drip-trail");
		trail.setAttribute("x", (x - 1.3).toFixed(2));
		trail.setAttribute("y", (top + 0.5).toFixed(2));
		trail.setAttribute("width", "2.6");
		trail.setAttribute("height", (lead + run).toFixed(2));

		// A teardrop: pointed where it trails off, round where it leads.
		const bead = document.createElementNS(NS, "path");
		bead.setAttribute("class", "julafton-drip-bead");
		bead.setAttribute(
			"d",
			`M0 ${-R * 2.1}C${R * 0.35} ${-R * 1.2} ${R} ${-R * 0.6} ${R} 0A${R} ${R} 0 1 1 ${-R} 0C${-R} ${-R * 0.6} ${-R * 0.35} ${-R * 1.2} 0 ${-R * 2.1}Z`
		);
		g.append(trail, bead);
		layer.appendChild(g);

		// The path down: the bead swells at the rim, then runs in two to four
		// stretches with a hesitation between them, slowing as it cools.
		const steps = [
			{ at: 0, p: 0, size: 0.2 },
			{ at: 0.14, p: 0, size: 1 }
		];
		const stretches = 2 + Math.floor(Math.random() * 3);
		let at = 0.14;
		let p = 0;
		for (let i = 1; i <= stretches; i++) {
			const last = i === stretches;
			const span = (1 - at) / (stretches - i + 1);
			at = last ? 1 : at + span * (0.75 + Math.random() * 0.35);
			p = last ? 1 : p + ((1 - p) / (stretches - i + 1)) * (0.8 + Math.random() * 0.7);
			steps.push({ at, p, size: 1 - 0.3 * p });
			if (!last) {
				// The hesitation: almost still, for a moment.
				const pause = Math.min(0.06, (1 - at) / 3);
				at += pause;
				p += (1 - p) * 0.02;
				steps.push({ at, p, size: 1 - 0.3 * p });
			}
		}

		const duration = 5000 + run * 60 + Math.random() * 4000;
		const timing = { duration, fill: "forwards" };
		bead.animate(
			steps.map((s) => ({
				offset: s.at,
				easing: "ease-in-out",
				transform: `translate(${x.toFixed(2)}px, ${(y0 + run * s.p).toFixed(2)}px) scale(${s.size.toFixed(2)})`
			})),
			timing
		);
		trail.animate(
			steps.map((s) => ({
				offset: s.at,
				easing: "ease-in-out",
				transform: `scaleY(${((lead + run * s.p) / (lead + run)).toFixed(4)})`
			})),
			timing
		);

		// Set wax stays a while, then cools into the candle it ran down.
		const rest = 9000 + Math.random() * 12000;
		const cool = 7000;
		const life = duration + rest + cool;
		const fade = g.animate([{ opacity: 1 }, { opacity: 1, offset: (duration + rest) / life }, { opacity: 0 }], {
			duration: life,
			fill: "forwards"
		});
		fade.onfinish = () => g.remove();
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
