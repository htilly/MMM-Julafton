# MMM-Julafton

A [MagicMirror²](https://magicmirror.builders/) module that counts down to julafton, as one wide row: four advent candles on the left, the count in the middle, a julstjärna on the right.

The candles are not decoration. One is lit per advent that has passed, and each burns down from the Sunday it was lit, so the four stand as a staircase that says where in advent you are — readable across a room, without reading the words.

From late April the same row counts down to midsommar instead, with a midsommarstång where the candles stand: bare two months out, then dressed layer by layer as the eve comes closer.

There is no API and no network. Julafton is 24 December, first advent is the fourth Sunday before Christmas Day, midsommarafton is the Friday on 19–25 June, and everything else follows by arithmetic.

## What it shows

| When | The row |
| --- | --- |
| Late October to 23 December | Candles, **"27 dagar till julafton"**, and a smaller line naming the next advent: "1:a advent på söndag", "Idag är det 2:a advent". After fourth advent there is no next one to name, so it says "Alla fyra ljusen brinner". |
| 24 December | **"Idag är det julafton!"** — no number. All four candles lit and burnt down. When julafton is also fourth advent (2023, 2028, 2034 …) the line below says so. |
| 25–31 December | The count rolls over to next year's julafton, and the candles go: they belong to advent, and advent is over. Below it, "God jul!", then "God fortsättning!", then "Gott nytt år!". |
| 60 days before midsommarafton, to the day before | The midsommarstång, **"12 dagar till midsommar"**, and a smaller line saying when the eve is: "Midsommarafton är fredag 25 juni", "på fredag", "i morgon". A sun where the star hangs. |
| Midsommarafton and midsommardagen | **"Idag är det midsommarafton!"**, then **"Glad midsommar!"** — no number, and the pole fully dressed with ribbons. The day after, the row goes back to counting to julafton. |
| The rest of the year | One dim line and a small star. The module keeps its place without asking for attention, and grows into the full row by itself 60 days out — around 25 October. Set `quietMode: "hidden"` to give the space back instead. |

## Screenshots

![Three lit advent candles with melted wax running down them and a fourth still dark, "11 dagar till julafton" in gold, "Idag är det 3:e advent" below it, and a seven-pointed star](docs/row.png)

Every state, rendered by `preview.html` at the mirror's own width and typography:

![The row in sixteen states: before first advent, first advent, third advent, after fourth advent, the day before, julafton, julafton that is also fourth advent, the week after, August, and seven from midsommar: the bare pole, leaves up the pole, leaves along the crossbar, one ring, both rings with flowers, midsommarafton and midsommardagen](docs/states.png)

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
| `showCandles` | `true` | The four advent candles, and at midsommar the pole. Turning them off leaves the count and the star, and the row keeps its balance: the count stays on the middle of the row. |
| `showStar` | `true` | The julstjärna, and at midsommar the sun. |
| `showAdventLine` | `true` | The smaller line under the count ("1:a advent på söndag"). |
| `animate` | `true` | A slow flicker in the candle glow, each flame on its own clock. Also off automatically when the system asks for reduced motion. |
| `drips` | `true` | Melted wax that now and then runs down a burning candle: a bead pulls out of the wax cap, runs down in fits and starts, sets, and after a while thins away. Where, when and how far are random. Needs `animate`, and is off with reduced motion. |
| `wakeUpDays` | `60` | How many days out julafton has to be for the full row to appear, counted inclusively. Before that, see `quietMode`. |
| `midsommar` | `true` | Count down to midsommar as well, with the midsommarstång. `false` keeps the row about julafton all year. |
| `midsommarWakeUpDays` | `60` | How many days before midsommarafton the midsommar row appears, counted inclusively. The pole is bare on that day and fully dressed on the eve. |
| `quietMode` | `"small"` | What the long stretch of the year looks like. `"small"`: a dim one-line countdown and a small star. `"hidden"`: nothing at all. |
| `scale` | `1` | Shrinks the whole row — candles, type and star together — for a mirror with no full-height band to spare. `1` is the design size; `0.65` is about two thirds. It scales the row, it does not re-proportion it. |
| `header` | `""` | Header text above the module. Empty by default — the row says what it is, and a header would only add a line. |
| `timeZone` | `"Europe/Stockholm"` | The time zone that decides when the day changes. The row updates once, at midnight. |
| `debugDate` | `null` | Pretend today is this date (`"YYYY-MM-DD"`), to preview a state on the mirror. `"2026-12-13"` shows three candles, `"2026-12-24"` shows julafton. Leave unset in normal use. |

## The candles

One candle is lit per advent passed, so before first advent all four are dark and at full height: nothing has started yet. A dark candle gets a wick, so four of them read as candles rather than as a fence.

From the Sunday it is lit, a candle loses a seventh of its wax a week — about a pixel a day, invisible between one morning and the next and plain over a week. The rate is floored, so the first candle is still obviously a candle on julafton and the staircase always reads. The arithmetic is `candleHeight` in `julafton-core.js` and is covered by tests.

A lit candle is drawn as a warm halo around a small bright flame. On a dark screen behind glass it is the glow that reads as fire, and it survives the loss of fine detail.

A lit candle also wears its melted wax: a cap over the top that overhangs the sides, slim lobes hanging from it, and a little pooled at the foot, all a shade deeper than the candle (`--jul-molten`). Its shape comes from the candle's number and age, so it holds still through the day and has run a little differently by the next morning. With `drips` on, a new drip now and then pulls out of the cap and runs down.

## The midsommarstång

The pole does for midsommar what the candles do for advent. It stands bare when the countdown wakes and is dressed in order, so how close midsommar is can be read off it:

| Days to go (of 60) | On the pole |
| --- | --- |
| 60–30 | Birch leaves wound up the pole from the foot, reaching the top halfway through the wait. |
| 30–18 | Leaves out along the crossbar, from the middle. |
| 15 and 9 | The two rings, hung one at a time. |
| 9–0 | Flowers, a few more nearly every day. |
| The eve and midsommardagen | Blue and yellow ribbons from the rings. |

The steps scale with `midsommarWakeUpDays`. The arithmetic is `poleModel` in `julafton-core.js` and is covered by tests. With `animate` on, the rings swing slightly and the sun's rays turn very slowly.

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
  --window-size=1080,4000 --screenshot=/tmp/julafton.png \
  modules/MMM-Julafton/preview.html
```

Files:

- `MMM-Julafton.js` — the front-end module: the SVG for the candles, the star, the pole and the sun, and nothing else.
- `julafton-core.js` — the dates, the states and the Swedish copy. Shared with the tests, no side effects.
- `MMM-Julafton.css` — styles.
