# Eudiometer: gases react in a glass tube, for teaching

Simulation of a eudiometer in the browser, pure SVG + JavaScript, without libraries.
Sister project with the same structure and look: https://github.com/untergasser/neuron
Address: https://untergasser.github.io/eudiometer/ (GPL-3.0)

## Files

- `index.html`: title, footer, loads `eudiometer.svg` with `<object>`, shows title and footer in
  the language of the drawing
- `eudiometer.svg`: **single source** for drawing, control box, styles, script and translations
- `boom.mp3`: the bang, loaded by the script
- `base.css`: look of all HTML pages
- `legal/impressum.html`, `legal/privacy.html`: legal notice and privacy policy, in German
- `about/de.html`, `en`, `es`, `fr`, `zh`: background page (chemistry, how the simulation
  calculates, simplifications, sources, thanks), linked as "Background" in the footer
- `tutorial/de.html`, `en`, `es`, `fr`, `zh`: learning unit with 8 experiments and 9 tasks
  (solutions fold out), linked as "Tutorial" in the footer, opens in a new tab
- `code_introduction.md`: explains the script for upper secondary students, with changes to try
- `tools/test_simulation.js`: repeats the experiments without a browser
  (`node tools/test_simulation.js`)
- `tools/scale_creator.html`: writes the marks of the group `scale`

There is no build step. The SVG and the pages are edited directly.

## Fixed rules

1. **The script stays in the SVG.** Only then does the page also work on double-click
   (`file://`). Only exception: `index.html` receives language, title, link texts and the color of
   the page via `postMessage`, and asks for the texts once, in case the drawing was ready first.
   Check the sender with `window.frames[0]`, because the `contentWindow` of the `<object>` is
   `null` in Firefox under `file://`.
2. **Load nothing from other servers, no cookies, no localStorage.** That is what
   `legal/privacy.html` promises. Whoever changes this must adapt the text there.
3. **The SVG must also look right in Inkscape and LibreOffice.** Therefore no CSS variables, no
   `<foreignObject>` and no `href` between gradients in the SVG.
4. **Valid XML:** script inside `<![CDATA[ ... ]]>`, no `--` inside comments.
5. **Readable in a text editor:** 2 spaces per level, no tabs, at most 100 characters per line.
   Never run an automatic formatter over the SVG.
6. **English in the code:** markup, script, IDs, comments, file names and these notes. Only
   user-facing texts exist in five languages. Exception: legal notice and privacy policy stay
   German, the legally binding version.
7. **Five languages:** texts are English in `eudiometer.svg` and `index.html`; German, Spanish,
   French and Chinese are in `TRANSLATIONS` (key = English text). Every new visible text and every
   new `aria-label` needs an entry there in all four languages. Texts with little space get
   `data-max-width`; the script then sets them smaller.
8. **Background page and tutorial must match the simulation.** The results in the tutorial were
   measured in the simulation. When the calculation or the controls change, repeat the
   experiments and update all five files in `about/` and `tutorial/` together. Numbers and ids
   (`experiment-5`, `task-3`) are the same in every language. Every fact needs a source.
9. **The script is also for upper secondary students to read:** meaningful names, short comments
   in simple English. `code_introduction.md` must match it: when names or values change, update it
   and measure its "Try it yourself" again.

## As decided by the user

- **Do not change the drawing.** It is the one of 2018 to 2020 for water, chlorine and mercury,
  put together in one file. Only its background became lighter, and the bottles are labeled
  H₂, O₂ or Cl₂.
- Page and background of the drawing in the same very light grey, `#f2f2f2`. When the gases
  explode, both flash yellow.
- One page for everything. The eudiometer stands exactly in the middle of the page. The control
  box is small and at the top left; it switches between oxygen and chlorine and between water and
  mercury. Only in windows below 600 px it is twice as large, so that fingers can use it.
- Play runs from the start and after a reset. A second click on pause goes on, just like start.
  Stop empties the tube and closes the taps; gas, liquid and temperature stay. Reset asks inside
  the picture (group `confirm`, not `confirm()`: Chrome blocks that under `file://`); only the
  language stays.
- No redirects from the old addresses (`water_eudiometer.html`, `mercury_eudiometer.html`,
  `lehrer/` and so on).
- The left and the right gas are treated alike; what a gas does depends only on its type
  (`GAS_TYPES`).
- A simple simulation: it ignores solubilities or treats them as total. Hydrogen chloride
  disappears at once, only chlorine colors the gas.
- On purpose, do not "repair": gas still arrives after closing a tap, the temperature swings around
  the set value (but never falls below 20 °C), bubbles rise with a little chance.
- Gas that no longer fits into the tube escapes at its lower end.
- The water that has formed counts as gas only above 100 °C.
- Taps and heating buttons have invisible larger areas for clicks (`.hit-area`).
- Thanks to L. Weyrauch stand at the bottom of the background page, nowhere else.

Chosen during the rebuild, the user did not object: chlorine cannot be combined with mercury,
because it attacks mercury.

## Rules for the script

- The section "Calculation" uses no DOM, the section "Drawing" changes no values of the experiment.
- `gas.volume` and `water` are ml at 20 °C; `columnVolume()` gives the volume that is shown.
- New settings belong into `setUp()`: the choices in the control box and the reset use it.
- `LAYOUTS` in the SVG and `aspect-ratio` in `base.css` must have the same proportions.

## Checks after every change

```bash
python3 -c "import xml.dom.minidom as m; m.parse('eudiometer.svg')"
npx html-validate@9 --preset standard index.html legal/*.html about/*.html tutorial/*.html tools/*.html
LC_ALL=C awk 'length($0) > 100 || /\t/ {print FILENAME": "FNR}' eudiometer.svg
node tools/test_simulation.js
```

The line length counts bytes: a Chinese character counts three times.

Then test in the browser, **by double-click and via a web server** (`python3 -m http.server`):
play running from the start, pause, stop, reset with confirmation (also Escape), all taps,
igniting with bang and yellow flash, gas and liquid, heating, all five languages including title
and footer, keyboard use with Tab and space, a wide, a tall and a narrow window. No errors may
appear in the console.

## Working together

- Answer briefly and precisely in German.
- If information is missing, ask instead of guessing. State uncertainty openly.
- Facts with source and link. The school context is always Hesse (Germany).
