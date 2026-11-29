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
		// Now and then a draught makes the flames lean over and gutter for a
		// moment. Needs animate.
		flutter: true,
		// At this many days to julafton the full row appears; before that the
		// module shows one dim line instead. See computeView in julafton-core.js.
		wakeUpDays: 60,
		// What the long stretch of the year looks like: "small" keeps a dim
		// one-line countdown, "hidden" gives the space back to the mirror.
		quietMode: "small",
		// Midsommar: once the new year is a week old the row counts down to
		// midsommar, with a midsommarstång that gets something new every
		// week, and a sun where the star is. midsommarWakeUpDays is how many
		// days before midsommarafton that starts; null means 8 January.
		midsommar: true,
		midsommarWakeUpDays: null,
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
		this.stopFlutter();
		this.stopFireworks();
	},

	resume() {
		if (this.candleBox && this.candleBox.isConnected) {
			this.startDrips(this.candleBox);
			this.startFlutter(this.candleBox);
		}
		if (this.fireworksBox && this.fireworksBox.isConnected) this.startFireworks(this.fireworksBox);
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
		const view = JulaftonCore.computeView(this.today(), {
			wakeUpDays: this.config.wakeUpDays,
			midsommar: this.config.midsommar,
			midsommarWakeUpDays: this.config.midsommarWakeUpDays
		});
		const summer = view.season === "midsommar";
		// A new row is being drawn: nothing from the old one keeps running.
		this.stopDrips();
		this.stopFlutter();
		this.stopFireworks();
		this.candleBox = null;
		this.fireworksBox = null;
		const root = this.el("div", `julafton julafton--${view.state}${summer ? " julafton--summer" : ""}`);

		if (view.state === "quiet" && this.config.quietMode === "hidden") return root;
		if (this.config.animate) root.classList.add("julafton--animate");
		if (this.config.scale !== 1) root.style.setProperty("--jul-scale", String(this.config.scale));

		const row = this.el("div", "julafton-row");
		row.setAttribute("role", "img");
		row.setAttribute("aria-label", this.label(view));

		// The candle box is always in the row, empty when there is nothing to
		// light, so the count keeps the middle of the row all year.
		const candles = this.config.showCandles && view.showCandles ? view.candles : [];
		// At midsommar the pole stands where the candles do, and between
		// jul and new year the clock.
		if (this.config.showCandles) {
			row.appendChild(summer ? this.renderPole(view.pole) : view.clock ? this.renderClock(view.clock) : this.renderCandles(candles));
		}

		const text = this.el("div", "julafton-text");
		text.appendChild(this.el("div", "julafton-count", view.line));
		if (this.config.showAdventLine && view.adventLine) {
			text.appendChild(this.el("div", "julafton-advent", view.adventLine));
		}
		row.appendChild(text);

		if (this.config.showStar) {
			if (view.state === "nyarsafton") {
				// An empty slot keeps the count in the middle; the fireworks are
				// a layer over the whole row.
				row.appendChild(this.el("div", "julafton-star"));
				row.appendChild(this.renderFireworks());
			} else {
				row.appendChild(summer ? this.renderSun(view.pole.dressed) : this.renderStar());
			}
		}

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
	 * a warm halo around a small bright flame — on a dark screen the glow does
	 * most of the work — and its top is capped in melted wax; see moltenWax.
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
		this.stopFlutter();
		this.candleBox = box;
		if (candles.length === 0) return box;

		const parts = [];
		const defs = [];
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
			// The melted wax: a cap over the top of the candle with lobes
			// hanging off it, and a little that has pooled at the foot. The
			// group is run through a "goo" filter that melts its shapes into
			// one another, and startDrips adds the running drips to it.
			const goo = `julafton-goo-${this.identifier}-${i}`;
			defs.push(
				`<filter id="${goo}" filterUnits="userSpaceOnUse" x="${cx - W / 2 - 8}" y="${(top - 8).toFixed(1)}" width="${W + 16}" height="${(h + 18).toFixed(1)}" color-interpolation-filters="sRGB">` +
					`<feGaussianBlur in="SourceGraphic" stdDeviation="1" result="b"/>` +
					`<feColorMatrix in="b" type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 16 -6.5"/>` +
					`</filter>`
			);
			parts.push(
				`<g class="julafton-molten" filter="url(#${goo})" data-left="${cx - W / 2}" data-width="${W}" data-top="${top.toFixed(1)}" data-height="${h.toFixed(1)}">` +
					this.moltenWax(cx - W / 2, W, top, h, BASE, c) +
					`</g>`
			);
			// Each flame drifts on its own clock, so the group never pulses in unison.
			const delay = (i * 0.73).toFixed(2);
			parts.push(
				`<g class="julafton-flame" style="animation-delay:${delay}s;transform-origin:${cx}px ${(top - 12).toFixed(1)}px">` +
					`<circle class="julafton-halo" cx="${cx}" cy="${(top - 12).toFixed(1)}" r="22" fill="url(#${glow})"/>` +
					`<path class="julafton-core" transform="translate(${cx} ${(top - 3).toFixed(1)})" d="M0 0C-7 -1 -7 -9 -2.5 -14C-0.5 -16.5 0.5 -19 0.5 -23C1.5 -19 3.5 -16.5 5 -13C8 -7 6 -1 0 0Z"/>` +
					`</g>`
			);
		});

		box.innerHTML =
			`<svg viewBox="0 0 196 160" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">` +
			`<defs><radialGradient id="${glow}">` +
			`<stop offset="0%" stop-color="var(--jul-flame)" stop-opacity="0.95"/>` +
			`<stop offset="45%" stop-color="var(--jul-gold)" stop-opacity="0.45"/>` +
			`<stop offset="100%" stop-color="var(--jul-gold)" stop-opacity="0"/>` +
			`</radialGradient>${defs.join("")}</defs>${parts.join("")}</svg>`;
		if (this.config.animate && this.config.drips) this.startDrips(box);
		if (this.config.animate && this.config.flutter) this.startFlutter(box);
		return box;
	},

	/* --------------------------------------------------------- the flutter
	 * The flames already drift slowly on their own clocks. On top of that,
	 * now and then a draught goes by, and it is never quite the same one:
	 *
	 *   gust     a flame leans over, shrinks and dims, swings back past
	 *            upright and settles — sometimes after a small wind-up
	 *            the other way
	 *   shudder  a quick, small tremble, hardly more than a flinch
	 *   sway     a long, steady lean that holds while the draught lasts
	 *            and then eases back
	 *   gutter   it ducks almost out, and pops back a little taller
	 *
	 * Which one, which candle it starts at, which way it blows and how hard
	 * are all random, and about half the time it catches the candles next to
	 * it a beat later, a little less each — so it is something you catch out
	 * of the corner of your eye, not a pattern you can learn.
	 */

	startFlutter(box) {
		this.stopFlutter();
		if (typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
		const next = (delay) => {
			this.flutterTimer = setTimeout(() => {
				if (box.isConnected && !document.hidden) this.draught(box);
				next(13000 + Math.random() * 10000);
			}, delay);
		};
		next(4000 + Math.random() * 9000);
	},

	stopFlutter() {
		clearTimeout(this.flutterTimer);
		this.flutterTimer = null;
	},

	/** One draught across the candles in `box`. */
	draught(box) {
		const flames = Array.from(box.querySelectorAll(".julafton-flame"));
		if (flames.length === 0) return;
		const from = Math.floor(Math.random() * flames.length);
		const roll = Math.random();
		const variant = roll < 0.3 ? "gust" : roll < 0.6 ? "shudder" : roll < 0.8 ? "sway" : "gutter";
		// A shudder is small whatever happens; the others are hard now and then.
		const strength = Math.random() < 0.35 ? 1 : 0.55 + Math.random() * 0.2;
		const spread = Math.random() < 0.5;
		const dir = Math.random() < 0.5 ? -1 : 1;
		flames.forEach((flame, i) => {
			const away = Math.abs(i - from);
			if (away > 0 && !spread) return;
			this.flutterFlame(flame, strength * Math.pow(0.7, away), dir, away * 140, variant);
		});
	},

	/**
	 * One flame's share of a draught: `strength` 0..1, `dir` -1 or 1, and
	 * which of the four it is. Everything is added on top of the slow
	 * flicker, so the two never fight.
	 */
	flutterFlame(flame, strength, dir, delay, variant) {
		if (typeof flame.animate !== "function") return;
		// The gutter is dramatic enough without going all the way out.
		const s = variant === "gutter" ? Math.min(strength, 0.85) : strength;
		const r = Math.random;
		// transform and glow at a point in the animation
		const at = (offset, x, rot, sx, sy) => ({
			offset,
			easing: "ease-in-out",
			transform: `translateX(${(dir * x * s).toFixed(2)}px) rotate(${(dir * rot * s).toFixed(1)}deg) scale(${(1 - sx * s).toFixed(3)}, ${(1 - sy * s).toFixed(3)})`
		});
		const glow = (pairs) => pairs.map(([offset, dim]) => ({ offset, easing: "ease-in-out", opacity: 1 - dim * s }));
		let move;
		let dim;
		let duration;

		if (variant === "shudder") {
			// Five quick swings, each smaller than the last.
			duration = 450 + r() * 300;
			const amp = 3 + r() * 2;
			move = [1, -0.9, 0.7, -0.5, 0.3].map((k, n) => at(0.12 + n * 0.16, 1.2 * k, amp * k, 0.03, 0.07));
			dim = glow([[0.15, 0.22], [0.55, 0.1]]);
		} else if (variant === "sway") {
			// Leans over and stays there, shifting a little, then eases back.
			duration = 1900 + r() * 900;
			const lean = 9 + r() * 5;
			move = [at(0.2, 3, lean, 0.06, 0.14), at(0.38, 3.3, lean * 1.05, 0.06, 0.15), at(0.58, 2.6, lean * 0.8, 0.05, 0.12), at(0.82, 0.8, lean * 0.2, 0, 0.03)];
			dim = glow([[0.2, 0.3], [0.6, 0.25], [0.85, 0.05]]);
		} else if (variant === "gutter") {
			// Ducks nearly out, half recovers, then pops back a little taller.
			duration = 900 + r() * 500;
			move = [at(0.18, 0.8, 3, 0.3, 0.55), at(0.4, 0.4, 1.5, 0.2, 0.35), at(0.62, 0, -2, -0.08, -0.14), at(0.8, 0, 0, 0, 0)];
			dim = glow([[0.18, 0.75], [0.4, 0.5], [0.62, 0], [0.8, 0.08]]);
		} else {
			// A gust: over, back past upright, settle — with a wind-up half the time.
			duration = 700 + r() * 800;
			const lean = 8 + r() * 6;
			const windUp = r() < 0.5;
			move = [at(0.18, 2.6, lean, 0.1, 0.18), at(0.42, -1.0, -lean * 0.55, 0.05, 0.09), at(0.68, 0.4, lean * 0.25, 0, 0)];
			if (windUp) move.unshift(at(0.06, -1.0, -lean * 0.3, 0.02, 0.04));
			dim = glow([[0.2, 0.45], [0.5, 0.18]]);
		}
		flame.animate(move, { duration, delay, composite: "add" });
		flame.animate(dim, { duration, delay });
	},

	/**
	 * The wax that has already run: a slightly tilted cap that overhangs the
	 * candle, slim lobes hanging from it — one down each side, sometimes one
	 * down the front — and a small pool at the foot. Its shape is drawn from the
	 * candle's own number and age, so it holds still through the day and has
	 * run a little differently by the next morning.
	 */
	moltenWax(left, width, top, height, base, candle) {
		let seed = (candle.index * 7919 + candle.daysLit * 104729) >>> 0;
		const rnd = () => {
			seed = (seed + 0x6d2b79f5) >>> 0;
			let t = seed;
			t = Math.imul(t ^ (t >>> 15), t | 1);
			t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
			return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
		};
		const right = left + width;
		const tilt = rnd() < 0.5 ? 1 : -1;
		const f = (n) => n.toFixed(1);
		const out = [];

		out.push(
			`<path d="M${f(left - 1.2)} ${f(top - 0.8 - tilt * 0.6)}L${f(right + 1.2)} ${f(top - 0.8 + tilt * 0.6)}L${f(right + 1.2)} ${f(top + 4)}L${f(left - 1.2)} ${f(top + 4)}Z"/>`
		);

		// A lobe is a round-ended bar; the filter does the melting.
		const longest = Math.max(8, height * 0.55);
		const lobe = (x, w, len) => {
			const l = Math.min(len, longest);
			out.push(`<rect x="${f(x - w / 2)}" y="${f(top + 1)}" width="${f(w)}" height="${f(l)}" rx="${f(w / 2)}"/>`);
		};
		lobe(left + 1.2, 4.4, 7 + rnd() * 12);
		lobe(right - 1.2, 4.4, 7 + rnd() * 12);
		if (rnd() < 0.6) lobe(left + width * (0.35 + rnd() * 0.3), 4, 6 + rnd() * 14);

		// What made it all the way down.
		out.push(`<ellipse cx="${f(left + 1 + rnd() * 3)}" cy="${base - 1.2}" rx="${f(3 + rnd() * 2)}" ry="1.9"/>`);
		out.push(`<ellipse cx="${f(right - 1 - rnd() * 3)}" cy="${base - 1.2}" rx="${f(3 + rnd() * 2)}" ry="1.9"/>`);
		return out.join("");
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
		box.querySelectorAll(".julafton-molten").forEach((layer) => this.scheduleDrip(layer, 1500 + Math.random() * 9000));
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
			if (layer.isConnected && !document.hidden && layer.querySelectorAll(".julafton-drip").length < 2) this.drip(layer);
			this.scheduleDrip(layer, 8000 + Math.random() * 20000);
		}, delay);
		this.dripTimers.push(timer);
	},

	drip(layer) {
		if (typeof layer.animate !== "function") return;
		const NS = "http://www.w3.org/2000/svg";
		const R = 2.5; // the bead's radius
		const left = Number(layer.dataset.left);
		const width = Number(layer.dataset.width);
		const top = Number(layer.dataset.top);
		const height = Number(layer.dataset.height);

		// Anywhere across the candle. Near an edge the bead hangs over the
		// side, which is where it shows best against the dark.
		const x = left + 1 + Math.random() * (width - 2);
		// Most drips set partway down; a few make it to the holder.
		const reach = 0.25 + 0.75 * Math.pow(Math.random(), 1.4);
		// The bead gathers inside the cap and the trail ties it back there,
		// so the filter draws the two as one drip pulling out of the cap.
		const lead = 3;
		const y0 = top + 0.5 + lead;
		const run = Math.max(10, (height - lead - R - 1.5) * reach);

		const g = document.createElementNS(NS, "g");
		g.setAttribute("class", "julafton-drip");

		const trail = document.createElementNS(NS, "rect");
		trail.setAttribute("class", "julafton-drip-trail");
		trail.setAttribute("x", (x - 1.6).toFixed(2));
		trail.setAttribute("y", (top + 0.5).toFixed(2));
		trail.setAttribute("width", "3.2");
		trail.setAttribute("height", (lead + run).toFixed(2));

		// A fat round bead leading a thinner trail.
		const bead = document.createElementNS(NS, "circle");
		bead.setAttribute("class", "julafton-drip-bead");
		bead.setAttribute("r", String(R));
		g.append(trail, bead);
		layer.appendChild(g);

		// The path down: the bead swells at the rim, then runs in two to four
		// stretches with a hesitation between them, slowing as it cools.
		const steps = [
			{ at: 0, p: 0, size: 0.5 },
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
			steps.push({ at, p, size: 1 - 0.12 * p });
			if (!last) {
				// The hesitation: almost still, for a moment.
				const pause = Math.min(0.06, (1 - at) / 3);
				at += pause;
				p += (1 - p) * 0.02;
				steps.push({ at, p, size: 1 - 0.12 * p });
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

		// Set wax stays a good while, then thins away as the filter loses it.
		const rest = 25000 + Math.random() * 30000;
		const cool = 9000;
		const life = duration + rest + cool;
		const fade = g.animate([{ opacity: 1 }, { opacity: 1, offset: (duration + rest) / life }, { opacity: 0 }], {
			duration: life,
			fill: "forwards"
		});
		fade.onfinish = () => g.remove();
	},

	/* ------------------------------------------------------------ the pole
	 * The midsommarstång, drawn in the candles' box. It does the candles'
	 * job: on 8 January there is only snow where it will stand, then the pole
	 * is raised, and one more thing happens every week until midsommarafton, so how close midsommar is can be
	 * read off it. Which steps are done on a given day is decided by
	 * poleModel in the core (see POLE_STEPS there); this only draws them.
	 */

	renderPole(pole) {
		const X = 98; // the pole
		const FOOT = 148;
		const TOP = 16;
		const BAR = 50; // the crossbar's height
		const HALF = 58; // and how far it reaches each side
		const RING = BAR + 27; // the centre of a ring
		const R = 13;
		const has = (step) => pole.on.includes(step);
		const f = (n) => n.toFixed(1);
		const leaf = (x, y, angle, light) =>
			`<ellipse class="julafton-leaf${light ? " julafton-leaf--light" : ""}" cx="${f(x)}" cy="${f(y)}" rx="7" ry="3.3" transform="rotate(${f(angle)} ${f(x)} ${f(y)})"/>`;
		const flower = (x, y, kind, r = 3.6) =>
			`<circle class="julafton-flower julafton-flower--${kind}" cx="${f(x)}" cy="${f(y)}" r="${r}"/>` +
			`<circle class="julafton-flower-eye" cx="${f(x)}" cy="${f(y)}" r="${f(r * 0.38)}"/>`;

		const box = this.el("div", "julafton-candles julafton-pole");
		const parts = [];

		// The ground: snow, then bare earth, then grass.
		const ground = has("grass") ? "grass" : has("earth") ? "earth" : "snow";
		if (ground === "snow") {
			parts.push(`<ellipse class="julafton-snow" cx="62" cy="${FOOT + 1}" rx="20" ry="5"/>`);
			parts.push(`<ellipse class="julafton-snow" cx="138" cy="${FOOT + 1}" rx="16" ry="4"/>`);
		}
		parts.push(`<rect class="julafton-ground julafton-ground--${ground}" x="30" y="${FOOT}" width="136" height="8" rx="4"/>`);

		// What comes up at the foot, in the order it does.
		if (has("snowdrops")) {
			[64, 71, 78].forEach((x, k) => {
				const h = 8 + (k % 2) * 2;
				parts.push(`<path class="julafton-stem" d="M${x} ${FOOT}q0 ${-h} 3 ${-h - 1}"/>`);
				parts.push(`<ellipse class="julafton-flower--white" cx="${x + 3.4}" cy="${FOOT - h + 1.2}" rx="2" ry="3"/>`);
			});
		}
		if (has("crocus")) {
			[120, 127, 134].forEach((x, k) => {
				parts.push(`<ellipse class="julafton-flower--${k === 1 ? "yellow" : "violet"}" cx="${x}" cy="${FOOT - 3.5}" rx="2.4" ry="4.4"/>`);
			});
		}
		if (has("anemones")) {
			[
				[44, 0],
				[90, 1],
				[108, 0],
				[152, 1]
			].forEach(([x, up]) => parts.push(flower(x, FOOT - 1 - up, "white", 2.8)));
		}

		// The wood: first only the pole, then the crossbar. Until the thaw
		// whatever is up has snow lying on it.
		if (has("pole")) parts.push(`<rect class="julafton-wood" x="${X - 3.5}" y="${TOP}" width="7" height="${FOOT - TOP}" rx="3"/>`);
		if (has("crossbar")) parts.push(`<rect class="julafton-wood" x="${X - HALF}" y="${BAR - 2.5}" width="${HALF * 2}" height="5" rx="2.5"/>`);
		if (!has("thaw")) {
			if (has("crossbar")) parts.push(`<rect class="julafton-snow" x="${X - HALF + 1}" y="${BAR - 6}" width="${HALF * 2 - 2}" height="4.5" rx="2.2"/>`);
			if (has("pole")) parts.push(`<ellipse class="julafton-snow" cx="${X}" cy="${TOP + 0.5}" rx="5.5" ry="3.2"/>`);
		}

		// Twine, wound on to take the leaves.
		const turn = (x, y, dx, dy) => `<line class="julafton-twine" x1="${f(x - dx)}" y1="${f(y + dy)}" x2="${f(x + dx)}" y2="${f(y - dy)}"/>`;
		for (let y = FOOT - 8; y > TOP + 6; y -= 9) {
			if (has("twine")) parts.push(turn(X, y, 3.5, 2.2));
		}
		if (has("twine")) {
			for (let dx = 12; dx < HALF - 3; dx += 10) parts.push(turn(X + dx, BAR, 2.2, 2.5), turn(X - dx, BAR, -2.2, 2.5));
		}

		// Two lines, from the top of the pole to the ends of the crossbar.
		const lineY = TOP + 4;
		const lineX = HALF - 2;
		if (has("lines")) {
			[-1, 1].forEach((side) => parts.push(`<line class="julafton-line" x1="${X}" y1="${lineY}" x2="${X + side * lineX}" y2="${BAR}"/>`));
		}

		// Birch leaves wound up the pole, in three goes.
		const UP = 27;
		const up = has("leaves-top") ? UP : has("leaves-mid") ? 18 : has("leaves-foot") ? 9 : 0;
		for (let i = 0; i < up; i++) {
			const y = FOOT - 5 - (i * (FOOT - TOP - 8)) / (UP - 1);
			const side = i % 2 === 0 ? 1 : -1;
			parts.push(leaf(X + side * 4.2, y, side * -38, i % 3 === 0));
		}

		// Out along the crossbar.
		if (has("leaves-bar")) {
			const OUT = 10;
			for (let i = 0; i < OUT; i++) {
				const dx = 8 + (i * (HALF - 11)) / (OUT - 1);
				const tip = i % 2 === 0 ? -1 : 1;
				parts.push(leaf(X + dx, BAR + tip * 1.8, tip * 28, i % 3 === 1));
				parts.push(leaf(X - dx, BAR + tip * 1.8, tip * -28, i % 3 === 1));
			}
		}

		// And down the two lines.
		const along = (side, t) => [X + side * lineX * t, lineY + (BAR - lineY) * t];
		if (has("garlands")) {
			const DOWN = 7;
			[-1, 1].forEach((side) => {
				for (let i = 0; i < DOWN; i++) {
					const [x, y] = along(side, (i + 1) / (DOWN + 1));
					parts.push(leaf(x, y, side * 30 + (i % 2 === 0 ? 50 : -50) * side, i % 2 === 1));
				}
			});
		}

		// The hoops: hung bare first, dressed into rings later, flowers last.
		[
			[-1, "left"],
			[1, "right"]
		].forEach(([side, name], n) => {
			if (!has(`hoop-${name}`)) return;
			const cx = X + side * (HALF - 11);
			const dressed = has(`ring-${name}`);
			const ring = [];
			ring.push(`<line class="julafton-line" x1="${cx}" y1="${BAR}" x2="${cx}" y2="${RING - R}"/>`);
			ring.push(`<circle class="julafton-hoop${dressed ? " julafton-hoop--dressed" : ""}" cx="${cx}" cy="${RING}" r="${R}"/>`);
			if (dressed) {
				for (let i = 0; i < 11; i++) {
					const a = (Math.PI * 2 * i) / 11;
					ring.push(leaf(cx + R * Math.cos(a), RING + R * Math.sin(a), (a * 180) / Math.PI + 70, i % 2 === 0));
				}
			}
			if (has("ribbons")) {
				ring.push(`<path class="julafton-ribbon julafton-ribbon--blue" d="M${cx - 2.5} ${RING + R}q-5 10 -1 19"/>`);
				ring.push(`<path class="julafton-ribbon julafton-ribbon--yellow" d="M${cx + 2.5} ${RING + R}q5 10 1 19"/>`);
			}
			if (has("cornflowers")) ring.push(flower(cx, RING + R, "blue"));
			if (has("clover")) ring.push(flower(cx - R * 0.87, RING + R * 0.5, "pink"), flower(cx + R * 0.87, RING + R * 0.5, "pink"));
			if (has("crown")) ring.push(flower(cx - R * 0.87, RING - R * 0.5, "yellow"), flower(cx + R * 0.87, RING - R * 0.5, "yellow"));
			// Each one swings from the point it hangs by, on its own clock.
			parts.push(`<g class="julafton-swing" style="animation-delay:${(n * -2.3).toFixed(1)}s;transform-origin:${cx}px ${BAR}px">${ring.join("")}</g>`);
		});

		// The flowers of the meadow, one kind a week.
		if (has("daisies")) [132, 110, 88, 68].forEach((y, k) => parts.push(flower(X + (k % 2 ? 2 : -2), y, "white")));
		if (has("cornflowers")) [-40, -20, 20, 40].forEach((dx) => parts.push(flower(X + dx, BAR, "blue")));
		if (has("clover")) {
			[-1, 1].forEach((side) => [0.35, 0.7].forEach((t) => parts.push(flower(...along(side, t), "pink"))));
		}
		if (has("crown")) {
			// A wreath where the pole and the crossbar meet, and a posy on top.
			for (let i = 0; i < 6; i++) {
				const a = (Math.PI * 2 * i) / 6 + Math.PI / 6;
				parts.push(flower(X + 8 * Math.cos(a), BAR + 8 * Math.sin(a), ["yellow", "white", "pink"][i % 3], 3.2));
			}
			parts.push(flower(X - 5, TOP + 5, "white"), flower(X + 5, TOP + 5, "pink"), flower(X, TOP, "yellow", 4));
		}
		if (has("ribbons")) {
			parts.push(
				`<line class="julafton-line" x1="${X}" y1="${TOP - 2}" x2="${X}" y2="${TOP - 14}"/>` +
					`<path class="julafton-pennant" d="M${X} ${TOP - 14}l20 3.5l-20 3.5z"/>` +
					`<line class="julafton-pennant-stripe" x1="${X + 0.5}" y1="${TOP - 10.5}" x2="${X + 17}" y2="${TOP - 10.5}"/>`
			);
		}

		box.innerHTML = `<svg viewBox="0 0 196 160" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">${parts.join("")}</svg>`;
		return box;
	},

	/* ----------------------------------------------------------- the clock
	 * Between jul and new year the candles are gone and a clock stands in
	 * their place, always a little before midnight. The minute hand moves
	 * five minutes a day (see clockModel), and the stretch of the rim it has
	 * left to travel is lit — so the days to nyårsafton can be read off the
	 * clock like the time. On the eve both hands are on twelve.
	 */

	renderClock(clock) {
		const CX = 98;
		const CY = 80;
		const R = 64;
		const f = (n) => n.toFixed(1);
		const at = (minutes, r) => {
			const a = (Math.PI * 2 * minutes) / 60 - Math.PI / 2;
			return [CX + r * Math.cos(a), CY + r * Math.sin(a)];
		};
		const minutes = 60 - clock.minutesToTwelve; // where the minute hand is
		const parts = [];

		parts.push(`<circle class="julafton-clock-rim" cx="${CX}" cy="${CY}" r="${R}"/>`);
		// What is left of the hour, lit along the rim.
		if (clock.minutesToTwelve > 0) {
			const [x1, y1] = at(minutes, R);
			const [x2, y2] = at(60, R);
			parts.push(`<path class="julafton-clock-left" d="M${f(x1)} ${f(y1)}A${R} ${R} 0 ${clock.minutesToTwelve > 30 ? 1 : 0} 1 ${f(x2)} ${f(y2)}"/>`);
		} else {
			parts.push(`<circle class="julafton-clock-left" cx="${CX}" cy="${CY}" r="${R}"/>`);
		}
		for (let h = 0; h < 12; h++) {
			const twelve = h === 0;
			const [x1, y1] = at(h * 5, R - (twelve ? 17 : 11));
			const [x2, y2] = at(h * 5, R - 6);
			parts.push(`<line class="julafton-clock-mark${twelve ? " julafton-clock-mark--twelve" : ""}" x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}"/>`);
		}
		// The hour hand sits just short of twelve, as far as the minutes say.
		const [hx, hy] = at(minutes / 12 + 55, R * 0.5);
		const [mx, my] = at(minutes, R * 0.78);
		parts.push(`<line class="julafton-clock-hand julafton-clock-hand--hour" x1="${CX}" y1="${CY}" x2="${f(hx)}" y2="${f(hy)}"/>`);
		parts.push(`<line class="julafton-clock-hand" x1="${CX}" y1="${CY}" x2="${f(mx)}" y2="${f(my)}"/>`);
		parts.push(`<circle class="julafton-clock-hub" cx="${CX}" cy="${CY}" r="4.5"/>`);

		const box = this.el("div", "julafton-candles julafton-clock");
		box.innerHTML = `<svg viewBox="0 0 196 160" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">${parts.join("")}</svg>`;
		return box;
	},

	/* ------------------------------------------------------- the fireworks
	 * Nyårsafton only. A layer over the whole row, behind the type: rockets
	 * go up one after another and burst, and where, how big, what colour and
	 * when are random. Sizes follow the height of the row, so it looks the
	 * same at any scale. Without animation there are a few bursts standing
	 * still, so the day still looks like the day.
	 */

	renderFireworks() {
		const layer = this.el("div", "julafton-fireworks");
		layer.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false"></svg>`;
		const svg = layer.firstChild;
		const still = !this.config.animate || (typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

		// getDom runs before the row is on the page, and the layer can only be
		// measured once it is.
		let tries = 0;
		const whenOnPage = (fn) => {
			if (layer.isConnected && layer.clientWidth > 0) fn();
			else if (++tries < 120) requestAnimationFrame(() => whenOnPage(fn));
		};

		if (still) {
			whenOnPage(() => {
				const { w, h } = this.fireworksSize(layer);
				[
					[0.1, 0.5, 0.34, 0],
					[0.24, 0.4, 0.28, 2],
					[0.4, 0.55, 0.3, 3],
					[0.62, 0.42, 0.3, 1],
					[0.78, 0.55, 0.34, 4],
					[0.91, 0.4, 0.28, 0]
				].forEach(([x, y, size, colour]) => svg.appendChild(this.burst(w * x, h * y, h * size, colour)));
			});
		} else {
			this.fireworksBox = layer;
			whenOnPage(() => this.startFireworks(layer));
		}
		return layer;
	},

	/** The layer's size in pixels; the drawing is in the same units. */
	fireworksSize(layer) {
		const w = layer.clientWidth;
		const h = layer.clientHeight;
		layer.firstChild.setAttribute("viewBox", `0 0 ${w} ${h}`);
		return { w, h };
	},

	/** One burst: rays out from a point, every other one a little shorter. */
	burst(x, y, size, colour) {
		const NS = "http://www.w3.org/2000/svg";
		const g = document.createElementNS(NS, "g");
		g.setAttribute("class", `julafton-burst julafton-burst--${colour % 5}`);
		g.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
		const rays = 12;
		for (let i = 0; i < rays; i++) {
			const a = (Math.PI * 2 * i) / rays;
			const r1 = size * 0.28;
			const r2 = size * (i % 2 === 0 ? 1 : 0.72);
			const ray = document.createElementNS(NS, "line");
			ray.setAttribute("x1", (r1 * Math.cos(a)).toFixed(1));
			ray.setAttribute("y1", (r1 * Math.sin(a)).toFixed(1));
			ray.setAttribute("x2", (r2 * Math.cos(a)).toFixed(1));
			ray.setAttribute("y2", (r2 * Math.sin(a)).toFixed(1));
			g.appendChild(ray);
			const spark = document.createElementNS(NS, "circle");
			spark.setAttribute("cx", (size * 1.12 * Math.cos(a + 0.26)).toFixed(1));
			spark.setAttribute("cy", (size * 1.12 * Math.sin(a + 0.26)).toFixed(1));
			spark.setAttribute("r", (size * 0.04 + 0.8).toFixed(1));
			g.appendChild(spark);
		}
		return g;
	},

	startFireworks(layer) {
		this.stopFireworks();
		const svg = layer.querySelector("svg");
		if (!svg || typeof svg.animate !== "function") return;
		const next = (delay) => {
			this.fireworksTimer = setTimeout(() => {
				if (layer.isConnected && !document.hidden && svg.childElementCount < 12) this.launch(layer, svg);
				// Mostly one at a time, now and then two close together.
				next(Math.random() < 0.3 ? 150 + Math.random() * 250 : 400 + Math.random() * 900);
			}, delay);
		};
		next(300);
	},

	stopFireworks() {
		clearTimeout(this.fireworksTimer);
		this.fireworksTimer = null;
	},

	launch(layer, svg) {
		const NS = "http://www.w3.org/2000/svg";
		const { w, h } = this.fireworksSize(layer);
		if (!w || !h) return;
		const x = w * (0.05 + Math.random() * 0.9);
		const y = h * (0.35 + Math.random() * 0.25);
		const size = h * (0.22 + Math.random() * 0.18);
		const colour = Math.floor(Math.random() * 5);
		const rise = 500 + Math.random() * 300;

		// The rocket: a short streak climbing to where it will burst.
		const rocket = document.createElementNS(NS, "line");
		rocket.setAttribute("class", `julafton-rocket julafton-burst--${colour}`);
		rocket.setAttribute("x1", x.toFixed(1));
		rocket.setAttribute("x2", x.toFixed(1));
		rocket.setAttribute("y1", "0");
		rocket.setAttribute("y2", (h * 0.09).toFixed(1));
		svg.appendChild(rocket);
		const up = rocket.animate(
			[
				{ transform: `translateY(${h.toFixed(1)}px)`, opacity: 0.9 },
				{ transform: `translateY(${y.toFixed(1)}px)`, opacity: 0.5 }
			],
			{ duration: rise, easing: "cubic-bezier(0.2, 0.7, 0.3, 1)", fill: "forwards" }
		);

		up.onfinish = () => {
			rocket.remove();
			if (!svg.isConnected) return;
			// The burst opens fast, hangs, and fades as it sinks a little.
			const holder = document.createElementNS(NS, "g");
			holder.appendChild(this.burst(x, y, size, colour));
			holder.style.transformOrigin = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
			svg.appendChild(holder);
			const life = 1500 + Math.random() * 900;
			const fade = holder.animate(
				[
					{ transform: "translateY(0) scale(0.08)", opacity: 1, easing: "cubic-bezier(0.1, 0.8, 0.3, 1)" },
					{ transform: "translateY(0) scale(1)", opacity: 1, offset: 0.35, easing: "ease-in" },
					{ transform: `translateY(${(h * 0.05).toFixed(1)}px) scale(1.08)`, opacity: 0 }
				],
				{ duration: life, fill: "forwards" }
			);
			fade.onfinish = () => holder.remove();
		};
	},

	/* ------------------------------------------------------------- the sun
	 * Midsommar's ornament, where the julstjärna is in December: the sun, small
	 * and pale-rayed in January and at its full size by midsommar.
	 */

	renderSun(dressed) {
		const C = 80;
		const rays = [];
		for (let i = 0; i < 12; i++) {
			const a = (Math.PI * 2 * i) / 12;
			const r1 = 44;
			const r2 = i % 2 === 0 ? 70 : 60;
			rays.push(
				`<line class="julafton-sun-ray" x1="${(C + r1 * Math.cos(a)).toFixed(1)}" y1="${(C + r1 * Math.sin(a)).toFixed(1)}" x2="${(C + r2 * Math.cos(a)).toFixed(1)}" y2="${(C + r2 * Math.sin(a)).toFixed(1)}"/>`
			);
		}
		const glow = `julafton-sunglow-${this.identifier}`;

		const box = this.el("div", "julafton-star julafton-sun");
		// A low winter sun in January, a full one by midsommar.
		box.style.setProperty("--jul-sun-size", (0.62 + 0.38 * dressed).toFixed(3));
		box.innerHTML =
			`<svg viewBox="0 0 160 160" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">` +
			`<defs><radialGradient id="${glow}">` +
			`<stop offset="0%" stop-color="var(--jul-sun)" stop-opacity="0.55"/>` +
			`<stop offset="100%" stop-color="var(--jul-sun)" stop-opacity="0"/>` +
			`</radialGradient></defs>` +
			`<circle cx="${C}" cy="${C}" r="78" fill="url(#${glow})"/>` +
			`<g class="julafton-sun-rays">${rays.join("")}</g>` +
			`<circle class="julafton-sun-disc" cx="${C}" cy="${C}" r="34"/>` +
			`</svg>`;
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
