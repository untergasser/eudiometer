#!/usr/bin/env node
/*
 * Tests the calculation of the simulation without a browser:
 *
 *     node tools/test_simulation.js
 *
 * It takes the sections "Gases" and "Calculation" from the script in eudiometer.svg and
 * repeats the experiments of the tutorial. Chance is replaced by a fixed series of numbers,
 * so every run gives the same results. Exit code 0 if all checks pass.
 * Needs Node.js 18 or newer; nothing to install.
 */
'use strict';

const fs = require('fs');
const path = require('path');

const SVG_FILE = path.join(__dirname, '..', 'eudiometer.svg');
const CALCULATION_START = '      // ----- Gases: how they differ';
const CALCULATION_END = '      // ----- Drawing: shows what was calculated';


// ----- Loading the code from the SVG -----

/** Source of a function of the script in the SVG. */
function functionSource(text, name) {
  const start = text.indexOf('      function ' + name + '(');
  if (start < 0) throw new Error('Function not found in the SVG: ' + name);
  const end = text.indexOf('\n      }\n', start);
  return text.slice(start, end + 9);
}

/** Math with random numbers that are the same in every run. */
function repeatableMath(seed) {
  const math = Object.create(Math);
  let state = seed;
  math.random = () => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state / 2147483648;
  };
  return math;
}

const svg = fs.readFileSync(SVG_FILE, 'utf8');
const calculationStart = svg.indexOf(CALCULATION_START);
const calculationEnd = svg.indexOf(CALCULATION_END);
if (calculationStart < 0 || calculationEnd < 0) {
  throw new Error('Calculation section not found in the SVG');
}
const source = [
  svg.slice(calculationStart, calculationEnd),
  "const WHITE = 'white';",
  functionSource(svg, 'columnColor'),
  'gasRight.type = gasType;',
  'liquid = liquidName;',
  'return {',
  '  left: gasLeft, right: gasRight, calculateStep, columnVolume, columnColor, emptyTube,',
  '  STEP_TIME, TUBE_VOLUME,',
  '  bubbles: () => bubbles,',
  '  water: () => water,',
  '  temperature: () => temperature,',
  '  setTarget: (degrees) => { targetTemperature = degrees; },',
  '  setTopTap: (open) => { topTapOpen = open; },',
  '  ignite: () => { ignitionWaits = true; },',
  '};',
].join('\n');

/** A new eudiometer with this gas on the right and this liquid. */
function newEudiometer(gasType = 'oxygen', liquidName = 'water', seed = 1) {
  const create = new Function('Math', 'gasType', 'liquidName', source);
  return create(repeatableMath(seed), gasType, liquidName);
}


// ----- Actions, as a student would do them -----

const STEPS_PER_SECOND = 1000 / newEudiometer().STEP_TIME;

/** Lets the experiment run for this many seconds. */
function wait(eudiometer, seconds) {
  for (let step = 0; step < seconds * STEPS_PER_SECOND; step += 1) eudiometer.calculateStep();
}

/** Repeats steps until the condition is true; returns the seconds it took, at most 300. */
function waitUntil(eudiometer, condition) {
  let steps = 0;
  while (!condition() && steps < 300 * STEPS_PER_SECOND) {
    eudiometer.calculateStep();
    steps += 1;
  }
  return steps / STEPS_PER_SECOND;
}

/** Opens the tap of a bottle, closes it when the gas reaches this volume and waits for the
    last bubbles. */
function closeTapAt(eudiometer, gas, volume) {
  gas.tapOpen = true;
  waitUntil(eudiometer, () => eudiometer.columnVolume() >= volume);
  gas.tapOpen = false;
  waitUntil(eudiometer, () => eudiometer.bubbles().length === 0);
}

/** Puts exactly these volumes into the tube, measured at the present temperature. */
function fill(eudiometer, leftVolume, rightVolume) {
  const atRoomTemperature = 293 / (273 + eudiometer.temperature());
  eudiometer.left.volume = leftVolume * atRoomTemperature;
  eudiometer.right.volume = rightVolume * atRoomTemperature;
}

/** Ignites, waits until the flame is gone and reads the volume that is left over. */
function igniteAndRead(eudiometer) {
  eudiometer.ignite();
  wait(eudiometer, 1);
  return eudiometer.columnVolume();
}

/** Sets a temperature and waits until it is reached and has settled. */
function heatTo(eudiometer, degrees) {
  eudiometer.setTarget(degrees);
  const warmer = eudiometer.temperature() < degrees;
  const seconds = waitUntil(eudiometer, () => {
    const present = eudiometer.temperature();
    return warmer ? present >= degrees : present <= degrees + 0.6;
  });
  wait(eudiometer, 15);
  return seconds;
}


// ----- Checks -----

const results = [];

function check(name, value, ok, unit = '') {
  results.push({ name, value: typeof value === 'number' ? value.toFixed(2) : value, unit, ok });
}

const isNear = (value, expected, tolerance) => Math.abs(value - expected) <= tolerance;
const listed = (values) => values.map((value) => value.toFixed(1)).join(', ');


// ----- Letting gas in and out (experiment 1) -----

const untouched = newEudiometer();
wait(untouched, 10);
check('all taps closed, 10 s: the tube stays empty', untouched.columnVolume(),
  untouched.columnVolume() === 0 && untouched.bubbles().length === 0, 'ml');

const flowing = newEudiometer();
flowing.left.tapOpen = true;
wait(flowing, 10);
let given = flowing.left.volume + flowing.left.inPipe;
flowing.bubbles().forEach((bubble) => { given += bubble.volume; });
check('open bottle, 10 s: gas in tube, bubbles and pipe', given, isNear(given, 2.5, 0.001), 'ml');

[[2, 3.3], [10, 10.7]].forEach(([closedAt, expected]) => {
  const eudiometer = newEudiometer();
  closeTapAt(eudiometer, eudiometer.left, closedAt);
  const volume = eudiometer.columnVolume();
  check('tap closed at ' + closedAt + ' ml: in the end', volume,
    isNear(volume, expected, 0.3), 'ml');
});

const draining = newEudiometer();
fill(draining, 3, 3);
draining.setTopTap(true);
const drained = waitUntil(draining, () => draining.columnVolume() < 0.01);
check('tap at the top: 6 ml have left after', drained, isNear(drained, 6, 0.2), 's');


// ----- Hydrogen and oxygen (experiments 2 to 4) -----

[['hydrogen', 4, 0], ['oxygen', 0, 4]].forEach(([name, left, right]) => {
  const eudiometer = newEudiometer();
  fill(eudiometer, left, right);
  const rest = igniteAndRead(eudiometer);
  check('only ' + name + ', ignited: nothing happens', rest, isNear(rest, 4, 0.001), 'ml');
});

/** Rest after igniting 12 ml with these volumes of hydrogen. */
function series(gasType, hydrogenVolumes) {
  return hydrogenVolumes.map((hydrogen) => {
    const eudiometer = newEudiometer(gasType);
    fill(eudiometer, hydrogen, 12 - hydrogen);
    return igniteAndRead(eudiometer);
  });
}

/** Checks a list of values against the expected ones. */
function checkList(name, values, expected, tolerance, unit) {
  const ok = values.every((value, i) => isNear(value, expected[i], tolerance));
  check(name, listed(values), ok, unit);
}

checkList('12 ml with 2, 4, 6, 8, 10 ml of hydrogen and oxygen: rest',
  series('oxygen', [2, 4, 6, 8, 10]), [9, 6, 3, 0, 6], 0.001, 'ml');

const tested = newEudiometer();
fill(tested, 3, 6);
const firstRest = igniteAndRead(tested);
const ignitedAgain = igniteAndRead(tested);
tested.left.volume += 4;
const secondRest = igniteAndRead(tested);
checkList('3 + 6 ml; ignited again; with 4 ml of new hydrogen: rest',
  [firstRest, ignitedAgain, secondRest], [4.5, 4.5, 2.5], 0.001, 'ml');

const trace = newEudiometer();
fill(trace, 0.2, 5);
const traceRest = igniteAndRead(trace);
check('0.2 ml of hydrogen are too little to react', traceRest, isNear(traceRest, 5.2, 0.001), 'ml');


// ----- Steam (experiment 5) -----

const steam = newEudiometer('oxygen', 'mercury');
const secondsTo150 = heatTo(steam, 150);
check('heating: from 20 to 150 °C', secondsTo150, secondsTo150 > 15 && secondsTo150 < 40, 's');

let lowest = Infinity;
let highest = -Infinity;
for (let step = 0; step < 30 * STEPS_PER_SECOND; step += 1) {
  steam.calculateStep();
  lowest = Math.min(lowest, steam.temperature());
  highest = Math.max(highest, steam.temperature());
}
check('heating: swings around 150 °C', lowest.toFixed(1) + ' to ' + highest.toFixed(1),
  lowest > 149 && highest < 151 && highest > lowest, '°C');

fill(steam, 6, 3);
const hotSteam = igniteAndRead(steam);
heatTo(steam, 20);
const condensed = steam.columnVolume();
heatTo(steam, 150);
const hotAgain = steam.columnVolume();
checkList('6 + 3 ml at 150 °C: steam; at 20 °C; at 150 °C again',
  [hotSteam, condensed, hotAgain], [6, 0, 6], 0.05, 'ml');

const mixedSteam = newEudiometer('oxygen', 'mercury');
heatTo(mixedSteam, 150);
fill(mixedSteam, 3, 3);
const steamAndOxygen = igniteAndRead(mixedSteam);
heatTo(mixedSteam, 20);
checkList('3 + 3 ml at 150 °C: steam and oxygen; at 20 °C',
  [steamAndOxygen, mixedSteam.columnVolume()], [4.5, 1.04], 0.05, 'ml');

const wet = newEudiometer();
fill(wet, 4, 4);
igniteAndRead(wet);
wet.setTopTap(true);
wait(wet, 10);
check('tap at the top: liquid water stays in the tube', wet.water(),
  isNear(wet.water(), 4, 0.001) && wet.columnVolume() < 0.01, 'ml as steam');


// ----- Hydrogen and chlorine (experiment 6) -----

checkList('12 ml with 3, 6, 9 ml of hydrogen and chlorine: rest',
  series('chlorine', [3, 6, 9]), [6, 0, 6], 0.001, 'ml');

const chlorine = newEudiometer('chlorine');
fill(chlorine, 0, 5);
const pureChlorine = chlorine.columnColor();
fill(chlorine, 3, 6);
igniteAndRead(chlorine);
const chlorineLeft = chlorine.columnColor();
check('chlorine that is left over has its full color', chlorineLeft,
  chlorineLeft === pureChlorine && pureChlorine !== 'rgb(255,255,255)');
check('hydrogen and chlorine form no water', chlorine.water(), chlorine.water() === 0, 'ml');


// ----- Temperature (experiments 7 and 8) -----

const excess = newEudiometer('oxygen', 'mercury');
fill(excess, 12, 0);
excess.setTarget(250);
let largest = 0;
waitUntil(excess, () => {
  largest = Math.max(largest, excess.columnVolume());
  return excess.temperature() >= 250;
});
heatTo(excess, 20);
check('12 ml heated to 250 °C: never more than the tube holds', largest,
  largest > 19 && largest < excess.TUBE_VOLUME + 0.3, 'ml');
check('... and cooled again: gas is missing', excess.columnVolume(),
  isNear(excess.columnVolume(), 11, 0.4), 'ml');

const expanding = newEudiometer('oxygen', 'mercury');
fill(expanding, 6, 0);
const temperatures = [20, 100, 200, 300];
const volumes = temperatures.map((degrees) => {
  if (degrees > 20) heatTo(expanding, degrees);
  return expanding.columnVolume();
});
checkList('6 ml at 20, 100, 200, 300 °C', volumes, [6, 7.6, 9.7, 11.7], 0.1, 'ml');

/** Where the straight line that fits best through the points reaches the volume zero. */
function zeroOfLine(xValues, yValues) {
  const mean = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;
  const meanX = mean(xValues);
  const meanY = mean(yValues);
  let products = 0;
  let squares = 0;
  xValues.forEach((x, i) => {
    products += (x - meanX) * (yValues[i] - meanY);
    squares += (x - meanX) ** 2;
  });
  return meanX - meanY / (products / squares);
}

const zero = zeroOfLine(temperatures, volumes);
check('the line through these points reaches zero at', zero, isNear(zero, -273, 5), '°C');


// ----- Anything in any order: all values stay possible -----

/** Uses everything by chance for two minutes and returns what is wrong, or null. */
function playByChance(seed) {
  const gasType = seed % 2 === 0 ? 'oxygen' : 'chlorine';
  const eudiometer = newEudiometer(gasType, gasType === 'oxygen' ? 'mercury' : 'water', seed);
  const chance = repeatableMath(seed + 1000).random;
  const actions = [
    () => { eudiometer.left.tapOpen = !eudiometer.left.tapOpen; },
    () => { eudiometer.right.tapOpen = !eudiometer.right.tapOpen; },
    () => { eudiometer.setTopTap(chance() < 0.3); },
    () => { eudiometer.setTarget(20 + Math.floor(chance() * 331)); },
    eudiometer.ignite,
  ];
  for (let second = 0; second < 120; second += 1) {
    actions[Math.floor(chance() * actions.length)]();
    for (let step = 0; step < STEPS_PER_SECOND; step += 1) {
      eudiometer.calculateStep();
      const amounts = [eudiometer.left.volume, eudiometer.right.volume, eudiometer.water()];
      if (amounts.some((amount) => !(amount >= 0))) return 'amounts ' + amounts;
      if (!(eudiometer.columnVolume() < eudiometer.TUBE_VOLUME + 0.4)) {
        return 'volume ' + eudiometer.columnVolume();
      }
    }
  }
  eudiometer.emptyTube();
  const empty = eudiometer.columnVolume() === 0 && eudiometer.bubbles().length === 0;
  return empty && !eudiometer.left.tapOpen && !eudiometer.right.tapOpen ? null : 'not empty';
}

let wrong = null;
let runs = 0;
while (wrong === null && runs < 100) {
  wrong = playByChance(runs + 1);
  runs += 1;
}
check('100 times two minutes by chance: amounts and volume stay possible',
  wrong === null ? runs + ' runs' : 'run ' + runs + ': ' + wrong, wrong === null);


// ----- Report -----

const width = Math.max(...results.map((result) => result.name.length));
results.forEach(({ name, value, unit, ok }) => {
  console.log((ok ? 'ok    ' : 'FAIL  ') + name.padEnd(width) + '  ' + value + ' ' + unit);
});
const failed = results.filter((result) => !result.ok).length;
console.log(failed === 0 ? 'All checks passed.' : failed + ' check(s) failed.');
process.exitCode = failed === 0 ? 0 : 1;
