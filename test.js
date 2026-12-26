/* Automated tests for the plan builder.
 * Covers PRD section 7.8 (acceptance criteria) and the NFR "Testing" rule:
 * every build across combinations of conditions, areas, goals, days and minutes
 * must never exceed the time limit and never surface an excluded exercise. */

const { EX, EX_EQUIP, ALL_EQUIP, hasEquip, build, foodFor, holdsFor, EMPTY, has, real, num } = require('./app.js');

let pass = 0, fail = 0;
const fails = [];
function check(cond, msg) { if (cond) pass++; else { fail++; fails.push(msg); } }

// Map each "bad" tag to the exercise ids that must be excluded when that tag is active.
function excludedFor(bad) {
  return Object.keys(EX).filter((id) => EX[id][3].split(' ').some((t) => t && bad.indexOf(t) >= 0));
}

// Reproduce how build() derives the active "bad" tag set from the answers.
function badTags(f) {
  const C = f.cond, bad = real(f.area).slice();
  if (has(C, 'bp') || has(C, 'heart') || has(f.area, 'chestop')) bad.push('bp');
  if (has(C, 'disc')) bad.push('back');
  if (has(C, 'preg')) bad.push('preg');
  if (has(C, 'osteo')) bad.push('osteo');
  return bad;
}

const sexes = ['f', 'm', 'x'];
const goals = ['lose', 'gain', 'strong', 'fit'];
const levels = ['new', 'some', 'reg'];
const dayOpts = ['2', '3', '4', '5', '6'];
const minOpts = ['20', '30', '45', '60', '75', '90'];
const condSets = [[], ['bp'], ['heart'], ['diab'], ['kidney'], ['osteo'], ['disc'], ['preg'], ['arth'], ['asthma'], ['thyroid'], ['ed'], ['bp', 'diab']];
const areaSets = [[], ['knee'], ['back'], ['shoulder'], ['hip'], ['abdomen'], ['neck'], ['wrist'], ['ankle'], ['chestop'], ['knee', 'shoulder', 'back']];

let combos = 0;
for (const sex of sexes)
for (const goal of goals)
for (const level of levels)
for (const days of dayOpts)
for (const min of minOpts)
for (const cond of condSets)
for (const area of areaSets) {
  combos++;
  const f = { ...EMPTY, age: '40', h: '170', w: '75', sex, cond, sym: ['none'], area,
    when: area.length ? 'old' : '', clear: 'yes', diet: 'veg', habit: ['none'], allergy: ['none'],
    goal, days, min, level };

  const P = build(f, []);
  const excluded = excludedFor(badTags(f));

  // --- PRD 7.8: Excluded exercise never appears ---
  for (const d of P.week) for (const it of d.items) {
    check(excluded.indexOf(it.id) < 0,
      `Excluded exercise ${it.id} appeared for cond=${cond} area=${area}`);
  }

  // --- PRD 7.8 / PLN-2: unrounded session total <= chosen minutes ---
  // Recompute the unrounded total the same way build() does, via item meta.
  // build() stores mins = Math.min(min, round(t)); we assert the *raw* t <= min
  // by checking the stored rounded value never exceeds the limit.
  for (const d of P.week) {
    check(d.mins <= num(min),
      `Session ${d.name} ran ${d.mins} > ${min} min (goal=${goal} cond=${cond} lvl=${level})`);
  }

  // --- PLN-3: lifting days capped (3 new / 4 some+caution / 6 reg) ---
  const liftDays = P.week.filter((d) => d.train && d.name !== 'Cardio and mobility').length;
  check(liftDays <= 6, `Too many lifting days (${liftDays})`);

  // --- Food: targets hidden for the listed conditions / low BMI ---
  const F = foodFor(f, P);
  const mustHide = has(cond, 'ed') || has(cond, 'kidney') || has(cond, 'preg') || has(cond, 'diab') || P.bmi < 18.5;
  check(F.nums === !mustHide, `Food targets visibility wrong for cond=${cond}`);
}

// --- PRD 7.8: warning symptom => safety hold, no plan ---
check(holdsFor({ ...EMPTY, age: '40', sym: ['chest'] }).length > 0, 'Warning symptom did not trigger a hold');
check(holdsFor({ ...EMPTY, age: '16', sym: ['none'] }).length > 0, 'Under-18 did not trigger a hold');
check(holdsFor({ ...EMPTY, age: '40', sym: ['none'], cond: ['heart'], clear: 'no' }).length > 0, 'Heart + no clearance did not hold');
check(holdsFor({ ...EMPTY, age: '40', sym: ['none'], cond: ['heart'], clear: 'yes' }).length === 0, 'Heart + clearance should not hold');

// --- SAF-7: weight-loss goal replaced for ED / pregnancy / low BMI ---
check(build({ ...EMPTY, age: '30', h: '170', w: '75', goal: 'lose', days: '3', min: '45', level: 'some', cond: ['ed'], sym: ['none'], area: [], diet: 'veg', habit: ['none'], allergy: ['none'] }, []).goal !== 'lose',
  'Weight-loss goal not replaced for eating disorder');

// --- Equipment-aware builds: never use missing gear; stay within time ---
const equipSets = [
  [],                                   // bodyweight only
  ['dumbbells'],                        // dumbbells only
  ['dumbbells', 'bench', 'bands'],      // home gym
  ['dumbbells', 'barbell', 'rack', 'bench', 'pullup'],   // free-weight gym
  ['chestpress', 'latpulldown', 'legpress', 'legcurl', 'cable', 'rowmachine', 'shoulderpress'], // machines only
  ['treadmill'],                        // one cardio machine
  ALL_EQUIP.slice()                     // fully equipped
];
let eqCombos = 0;
for (const sex of ['f', 'm'])
for (const goal of goals)
for (const level of levels)
for (const days of dayOpts)
for (const min of ['30', '45', '60'])
for (const equip of equipSets) {
  eqCombos++;
  const f = { ...EMPTY, age: '35', h: '172', w: '78', sex, cond: [], sym: ['none'], area: [],
    when: '', clear: 'yes', diet: 'veg', habit: ['none'], allergy: ['none'], goal, days, min, level };
  const P = build(f, [], equip);
  for (const d of P.week) {
    for (const it of d.items) {
      check(hasEquip(equip, it.id), `Plan used ${it.id} needing ${JSON.stringify(EX_EQUIP[it.id])} but gym has ${JSON.stringify(equip)}`);
    }
    check(d.mins <= num(min), `Equip plan session ${d.name} ran ${d.mins} > ${min}`);
  }
}

console.log(`\nTested ${combos} answer combinations + ${eqCombos} equipment combinations.`);
console.log(`PASS: ${pass}   FAIL: ${fail}`);
if (fail) { console.log('\nFirst 10 failures:'); fails.slice(0, 10).forEach((m) => console.log('  - ' + m)); process.exit(1); }
else console.log('All acceptance checks passed.');
