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
		const view = JulaftonCore.computeView(this.today(), {
			wakeUpDays: this.config.wakeUpDays,
			midsommar: this.config.midsommar,
			midsommarWakeUpDays: this.config.midsommarWakeUpDays
		});
		const summer = view.season === "midsommar";
		const root = this.el("div", `julafton julafton--${view.state}${summer ? " julafton--summer" : ""}`);

		if (view.state === "quiet" && this.config.quietMode === "hidden") return root;
		if (this.config.animate) root.classList.add("julafton--animate");
		if (this.config.scale !== 1) root.style.setProperty("--jul-scale", String(this.config.scale));

		const row = this.el("div", "julafton-row");
		row.setAttribute("role", "img");
		row.setAttribute("aria-label", this.label(view));

		// The candle box is always in the row, empty when there is nothing to
		// light, so the count keeps the middle of the row all year.
		// At midsommar the pole stands where the candles do.
		const candles = this.config.showCandles && view.showCandles ? view.candles : [];
		if (this.config.showCandles) row.appendChild(summer ? this.renderPole(view.pole) : this.renderCandles(candles));

		const text = this.el("div", "julafton-text");
		text.appendChild(this.el("div", "julafton-count", view.line));
		if (this.config.showAdventLine && view.adventLine) {
			text.appendChild(this.el("div", "julafton-advent", view.adventLine));
		}
		row.appendChild(text);

		if (this.config.showStar) row.appendChild(summer ? this.renderSun() : this.renderStar());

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
		return box;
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
	 * job: bare when the countdown wakes, then dressed a step a week —
	 * leaves up the pole, leaves along the crossbar, garlands from the top,
	 * the two rings, flowers, and ribbons on the day — so how close midsommar is can be read off it.
	 * What is on the pole on a given day is decided by poleModel in the
	 * core; this only draws it.
	 */

	renderPole(pole) {
		const X = 98; // the pole
		const FOOT = 148;
		const TOP = 10;
		const BAR = 46; // the crossbar's height
		const HALF = 46; // and how far it reaches each side
		const RING = 68; // the centre of a ring
		const f = (n) => n.toFixed(1);
		const leaf = (x, y, angle, big) =>
			`<ellipse class="julafton-leaf${big ? " julafton-leaf--light" : ""}" cx="${f(x)}" cy="${f(y)}" rx="6.2" ry="3" transform="rotate(${f(angle)} ${f(x)} ${f(y)})"/>`;
		const flower = (x, y, k) =>
			`<circle class="julafton-flower julafton-flower--${k % 4}" cx="${f(x)}" cy="${f(y)}" r="3.4"/>` +
			`<circle class="julafton-flower-eye" cx="${f(x)}" cy="${f(y)}" r="1.3"/>`;

		this.stopDrips();
		this.candleBox = null;
		const box = this.el("div", "julafton-candles julafton-pole");
		const parts = [];

		parts.push(`<rect class="julafton-grass" x="48" y="${FOOT}" width="100" height="8" rx="4"/>`);
		parts.push(`<rect class="julafton-wood" x="${X - 2.5}" y="${TOP}" width="5" height="${FOOT - TOP}" rx="2.5"/>`);
		parts.push(`<rect class="julafton-wood" x="${X - HALF}" y="${BAR - 2}" width="${HALF * 2}" height="4" rx="2"/>`);

		// Leaves wound up the pole, from the foot.
		const UP = JulaftonCore.POLE.leaves;
		for (let i = 0; i < pole.leaves; i++) {
			const y = FOOT - 5 - (i * (FOOT - TOP - 8)) / (UP - 1);
			const side = i % 2 === 0 ? 1 : -1;
			parts.push(leaf(X + side * 3.4, y, side * -38, i % 3 === 0));
		}

		// Then out along the crossbar, from the middle.
		const OUT = JulaftonCore.POLE.crossbar;
		for (let i = 0; i < pole.crossbar; i++) {
			const dx = 7 + (i * (HALF - 9)) / (OUT - 1);
			const tip = i % 2 === 0 ? -1 : 1;
			parts.push(leaf(X + dx, BAR + tip * 1.6, tip * 28, i % 3 === 1));
			parts.push(leaf(X - dx, BAR + tip * 1.6, tip * -28, i % 3 === 1));
		}

		// Then two garlands, from the top of the pole down to the ends of
		// the crossbar: the lines go up first and the leaves follow them down.
		if (pole.garland > 0) {
			const DOWN = JulaftonCore.POLE.garland;
			const x1 = HALF - 1;
			const y0 = TOP + 5;
			[-1, 1].forEach((side) => {
				parts.push(`<line class="julafton-line" x1="${X}" y1="${y0}" x2="${X + side * x1}" y2="${BAR}"/>`);
				for (let i = 0; i < pole.garland; i++) {
					const t = (i + 1) / (DOWN + 1);
					parts.push(leaf(X + side * x1 * t, y0 + (BAR - y0) * t, side * 38 + (i % 2 === 0 ? 55 : -55) * side, i % 2 === 1));
				}
			});
		}

		// The rings, hung from the ends of the crossbar: left first.
		const ringFlowers = Math.round((pole.flowers / JulaftonCore.POLE.flowers) * 3);
		[-1, 1].slice(0, pole.wreaths).forEach((side, n) => {
			const cx = X + side * (HALF - 8);
			const ring = [];
			ring.push(`<rect class="julafton-wood" x="${f(cx - 0.8)}" y="${BAR}" width="1.6" height="${RING - 12 - BAR}"/>`);
			ring.push(`<circle class="julafton-ring" cx="${f(cx)}" cy="${RING}" r="11"/>`);
			for (let i = 0; i < 10; i++) {
				const a = (Math.PI * 2 * i) / 10;
				ring.push(leaf(cx + 11 * Math.cos(a), RING + 11 * Math.sin(a), (a * 180) / Math.PI + 70, i % 2 === 0));
			}
			for (let i = 0; i < ringFlowers; i++) {
				const a = Math.PI * (0.5 + (i - 1) * 0.42);
				ring.push(flower(cx + 11 * Math.cos(a), RING + 11 * Math.sin(a), i + n));
			}
			if (pole.ribbons) {
				ring.push(`<path class="julafton-ribbon julafton-ribbon--blue" d="M${f(cx - 2)} ${RING + 11}q-4 9 -1 17"/>`);
				ring.push(`<path class="julafton-ribbon julafton-ribbon--yellow" d="M${f(cx + 2)} ${RING + 11}q4 9 1 17"/>`);
			}
			// Each ring swings from the point it hangs by, on its own clock.
			parts.push(
				`<g class="julafton-swing" style="animation-delay:${(n * -2.3).toFixed(1)}s;transform-origin:${f(cx)}px ${BAR}px">${ring.join("")}</g>`
			);
		});

		// Flowers last: up the pole, along the bar, and a posy at the top.
		const spots = [
			[X, TOP + 2],
			[X - 30, BAR],
			[X + 30, BAR],
			[X, BAR],
			[X + 2, 84],
			[X - 2, 112],
			[X - 16, BAR - 1],
			[X + 16, BAR + 1],
			[X + 2, 134],
			[X - 2, 62],
			[X - 5, TOP + 6],
			[X + 5, TOP + 6]
		];
		spots.slice(0, pole.flowers).forEach(([x, y], k) => parts.push(flower(x, y, k)));

		box.innerHTML = `<svg viewBox="0 0 196 160" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">${parts.join("")}</svg>`;
		return box;
	},

	/* ------------------------------------------------------------- the sun
	 * Midsommar's ornament, where the julstjärna is in December: the sun that
	 * hardly sets. Fixed, like the star — the pole does the talking.
	 */

	renderSun() {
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
