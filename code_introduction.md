# How the code works

An introduction for upper secondary students: how does a program simulate an experiment with
gases? It helps if you have written a small program before, in any language. You do not have to
read everything. After sections 1 to 3 you know the plan of the program, after section 4 its
heart. In section 7 you can change the experiment yourself.

The chemistry is explained on the [background page](about/en.html) and in the
[tutorial](tutorial/en.html).

## 1. Where is the code?

In one file, `eudiometer.svg`. First comes the drawing, and at the end, between `<script>` and
`</script>`, the program. It is written in JavaScript. Open the file in a text editor and search
for `<script>`.

Lines like `// ----- Calculation: ... -----` divide the program into sections:

| Section | What it does |
|---|---|
| Gases | says how hydrogen, oxygen and chlorine differ |
| Calculation | moves bubbles, lets gases react, changes the temperature: the heart of the program |
| Drawing | shows the result: bubbles, gas column, taps, flame |
| Start, pause, stop | the loop that keeps the experiment running |
| Operation, Control box, Reset, Layout | make taps and buttons work |
| Languages | the texts in German, Spanish, French and Chinese |

To find a function, search for its name, for example `function igniteGases`.

## 2. The plan: a loop

A film consists of many pictures per second, and so does the simulation. While the experiment
is running, the browser calls the function `drawFrame` for every picture, usually 60 times per
second. From there, everything else is called:

```
drawFrame                       for every picture (frame)
├── calculateStep               for every 40 ms that have passed, see section 4
│   ├── igniteGases             only after a click on the lightning bolt
│   ├── controlTemperature      only with mercury
│   ├── letExcessEscape         gas that no longer fits into the tube
│   ├── letGasIn                from each of the two bottles
│   ├── moveBubbles             bubbles rise and join the gas column
│   └── letGasOut               only if the tap at the top is open
└── drawApparatus               show the result
```

One picture lasts 16.7 ms, but a step lasts 40 ms. So the program does not calculate for every
picture. It adds up the time in `dueTime`, and as soon as 40 ms have come together, it
calculates one step. This way the gas flows equally fast on every computer, whether it shows 30
or 144 pictures per second.

## 3. From the experiment to numbers

A program cannot calculate with a picture. It needs numbers. For each gas there is an object, a
group of values with names:

```js
gasLeft.type       // 'hydrogen'
gasLeft.tapOpen    // true or false
gasLeft.volume     // ml in the tube
gasRight.type      // 'oxygen' or 'chlorine'
```

Both gases are treated by the same functions. What makes them different stands in one table,
`GAS_TYPES`. Two entries from it, shortened:

```js
oxygen: { hydrogenPerVolume: 2, formsWater: true },
chlorine: { hydrogenPerVolume: 1, formsWater: false },
```

When you choose chlorine in the control box, only `gasRight.type` changes. No other part of the
calculation has to know about it.

Each bubble is an object, too. It knows its gas, its volume and its place. All bubbles that are
still rising are in the list `bubbles`.

## 4. One step of the calculation

### Gas flows in: `letGasIn` and `moveBubbles`

An open bottle gives 0.01 ml per step (`FLOW`). The gas first collects at the end of the pipe.
When there is enough, it leaves as a bubble. How much is enough is decided by chance:
`Math.random()` gives a number between 0 and 1.

```js
if (gas.inPipe > SMALLEST_BUBBLE + Math.random() * BUBBLE_SPREAD) {
```

Every step moves each bubble up a little. When it reaches the gas column, its volume is added to
that of its gas, and the bubble disappears from the list. Only now does the scale show it. That
is why the volume still grows after you have closed the tap.

### The gases react: `igniteGases`

How much hydrogen can react? There are two limits: the hydrogen that is there, and the hydrogen
that the other gas can use up. The smaller one counts:

```js
const hydrogen = Math.min(gasLeft.volume, gasRight.volume * hydrogenPerVolume);
```

Then both gases become less, and water is formed:

```js
gasLeft.volume -= hydrogen;
gasRight.volume -= hydrogen / hydrogenPerVolume;
if (formsWater) water += hydrogen;
```

An example with 4 ml of hydrogen and 4 ml of oxygen. The smaller one of 4 and 4 · 2 = 8 is 4:

| | Hydrogen | Oxygen | Water | Gas column at 20 °C |
|---|---|---|---|---|
| before | 4 ml | 4 ml | 0 ml | 8 ml |
| after | 0 ml | 2 ml | 4 ml | 2 ml |

The water counts as the volume it has as steam. Up to 100 °C it is liquid, and `steamVolume`
returns 0. Above 100 °C it returns the 4 ml.

### The temperature: `columnVolume` and `controlTemperature`

The program stores all volumes as they are at 20 °C. For another temperature it calculates

```
volume = volume at 20 °C * (273 + temperature) / (273 + 20)
```

For example, 6 ml at 100 °C are 6 · 373 / 293 = 7.6 ml. The number 273 (`ZERO_CELSIUS`) says where
absolute zero is. Experiment 8 of the tutorial finds it again.

The heating works like that of an oven. It looks at the temperature every 7 steps. If it is too
cold, it switches on, if it is too warm, it switches off. But the tube does not react at once:
the temperature keeps rising for a moment. So it always swings around the value you have set.
Only at 20 °C it stands still: without heating the tube cannot become colder than the room.

## 5. From the click to the bang

What happens when you press the lightning bolt?

1. The click only notes `ignitionWaits = true`.
2. The next step sees this and calls `igniteGases`.
3. If the gases react, `igniteGases` calculates the rest, sets the size of the `flame` and notes
   `bangWaits = true`.
4. `drawExplosion` plays the sound and turns the picture yellow until the next step. It also
   sends a message to the web page around the drawing, so that the page turns yellow, too.
5. In every step the flame becomes 5 ml smaller. After 5 steps, that is 0.2 s, it is gone, and
   `drawColumn` shows the gas that is left over.

Why this detour with notes? The calculation and the drawing stay separate. The calculation only
works with numbers and could also run without a picture. The drawing only shows numbers and never
changes them.

## 6. JavaScript in this program

| Example | Meaning |
|---|---|
| `const a = 5;` | a name for a value; with `let` the value can change later |
| `function add(a, b) { return a + b; }` | a function; `return` gives the result back |
| `(a) => a * 2` | short way to write a function |
| `list.forEach((bubble) => { ... })` | does something with every element of a list |
| `list.filter(...)` | a new list with only the elements for which the function returns `true` |
| `{ x: 3, y: 4 }` | an object, values with names: `place.x` is 3 |
| `const { x, y } = place;` | takes `x` and `y` out of the object `place` |
| `a ? b : c` | `b` if `a` is true, otherwise `c` |
| `===`, `!==`, `&&`, `\|\|`, `!` | equal, not equal, and, or, not |
| `sum += 3;` | short for `sum = sum + 3;` |
| `Math.min(a, b)`, `Math.max(a, b)` | the smaller one, the larger one |
| `Math.random()` | a random number between 0 and 1 |
| `new Map()` | pairs of key and value, like a dictionary |

## 7. Try it yourself

Work with a copy of the whole folder. Search for the text in `eudiometer.svg`, change it, save the
file and reload `index.html` in the browser. Think first: what will happen?

| Search for | Change to | What to do | What happens |
|---|---|---|---|
| `FLOW = 0.01` | `0.05` | Let in hydrogen, close the tap at 2 ml | In the end there are more than 8 ml in the tube instead of 3.3 ml: many more bubbles are still on their way. |
| `RISE = 1.3` | `0.3` | Let in hydrogen, close the tap at 2 ml | The bubbles rise slowly. After closing the tap, gas arrives for another 12 s instead of 5 s, up to almost 6 ml. |
| `SMALLEST_BUBBLE = 0.05` | `0.5` | Let in hydrogen | Few large bubbles: 18 in 40 s instead of about 115. The gas flows as fast as before. |
| `hydrogenPerVolume: 2` | `1` | Experiment 3 of the tutorial | Now 6 ml of hydrogen and 6 ml of oxygen react without a rest, as if water had the formula HO. |
| `color: [255, 255, 255],     // colorless` | `color: [150, 190, 255],     // colorless` | Experiment 4 of the tutorial | Oxygen is light blue. You can see at once which gas is left over. |
| `BOILING_POINT = 100` | `60` | Experiment 5 of the tutorial | When the tube cools down, the steam becomes liquid only at 60 °C. |
| `ZERO_CELSIUS = 273` | `200` | Experiment 8 of the tutorial | The line reaches zero at −200 °C. The experiment finds the number that is in the program. Only an experiment with a real gas can tell which number is right. |

If nothing works any more, press F12 in the browser: the console shows the line with the error.
Often a comma or a bracket is missing.

Whoever has Node.js can run `node tools/test_simulation.js`. It repeats the experiments of the
tutorial in a few seconds and checks the results. After some of the changes above, checks fail.
That is correct: the gases behave differently now.

## 8. Words in the code

| In the code | Meaning | In German |
|---|---|---|
| tap | opens and closes a pipe | Hahn |
| bubble | gas that rises in the liquid | Blase |
| column | the gas at the top of the tube | Gassäule |
| flow, drain | how fast gas comes in and goes out | Zustrom, Abfluss |
| outlet | end of the pipe below the tube | Auslass |
| spark | ignites the gases | Funke |
| flame | yellow gas column right after the spark | Flamme |
| steam | water as a gas | Wasserdampf |
| excess | gas that does not fit into the tube | Überschuss |
| heating coil | wire that becomes hot | Heizwendel |
| target temperature | temperature you have set | Solltemperatur |
| hydrogen, oxygen, chlorine, mercury | | Wasserstoff, Sauerstoff, Chlor, Quecksilber |

What the simulation leaves out or simplifies is listed on the [background page](about/en.html).
