# MMM-Julafton

A [MagicMirror²](https://magicmirror.builders/) module that counts down to julafton, as one wide row: four advent candles on the left, the count in the middle, a julstjärna on the right.

The candles are not decoration. One is lit per advent that has passed, and each burns down from the Sunday it was lit, so the four stand as a staircase that says where in advent you are — readable across a room, without reading the words.

When the new year is a week old the same row starts counting down to midsommar instead, with a midsommarstång where the candles stand: nothing but snow on 8 January, then the pole, then the crossbar, and something new every week until the eve.

There is no API and no network. Julafton is 24 December, first advent is the fourth Sunday before Christmas Day, midsommarafton is the Friday on 19–25 June, and everything else follows by arithmetic.

## What it shows

| When | The row |
| --- | --- |
| Late October to 23 December | Candles, **"27 dagar till julafton"**, and a smaller line naming the next advent: "1:a advent på söndag", "Idag är det 2:a advent". After fourth advent there is no next one to name, so it says "Alla fyra ljusen brinner". |
| 24 December | **"Idag är det julafton!"** — no number. All four candles lit and burnt down. When julafton is also fourth advent (2023, 2028, 2034 …) the line below says so. |
| 25–30 December | The candles go — they belong to advent, and advent is over — and a clock takes their place, counting down to the next thing: **"6 dagar till nyårsafton"**. Below it, "God jul!", then "God fortsättning!". |
| 31 December | **"Idag är det nyårsafton!"**, and "Gott nytt år!" below it. The clock is on twelve, and fireworks go up across the whole row. |
| 1–7 January | **"Gott nytt år!"**, for a week. |
| 8 January to the day before midsommarafton | The midsommarstång, **"12 dagar till midsommar"**, and a smaller line saying when the eve is: "Midsommarafton är fredag 25 juni", "på fredag", "i morgon". A sun where the star hangs. |
| Midsommarafton and midsommardagen | **"Idag är det midsommarafton!"**, then **"Glad midsommar!"** — no number, and the pole fully dressed with ribbons. The day after, the row goes back to counting to julafton. |
| The day after midsommardagen to late October | One dim line and a small star, counting to julafton. The module keeps its place without asking for attention, and grows into the full row by itself 60 days out — around 25 October. Set `quietMode: "hidden"` to give the space back instead. |

## Screenshots

![Three lit advent candles with melted wax running down them and a fourth still dark, "11 dagar till julafton" in gold, "Idag är det 3:e advent" below it, and a seven-pointed star](docs/row.png)

Every state, rendered by `preview.html` at the mirror's own width and typography:

![The row in every state: before first advent, first advent, third advent, after fourth advent, the day before, julafton, julafton that is also fourth advent, the clock counting down to nyårsafton on three days, nyårsafton with fireworks across the row, the first week of the year, August, and fifteen from midsommar: the empty snow in January, the pole, the crossbar, twine, lines and hoops, the thaw, the first spring flowers, green grass, leaves up the pole, leaves along the crossbar and garlands, the rings, the summer flowers, the last week, midsommarafton and midsommardagen](docs/states.png)

And in place on a portrait 1080×1920 mirror, in the bottom bar above the news:

![The whole mirror, with the advent row running the full width above the news ticker](docs/mirror.png)

## Installation

```bash
cd ~/MagicMirror/modules
git clone https://github.com/htilly/MMM-Julafton.git
```

There are no npm dependencies, so there is nothing to `npm install`, and no node_helper — the module is a core file, a front-end file and a stylesheet.

## Configuration

It is a wide, short row, so it wants a full-width region — `bottom_bar`, `top_bar` or `middle_center`, rather than a corner.

```js
{
	module: "MMM-Julafton",
	position: "bottom_bar"
}
```

The defaults need no configuration to look right. Everything below is optional.

| Option | Default | Description |
| --- | --- | --- |
| `showCandles` | `true` | The four advent candles — and whatever stands in their place the rest of the year: the clock between jul and new year, the pole before midsommar. Turning them off leaves the count and the star, and the row keeps its balance: the count stays on the middle of the row. |
| `showStar` | `true` | The julstjärna — and in its place the sun before midsommar. On nyårsafton the star slot is left empty and the fireworks fill the row; `showStar: false` turns them off too. |
| `showAdventLine` | `true` | The smaller line under the count ("1:a advent på söndag"). |
| `animate` | `true` | A slow flicker in the candle glow, each flame on its own clock; the fireworks on nyårsafton; the swing of the rings on the pole. Also off automatically when the system asks for reduced motion — the fireworks then stand still. |
| `drips` | `true` | Melted wax that now and then runs down a burning candle: a bead pulls out of the wax cap, runs down in fits and starts, sets, and after a while thins away. Where, when and how far are random. Needs `animate`, and is off with reduced motion. |
| `flutter` | `true` | Now and then a draught goes by, in one of four ways: a gust that leans a flame over and back past upright, a quick small shudder, a long steady lean that holds and eases back, or a gutter where it ducks almost out and pops back. About half the time it catches the candles next to it a beat later. Which kind, which candle, which way, when and how hard are all random. Needs `animate`, and is off with reduced motion. |
| `wakeUpDays` | `60` | How many days out julafton has to be for the full row to appear, counted inclusively. Before that, see `quietMode`. |
| `midsommar` | `true` | Count down to midsommar as well, with the midsommarstång. `false` leaves the dim line counting to julafton from 8 January to late October. |
| `midsommarWakeUpDays` | `null` | How many days before midsommarafton the midsommar row appears. `null` means 8 January, when the week of "Gott nytt år!" is over; `60` would be two months. There is nothing but snow on the first day and a fully dressed pole on the eve, whatever the length. |
| `quietMode` | `"small"` | What the long stretch of the year looks like. `"small"`: a dim one-line countdown and a small star. `"hidden"`: nothing at all. |
| `scale` | `1` | Shrinks the whole row — candles, type and star together — for a mirror with no full-height band to spare. `1` is the design size; `0.65` is about two thirds. It scales the row, it does not re-proportion it. |
| `header` | `""` | Header text above the module. Empty by default — the row says what it is, and a header would only add a line. |
| `timeZone` | `"Europe/Stockholm"` | The time zone that decides when the day changes. The row updates once, at midnight. |
| `debugDate` | `null` | Pretend today is this date (`"YYYY-MM-DD"`), to preview a state on the mirror. `"2026-12-13"` shows three candles, `"2026-12-24"` shows julafton. Leave unset in normal use. |

## The candles

One candle is lit per advent passed, so before first advent all four are dark and at full height: nothing has started yet. A dark candle gets a wick, so four of them read as candles rather than as a fence.

From the Sunday it is lit, a candle loses a seventh of its wax a week — about a pixel a day, invisible between one morning and the next and plain over a week. The rate is floored, so the first candle is still obviously a candle on julafton and the staircase always reads. The arithmetic is `candleHeight` in `julafton-core.js` and is covered by tests.

A lit candle is drawn as a warm halo around a small bright flame. The flames drift slowly on their own clocks, and every 13 to 23 seconds, at random, a draught goes by — a gust, a shudder, a long lean or a near-gutter, in either direction and at any strength — often taking the neighbouring candles with it. On a dark screen behind glass it is the glow that reads as fire, and it survives the loss of fine detail.

A lit candle also wears its melted wax: a cap over the top that overhangs the sides, slim lobes hanging from it, and a little pooled at the foot, all a shade deeper than the candle (`--jul-molten`). Its shape comes from the candle's number and age, so it holds still through the day and has run a little differently by the next morning. With `drips` on, a new drip now and then pulls out of the cap and runs down.

## The new-year clock

From juldagen the candles are gone and a clock stands where they stood, always a little before midnight. The minute hand moves five minutes a day — half past eleven on juldagen with six days to go, five to twelve on 30 December — and the stretch of the rim it has left to travel is lit, so the days to nyårsafton can be read off it like the time. On nyårsafton both hands are on twelve and the whole rim is lit.

That day the star goes and fireworks fill the whole row, behind the type: rockets go up one after another and burst, and where, how big, what colour and when are random. Their size follows the height of the row, so `scale` shrinks them too. From 1 January the star is back, for the week of "Gott nytt år!".

## The midsommarstång

The pole does for midsommar what the candles do for advent. On 8 January there is only the snow where it will stand; a week later the pole is raised, then the crossbar goes on, and every week — on the Friday, counted back from midsommarafton — one more thing has happened to it or around it, so how far off midsommar is can be read off it. The steps follow the season as much as the work:

| Week | Roughly | What is new |
| --- | --- | --- |
| 0 | 8 January | Nothing yet: only the snow where the pole will stand. |
| 1 | mid January | The pole is raised — just a pole, with snow on its top. |
| 2 | January | The crossbar goes on. |
| 3 | late January | Twine wound round them both, to take the leaves. |
| 4 | early February | Two lines rigged from the top to the ends of the crossbar. |
| 5–6 | February | A bare hoop hung from the crossbar, then its pair. |
| 7–8 | around 1 March | The thaw: the snow goes from the pole, then from the ground. |
| 9–10 | March | Snödroppar at the foot, then krokus. |
| 11–12 | early April | The grass turns green, then vitsippor in it. |
| 13–15 | April | Birch leaves wound up the pole: the foot, halfway, the top. |
| 16–17 | around 1 May | Leaves out along the crossbar, then down the two lines. |
| 18–19 | May | The hoops dressed into rings, one at a time. |
| 20 | late May | Prästkragar on the pole. |
| 21 | early June | Blåklint on the crossbar and the rings. |
| 22 | June | Rödklöver on the garlands and the rings. |
| 23 | the last week | Smörblommor, a posy at the top and a wreath where the pole and the crossbar meet. |
| 24 | midsommarafton | Blue and yellow ribbons from the rings, and a pennant at the top. |

The list is `POLE_STEPS` in `julafton-core.js`, and a test checks, for every year to 2060, that exactly one new thing happens each week. In a leap year with a late midsommar there are 25 weeks, and the snow lies empty one week longer. A shorter season set with `midsommarWakeUpDays` takes the same steps in bigger strides.

The sun grows too: small in January, full size by midsommar. With `animate` on, the rings swing slightly and its rays turn very slowly.

Midsommarafton is the Friday that falls on 19–25 June. Tests check that for every year from 2020 to 2060.

## Advent

First advent is the fourth Sunday before Christmas Day — equivalently, the last Sunday on or before 24 December, less three weeks. It therefore always falls between 27 November and 3 December, and in years when 24 December is itself a Sunday it is both fourth advent and julafton. Tests check both invariants for every year from 2020 to 2060.

Ordinals are written the Swedish way: 1:a, 2:a, 3:e, 4:e.

## Design

It is built for a portrait 1080×1920 mirror behind glass, which eats fine detail and low contrast. So: no hairlines, no borders, and nothing that depends on hue alone — "lit" and "unlit" differ in colour *and* brightness, with unlit wax a neutral grey rather than a dark gold.

Two golds carry the whole thing. A deep brass for what is always there (the holder, the star) and a bright one for what is alight (the flames, the lit wax, the count). The candles and the star are SVG, drawn from the model rather than from images or emoji, so they stay crisp at any size and take their colours from CSS custom properties on `.MMM-Julafton` — override those to retheme.

Midsommar has its own colours — leaf greens, a pale green-white for the type, a yellow sun — set on `.julafton--summer`, so it never reads as jul in June.

The row scales with the viewport from one measure, `--jul-unit`, so it keeps its shape on a mirror of any width.

## Development

```bash
npm test
```

Runs the date logic through Node's built-in test runner, including a sweep over every day of twenty years.

`preview.html` renders every state at the mirror's real width and typography, without touching `config.js`. It is not loaded by MagicMirror:

```bash
cd ~/MagicMirror
chromium --headless --disable-gpu --hide-scrollbars \
  --window-size=1080,6700 --screenshot=/tmp/julafton.png \
  modules/MMM-Julafton/preview.html
```

Files:

- `MMM-Julafton.js` — the front-end module: the SVG for the candles, the star, the clock, the fireworks, the pole and the sun, and nothing else.
- `julafton-core.js` — the dates, the states and the Swedish copy. Shared with the tests, no side effects.
- `MMM-Julafton.css` — styles.
