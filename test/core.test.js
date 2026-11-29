/* Tests for julafton-core.js — `npm test` (node --test). */

const test = require("node:test");
const assert = require("node:assert/strict");
const C = require("../julafton-core.js");

/* ------------------------------------------------------------------ dates */

test("addDays and diffDays cross month, year and leap-day boundaries", () => {
	assert.equal(C.addDays("2026-11-27", 27), "2026-12-24");
	assert.equal(C.addDays("2026-12-24", 8), "2027-01-01");
	assert.equal(C.addDays("2028-02-28", 1), "2028-02-29");
	assert.equal(C.diffDays("2026-11-27", "2026-12-24"), 27);
	assert.equal(C.diffDays("2026-12-24", "2026-11-27"), -27);
	assert.equal(C.diffDays("2027-12-25", "2028-12-24"), 365); // 2028 is a leap year
	assert.equal(C.diffDays("2026-12-25", "2027-12-24"), 364);
});

test("dates are calendar dates, so a DST change cannot shift a day", () => {
	// Sweden moves the clocks on the last Sunday of March and October.
	assert.equal(C.diffDays("2027-03-27", "2027-03-29"), 2);
	assert.equal(C.diffDays("2027-10-30", "2027-11-01"), 2);
});

/* ---------------------------------------------------------------- advents */

test("first advent always falls between 27 November and 3 December", () => {
	for (let y = 2020; y <= 2060; y++) {
		const first = C.adventsOf(y)[0];
		assert.ok(first >= `${y}-11-27` && first <= `${y}-12-03`, `${y}: ${first}`);
		assert.equal(C.weekday(first), 0, `${y}: ${first} is not a Sunday`);
	}
});

test("the four advents are consecutive Sundays ending on the last before julafton", () => {
	for (let y = 2020; y <= 2060; y++) {
		const a = C.adventsOf(y);
		assert.equal(a.length, 4);
		for (let i = 1; i < 4; i++) assert.equal(C.diffDays(a[i - 1], a[i]), 7);
		for (const d of a) assert.equal(C.weekday(d), 0);
		const toEve = C.diffDays(a[3], `${y}-12-24`);
		assert.ok(toEve >= 0 && toEve <= 6, `${y}: fourth advent ${a[3]}`);
	}
});

test("known years", () => {
	assert.deepEqual(C.adventsOf(2026), ["2026-11-29", "2026-12-06", "2026-12-13", "2026-12-20"]);
	// 24 December is a Saturday: first advent is as early as it goes.
	assert.deepEqual(C.adventsOf(2022), ["2022-11-27", "2022-12-04", "2022-12-11", "2022-12-18"]);
	// 24 December is a Sunday: it is fourth advent as well, and first advent
	// is as late as it goes.
	assert.deepEqual(C.adventsOf(2023), ["2023-12-03", "2023-12-10", "2023-12-17", "2023-12-24"]);
	assert.equal(C.adventsOf(2028)[3], "2028-12-24");
});

test("ordinals are Swedish", () => {
	assert.deepEqual([1, 2, 3, 4].map(C.ordinal), ["1:a", "2:a", "3:e", "4:e"]);
});

/* ------------------------------------------------------------------ count */

test("the reference day: 27 November 2026", () => {
	const v = C.computeView("2026-11-27");
	assert.equal(v.state, "countdown");
	assert.equal(v.days, 27);
	assert.equal(v.line, "27 dagar till julafton");
	assert.equal(v.adventLine, "1:a advent på söndag");
	assert.equal(v.candles.filter((c) => c.lit).length, 0);
});

test("the day before is singular", () => {
	const v = C.computeView("2026-12-23");
	assert.equal(v.days, 1);
	assert.equal(v.line, "1 dag till julafton");
});

test("julafton itself says idag and does not count", () => {
	const v = C.computeView("2026-12-24");
	assert.equal(v.state, "julafton");
	assert.equal(v.days, 0);
	assert.equal(v.line, "Idag är det julafton!");
	assert.equal(v.adventLine, "God jul!");
	assert.equal(v.candles.filter((c) => c.lit).length, 4);
	assert.equal(v.showCandles, true);
});

test("when julafton is also fourth advent, it says so", () => {
	const v = C.computeView("2023-12-24");
	assert.equal(v.state, "julafton");
	assert.equal(v.adventLine, "Idag är det även 4:e advent");
	assert.equal(v.candles.filter((c) => c.lit).length, 4);
});

test("between julafton and new year it counts down to nyårsafton", () => {
	const christmasDay = C.computeView("2026-12-25");
	assert.equal(christmasDay.state, "after");
	assert.equal(christmasDay.target, "2026-12-31");
	assert.equal(christmasDay.days, 6);
	assert.equal(christmasDay.line, "6 dagar till nyårsafton");
	assert.equal(christmasDay.adventLine, "God jul!");

	// The candles belong to advent, and advent is over.
	assert.equal(christmasDay.showCandles, false);
	assert.deepEqual(christmasDay.candles, []);

	assert.equal(C.computeView("2026-12-28").adventLine, "God fortsättning!");
	assert.equal(C.computeView("2026-12-30").line, "1 dag till nyårsafton");

	// The clock: five minutes closer to midnight every day.
	assert.equal(christmasDay.clock.minutesToTwelve, 30);
	assert.equal(C.computeView("2026-12-30").clock.minutesToTwelve, 5);
	assert.equal(C.computeView("2026-12-31").clock.minutesToTwelve, 0);
	assert.equal(C.computeView("2026-12-24").clock, null);
	assert.equal(C.computeView("2027-01-01").clock, null);

	const eve = C.computeView("2026-12-31");
	assert.equal(eve.state, "nyarsafton");
	assert.equal(eve.line, "Idag är det nyårsafton!");
	assert.equal(eve.adventLine, "Gott nytt år!");
});

test("the new year gets a week of Gott nytt år, with or without midsommar", () => {
	for (const options of [{}, { midsommar: false }]) {
		for (const d of ["2027-01-01", "2027-01-04", "2027-01-07"]) {
			const v = C.computeView(d, options);
			assert.equal(v.state, "nyar", d);
			assert.equal(v.line, "Gott nytt år!", d);
			assert.equal(v.adventLine, null, d);
			assert.equal(v.showCandles, false, d);
		}
	}
	// Without midsommar, the long quiet stretch starts on 8 January.
	const quiet = C.computeView("2027-01-08", { midsommar: false });
	assert.equal(quiet.state, "quiet");
	assert.equal(quiet.line, "350 dagar till julafton");
});

test("in August it is quiet; in late October it wakes up", () => {
	assert.equal(C.computeView("2027-08-15").state, "quiet");
	// wakeUpDays is 60, counted inclusively: 24 October is the last quiet day
	// and 25 October, exactly 60 days out, is the first full row.
	assert.equal(C.computeView("2027-10-24").state, "quiet");
	assert.equal(C.computeView("2027-10-24").days, 61);
	assert.equal(C.computeView("2027-10-25").state, "countdown");
	assert.equal(C.computeView("2027-10-25").days, 60);
});

test("wakeUpDays is configurable, and the day it names is already awake", () => {
	assert.equal(C.computeView("2026-11-27", { wakeUpDays: 27 }).state, "countdown");
	assert.equal(C.computeView("2026-11-27", { wakeUpDays: 26 }).state, "quiet");
	assert.equal(C.computeView("2026-03-01", { wakeUpDays: 400, midsommar: false }).state, "countdown");
	assert.equal(C.computeView("2026-12-23", { wakeUpDays: 0 }).state, "quiet");
});

/* ------------------------------------------------------------ advent line */

test("the advent line names the next advent, and today's when it is one", () => {
	// 2026: advents on 29 Nov, 6, 13 and 20 December.
	assert.equal(C.computeView("2026-11-22").adventLine, "1:a advent om 7 dagar");
	assert.equal(C.computeView("2026-11-23").adventLine, "1:a advent på söndag");
	assert.equal(C.computeView("2026-11-29").adventLine, "Idag är det 1:a advent");
	assert.equal(C.computeView("2026-11-30").adventLine, "2:a advent på söndag");
	assert.equal(C.computeView("2026-12-06").adventLine, "Idag är det 2:a advent");
	assert.equal(C.computeView("2026-12-13").adventLine, "Idag är det 3:e advent");
	assert.equal(C.computeView("2026-12-20").adventLine, "Idag är det 4:e advent");
});

test("after fourth advent there is no next one, so it talks about the candles", () => {
	assert.equal(C.computeView("2026-12-21").adventLine, "Alla fyra ljusen brinner");
	assert.equal(C.computeView("2026-12-23").adventLine, "Alla fyra ljusen brinner");
});

test("the advent line never says 'på söndag' about a Sunday a full week away", () => {
	for (let y = 2020; y <= 2040; y++) {
		const advents = C.adventsOf(y);
		for (let d = C.addDays(advents[0], -20); d < `${y}-12-24`; d = C.addDays(d, 1)) {
			const line = C.adventLine(d, advents);
			if (/på söndag/.test(line)) {
				const next = advents.find((a) => a > d);
				assert.ok(C.diffDays(d, next) <= 6, `${d}: ${line}`);
			}
		}
	}
});

/* --------------------------------------------------------------- candles */

test("one more candle is lit on each advent", () => {
	const lit = (date) => C.computeView(date).candles.filter((c) => c.lit).length;
	assert.equal(lit("2026-11-28"), 0); // the day before first advent
	assert.equal(lit("2026-11-29"), 1); // first advent
	assert.equal(lit("2026-12-05"), 1);
	assert.equal(lit("2026-12-06"), 2);
	assert.equal(lit("2026-12-13"), 3);
	assert.equal(lit("2026-12-20"), 4);
	assert.equal(lit("2026-12-24"), 4);
});

test("unlit candles stand at full height; lit ones burn down in order", () => {
	const before = C.computeView("2026-11-28").candles;
	assert.deepEqual(
		before.map((c) => c.height),
		[1, 1, 1, 1]
	);

	const eve = C.computeView("2026-12-24").candles;
	for (let i = 1; i < 4; i++) {
		assert.ok(eve[i].height > eve[i - 1].height, `candle ${i + 1} should be taller than candle ${i}`);
	}
	// The first candle has had 25 days and is the shortest; the fourth was lit
	// four days ago and is nearly full.
	assert.equal(eve[0].daysLit, 25);
	assert.equal(eve[3].daysLit, 4);
	assert.ok(eve[0].height > C.MIN_HEIGHT);
});

test("a candle is lit from the moment it is lit, and never burns out", () => {
	assert.equal(C.candleHeight(0), 1);
	assert.equal(C.candleHeight(7), 1 - C.BURN_PER_WEEK);
	assert.ok(C.candleHeight(1000) === C.MIN_HEIGHT);
	// Over the longest possible advent (first advent 27 Nov to julafton) the
	// first candle never reaches the floor, so the staircase always reads.
	assert.ok(C.candleHeight(27) > C.MIN_HEIGHT);
});

test("the candle model carries its own advent date", () => {
	const candles = C.computeView("2026-12-14").candles;
	assert.deepEqual(
		candles.map((c) => c.date),
		C.adventsOf(2026)
	);
	assert.deepEqual(
		candles.map((c) => c.index),
		[1, 2, 3, 4]
	);
});

/* -------------------------------------------------------------- the sweep */

test("every day of twenty years produces a sane view", () => {
	const states = new Set();
	for (let d = "2024-01-01"; d < "2044-01-01"; d = C.addDays(d, 1)) {
		const v = C.computeView(d);
		states.add(v.state);
		assert.ok(typeof v.line === "string" && v.line.length > 0, d);
		assert.ok(v.days >= 0, d);
		assert.ok(v.target > d || ["julafton", "midsommar", "nyarsafton", "nyar"].includes(v.state), d);
		assert.equal(v.pole !== null, v.season === "midsommar", d);
		assert.equal(v.candles.length, v.showCandles ? 4 : 0, d);
		if (v.state === "countdown") assert.equal(v.days, C.diffDays(d, `${d.slice(0, 4)}-12-24`));
	}
	assert.deepEqual([...states].sort(), ["after", "countdown", "julafton", "midsommar", "midsommar-countdown", "nyar", "nyarsafton", "quiet"]);
});

/* -------------------------------------------------------------- midsommar */

test("midsommarafton is the Friday on 19–25 June", () => {
	for (let y = 2020; y <= 2060; y++) {
		const eve = C.midsommaraftonOf(y);
		assert.equal(C.weekday(eve), 5, `${y}: ${eve} is not a Friday`);
		assert.ok(eve >= `${y}-06-19` && eve <= `${y}-06-25`, `${y}: ${eve}`);
	}
	assert.equal(C.midsommaraftonOf(2026), "2026-06-19");
	assert.equal(C.midsommaraftonOf(2027), "2027-06-25");
	assert.equal(C.midsommaraftonOf(2028), "2028-06-23");
});

test("the midsommar countdown starts on 8 January and names the eve", () => {
	// Midsommarafton 2027 is 25 June.
	assert.equal(C.computeView("2027-01-07").state, "nyar");
	const first = C.computeView("2027-01-08");
	assert.equal(first.state, "midsommar-countdown");
	assert.equal(first.season, "midsommar");
	assert.equal(first.days, 168);
	assert.equal(first.line, "168 dagar till midsommar");
	assert.equal(first.adventLine, "Midsommarafton är fredag 25 juni");
	assert.equal(first.showCandles, false);
	assert.equal(first.pole.dressed, 0);

	assert.equal(C.computeView("2027-06-19").adventLine, "Midsommarafton är på fredag");
	const dayBefore = C.computeView("2027-06-24");
	assert.equal(dayBefore.line, "1 dag till midsommar");
	assert.equal(dayBefore.adventLine, "Midsommarafton är i morgon");
});

test("midsommarWakeUpDays overrides the 8 January start", () => {
	assert.equal(C.computeView("2027-04-25", { midsommarWakeUpDays: 60 }).state, "quiet");
	const first = C.computeView("2027-04-26", { midsommarWakeUpDays: 60 });
	assert.equal(first.line, "60 dagar till midsommar");
	assert.equal(first.pole.dressed, 0);
	assert.equal(C.computeView("2027-06-25", { midsommarWakeUpDays: 60 }).pole.dressed, 1);
});

test("the eve and midsommardagen have no number, and then it is over", () => {
	const eve = C.computeView("2027-06-25");
	assert.equal(eve.state, "midsommar");
	assert.equal(eve.line, "Idag är det midsommarafton!");
	assert.equal(eve.adventLine, "Glad midsommar!");
	assert.equal(eve.pole.dressed, 1);
	assert.deepEqual(eve.pole.on, C.POLE_STEPS);
	assert.ok(eve.pole.on.includes("ribbons"));

	const day = C.computeView("2027-06-26");
	assert.equal(day.state, "midsommar");
	assert.equal(day.line, "Glad midsommar!");
	assert.equal(day.pole.dressed, 1);

	const after = C.computeView("2027-06-27");
	assert.equal(after.state, "quiet");
	assert.equal(after.season, "jul");
	assert.equal(after.pole, null);
});

test("the pole's steps are done in order and never undone", () => {
	assert.equal(new Set(C.POLE_STEPS).size, C.POLE_STEPS.length);
	const bare = C.poleModel(168, 168);
	assert.equal(bare.dressed, 0);
	assert.deepEqual(bare.on, []);

	let prev = bare;
	for (let days = 167; days >= 0; days--) {
		const p = C.poleModel(days, 168);
		assert.ok(p.step >= prev.step, `step at ${days}`);
		assert.deepEqual(p.on, C.POLE_STEPS.slice(0, p.step), `order at ${days}`);
		// The ribbons are for the day itself.
		assert.equal(p.on.includes("ribbons"), days === 0, `ribbons at ${days}`);
		prev = p;
	}
	assert.deepEqual(prev.on, C.POLE_STEPS);
});

test("exactly one new thing happens to the pole every week, every year", () => {
	for (let y = 2024; y <= 2060; y++) {
		const eve = C.midsommaraftonOf(y);
		// Walk back from the eve a week at a time to 8 January.
		let later = C.computeView(eve).pole.step;
		assert.equal(later, C.POLE_STEPS.length);
		for (let d = C.addDays(eve, -7); d >= `${y}-01-08`; d = C.addDays(d, -7)) {
			const pole = C.computeView(d).pole;
			assert.equal(pole.step, later - 1, `${d}: not one step behind the week after`);
			// And it holds still within the week.
			assert.equal(C.computeView(C.addDays(d, 6)).pole.step, pole.step, `${d}: changed midweek`);
			later = pole.step;
		}
		assert.ok(later <= 1, `${y}: ${later} steps already done in the first full week`);
		assert.equal(C.computeView(`${y}-01-08`).pole.step, 0, `${y}: not bare on 8 January`);
	}
});

test("a shorter season takes the same steps in bigger strides", () => {
	const steps = [];
	for (let days = 60; days >= 0; days--) steps.push(C.poleModel(days, 60).step);
	assert.equal(steps[0], 0);
	assert.equal(steps[60], C.POLE_STEPS.length);
	for (let i = 1; i < steps.length; i++) assert.ok(steps[i] >= steps[i - 1]);
});

test("midsommar can be switched off, and never touches the jul states", () => {
	assert.equal(C.computeView("2027-06-20", { midsommar: false }).state, "quiet");
	assert.equal(C.computeView("2027-06-25", { midsommar: false }).line, "182 dagar till julafton");
	assert.equal(C.computeView("2026-12-13").season, "jul");
});

test("todayIn returns a calendar date in the given zone", () => {
	// 23:30 UTC on 23 December is already Christmas Eve in Stockholm.
	const late = new Date("2026-12-23T23:30:00Z");
	assert.equal(C.todayIn("Europe/Stockholm", late), "2026-12-24");
	assert.equal(C.todayIn("UTC", late), "2026-12-23");
});
