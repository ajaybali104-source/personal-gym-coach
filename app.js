/* Personal Gym Coach
 * A standalone, offline-first web app ported from the Claude Design prototype
 * (gym-coach-design/source/Main.dc.html) and the Personal Gym Coach PRD.
 *
 * The plan-building, safety-check and food logic below is ported verbatim from
 * the prototype so the clinician-reviewable rules stay identical. The view layer
 * is a small vanilla render loop (no framework, no build step).
 *
 * NOTE (from the design README + PRD): the exercise exclusions are cautious
 * rules that NO clinician has reviewed. They must be signed off before anyone
 * outside the team trains with this app (PRD SAF-5, Open decision #2).
 */

/* ------------------------------------------------------------------ *
 *  Constants (ported from the prototype)
 * ------------------------------------------------------------------ */
const KEY = 'gym-coach-v1';
const PC = ['#D7263D', '#1553C7', '#F2B705', '#1E8E4E', '#FFFFFF', '#D7263D', '#1553C7'];
const PH = [58, 54, 48, 42, 36, 32, 28];
const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const FULL = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const EMPTY = { age: '', h: '', w: '', sex: '', cond: [], sym: [], area: [], when: '', clear: '', other: '', diet: '', habit: [], allergy: [], goal: '', days: '', min: '', level: '' };

const Q = {
  sex: ['Sex', 'Used only to estimate energy needs.', [['f', 'Female'], ['m', 'Male'], ['x', 'Prefer not to say']]],
  cond: ['Do you have any of these?', 'Pick all that apply.', [['bp', 'High blood pressure'], ['heart', 'Heart condition or past stroke'], ['diab', 'Diabetes'], ['kidney', 'Kidney disease'], ['asthma', 'Asthma'], ['thyroid', 'Thyroid condition'], ['disc', 'Slipped disc or back pain'], ['arth', 'Arthritis'], ['osteo', 'Osteoporosis'], ['preg', 'Pregnant or gave birth recently'], ['ed', 'Eating disorder, now or in the past'], ['none', 'None of these']], 1],
  sym: ['Any of these in the last few months?', 'Any one of these needs a check-up before you train.', [['chest', 'Chest pain or pressure'], ['dizzy', 'Dizziness or fainting'], ['breath', 'Breathless with light effort'], ['palp', 'Racing or uneven heartbeat'], ['none', 'None of these']], 1],
  area: ['Any surgery, injury or lasting pain?', 'Pick every area affected.', [['knee', 'Knee'], ['back', 'Back or spine'], ['shoulder', 'Shoulder'], ['hip', 'Hip'], ['abdomen', 'Abdomen, hernia or C-section'], ['chestop', 'Heart or chest'], ['neck', 'Neck'], ['wrist', 'Wrist or elbow'], ['ankle', 'Ankle or foot'], ['none', 'None']], 1],
  when: ['When was the most recent one?', 'For pain with no surgery, go by when it started or last flared.', [['new', 'Under 3 months'], ['mid', '3 to 12 months'], ['old', 'Over a year ago']]],
  clear: ['Has your doctor said you can train at a gym?', 'Asked because of the conditions or areas you picked.', [['yes', 'Yes'], ['no', 'No, or not yet']]],
  diet: ['What do you eat?', '', [['veg', 'Vegetarian'], ['egg', 'Vegetarian with eggs'], ['non', 'Non-vegetarian'], ['vegan', 'Vegan'], ['jain', 'Jain']]],
  habit: ['Which sound like you?', 'Pick all that apply.', [['sweet', 'Sugary drinks or sweets most days'], ['out', 'Eat out or order in often'], ['skip', 'Skip meals'], ['late', 'Eat late at night'], ['alc', 'Drink alcohol weekly'], ['lowp', 'Little protein'], ['none', 'None of these']], 1],
  allergy: ['Allergies or foods you avoid', '', [['dairy', 'Dairy'], ['nut', 'Nuts'], ['gluten', 'Gluten'], ['soy', 'Soy'], ['fish', 'Fish'], ['none', 'None']], 1],
  goal: ['What do you want most?', '', [['lose', 'Lose weight'], ['gain', 'Gain weight and muscle'], ['strong', 'Get stronger'], ['fit', 'Get fitter overall']]],
  days: ['Days a week you can go', '', [['2', '2'], ['3', '3'], ['4', '4'], ['5', '5'], ['6', '6']]],
  min: ['Minutes each time', 'Including warm-up and cool-down.', [['20', '20'], ['30', '30'], ['45', '45'], ['60', '60'], ['75', '75'], ['90', '90']]],
  level: ['Your gym experience', '', [['new', 'Not training now'], ['some', 'Regular for a few months'], ['reg', 'Regular for over a year']]]
};
const STEPS = [['About you', ['sex']], ['Your health', ['cond', 'sym']], ['Surgeries and injuries', ['area', 'when', 'clear']], ['How you eat', ['diet', 'habit', 'allergy']], ['Your goal and time', ['goal', 'days', 'min', 'level']]];
const WHY = { knee: 'your knee', back: 'your back', shoulder: 'your shoulder', hip: 'your hip', abdomen: 'your abdomen', neck: 'your neck', wrist: 'your wrist or elbow', ankle: 'your ankle or foot', bp: 'your blood pressure or heart', preg: 'pregnancy', osteo: 'your bone density', pain: 'the pain you reported' };

/* name, slot, level, avoid, pose, bodyweight, cues */
const EX = {
  bsq: ['Barbell back squat', 'squat', 2, 'knee hip back shoulder bp abdomen preg osteo neck wrist ankle', 'bsquat', 0, ['Bar on your upper back, feet shoulder-width.', 'Sit down between your knees with your chest up.', 'Drive through your whole foot to stand.']],
  gob: ['Goblet squat', 'squat', 1, 'knee hip abdomen wrist', 'squat', 0, ['Hold one dumbbell upright against your chest.', 'Sit down as far as your heels stay flat.', 'Keep your knees in line with your toes.']],
  lpr: ['Leg press', 'squat', 1, 'knee hip back abdomen preg osteo', 'legpress', 0, ['Lower back stays flat on the pad.', 'Lower until your knees are at about 90 degrees.', 'Push back without locking your knees.']],
  box: ['Sit-to-stand on a high bench', 'squat', 1, '', 'squat', 1, ['Stand in front of a bench at knee height or higher.', 'Touch it lightly with your hips, then stand.', 'Use a higher seat if your knees or hips complain.']],
  rdl: ['Barbell Romanian deadlift', 'hinge', 2, 'back abdomen bp preg osteo hip wrist', 'hinge', 0, ['Soft knees, bar close to your legs.', 'Push your hips back until your hamstrings stretch.', 'Keep your back flat, then stand tall.']],
  drd: ['Dumbbell Romanian deadlift', 'hinge', 1, 'back abdomen osteo hip wrist preg', 'hinge', 0, ['Dumbbells against your thighs, knees soft.', 'Slide them down as your hips move back.', 'Stop when your back wants to round.']],
  bri: ['Glute bridge', 'hinge', 1, 'preg neck', 'bridge', 1, ['Lie on your back, heels close to your hips.', 'Lift your hips until your body is straight.', 'Pause for a second, then lower slowly.']],
  hex: ['Standing leg push-back', 'hinge', 1, '', 'hipext', 1, ['Hold a rail and stand tall.', 'Push one leg straight back without leaning.', 'Do all reps on one side, then switch.']],
  bbp: ['Barbell bench press', 'hpush', 2, 'shoulder bp preg wrist chestop', 'press', 0, ['Feet flat, shoulder blades pulled together.', 'Lower the bar to mid-chest.', 'Press up, and ask someone to spot heavy sets.']],
  dbp: ['Dumbbell bench press', 'hpush', 1, 'shoulder preg wrist', 'press', 0, ['Lie back with dumbbells over your chest.', 'Lower until your elbows are level with the bench.', 'Keep your elbows slightly tucked as you press.']],
  mcp: ['Machine chest press', 'hpush', 1, 'shoulder', 'mpress', 0, ['Set the seat so the handles are at mid-chest.', 'Press forward and breathe out.', 'Return slowly without letting the weights touch.']],
  wpu: ['Wall push-up', 'hpush', 1, 'wrist', 'wall', 1, ['Hands on a wall at chest height.', 'Bend your elbows and bring your chest closer.', 'Stay inside the range that feels comfortable.']],
  dsp: ['Seated dumbbell shoulder press', 'vpush', 1, 'shoulder neck bp wrist', 'ohp', 0, ['Sit with your back supported.', 'Press from ear height to overhead.', 'Keep your ribs down as you press.']],
  msp: ['Machine shoulder press', 'vpush', 1, 'shoulder neck bp', 'ohp', 0, ['Set the handles at ear height.', 'Press up without shrugging.', 'Lower slowly.']],
  lat: ['Dumbbell lateral raise', 'side', 1, 'shoulder neck', 'lateral', 0, ['Light dumbbells at your sides.', 'Raise out to shoulder height, no higher.', 'Lower slower than you lifted.']],
  pul: ['Assisted pull-up', 'vpull', 2, 'shoulder neck wrist bp', 'pulldown', 0, ['Set enough assistance for clean reps.', 'Pull your elbows down to your ribs.', 'Lower to straight arms with control.']],
  lpd: ['Lat pulldown', 'vpull', 1, 'shoulder neck', 'pulldown', 0, ['Thighs snug under the pad.', 'Pull the bar to your upper chest.', 'Let it rise slowly until your arms are long.']],
  csr: ['Chest-supported row', 'hrow', 1, 'preg', 'mrow', 0, ['Chest stays on the pad.', 'Pull your elbows back past your ribs.', 'Squeeze your shoulder blades, then return slowly.']],
  scr: ['Seated cable row', 'hrow', 1, 'back abdomen', 'row', 0, ['Sit tall with soft knees.', 'Pull the handle to your belly button.', 'Avoid rocking back for momentum.']],
  brw: ['Standing band row', 'hrow', 1, '', 'srow', 1, ['Fix the band at waist height.', 'Stand tall and pull your elbows back.', 'Return slowly against the band.']],
  spl: ['Split squat', 'lunge', 1, 'knee hip ankle', 'split', 0, ['Take a long step and stay on that line.', 'Lower straight down, back knee toward the floor.', 'Finish one side, then switch.']],
  stp: ['Low step-up', 'lunge', 1, 'knee hip', 'step', 1, ['Whole foot on a low step.', 'Push through that foot to stand up.', 'Step down slowly, then switch sides.']],
  lcu: ['Seated leg curl', 'curlleg', 1, 'knee', 'legcurl', 0, ['Line your knee up with the machine pivot.', 'Curl your heels under the seat.', 'Return over about three seconds.']],
  clf: ['Standing calf raise', 'calf', 1, 'ankle', 'calf', 1, ['Balls of your feet on a step, hand on a rail.', 'Rise as high as you can and pause.', 'Lower until you feel a stretch.']],
  plk: ['Forearm plank', 'core', 1, 'bp preg shoulder abdomen neck', 'plank', 1, ['Elbows under your shoulders.', 'Straight line from head to heels.', 'Hold 15 to 30 seconds and keep breathing. That is one set.']],
  pal: ['Cable press-out', 'core', 1, 'abdomen', 'pallof', 0, ['Stand side-on to a cable at chest height.', 'Press the handle straight out from your chest.', 'Do not let it twist you. Switch sides.']],
  bug: ['Dead bug', 'core', 1, 'preg abdomen neck', 'bug', 1, ['On your back, arms and knees up.', 'Lower the opposite arm and leg.', 'Keep your lower back on the floor.']],
  brc: ['Standing brace and breathe', 'core', 1, '', 'pallof', 1, ['Stand tall with your hands out in front.', 'Breathe out slowly and gently draw your belly in.', 'Hold for one breath, then relax.']],
  ppa: ['Band pull-apart', 'rear', 1, '', 'apart', 1, ['Hold a light band at chest height.', 'Pull your hands apart until the band meets your chest.', 'Return slowly. Use a lighter band if it pinches.']],
  bic: ['Dumbbell curl', 'bi', 1, 'wrist', 'curl', 0, ['Elbows stay by your sides.', 'Curl up without swinging.', 'Lower fully.']],
  tri: ['Cable pressdown', 'tri', 1, 'wrist', 'pressdown', 0, ['Elbows pinned to your sides.', 'Push down until your arms are straight.', 'Let it rise slowly to 90 degrees.']]
};
const T = {
  A: ['Full body A', 'squat hpush hrow hinge core vpull side'], B: ['Full body B', 'hinge vpull vpush lunge core hrow bi'], C: ['Full body C', 'squat hrow hpush curlleg core tri calf'],
  U: ['Upper body', 'hpush vpull hrow vpush rear bi tri'], L: ['Lower body', 'squat hinge curlleg lunge calf core'],
  P: ['Push', 'hpush vpush side tri hpush core'], Q: ['Pull', 'vpull hrow rear bi hinge core']
};

/* ---- figure drawing (ported verbatim) ---- */
const c = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
const ST = { h: [97, 11], s: [95, 26], p: [95, 64], k: [95, 94], a: [95, 124], f: 1 };
const SEAT = { h: [82, 46], s: [80, 62], p: [76, 102], k: [106, 102], a: [108, 124], f: 1 };
const PO = {
  squat: [{ ...ST, e: [100, 45], w: [109, 36] }, { h: [103, 40], s: [96, 54], p: [80, 90], k: [108, 97], a: [95, 124], f: 1, e: [102, 72], w: [112, 60] }, '', 1],
  bsquat: [{ ...ST, e: [84, 42], w: [90, 26] }, { h: [105, 40], s: [96, 54], p: [80, 90], k: [108, 97], a: [95, 124], f: 1, e: [84, 68], w: [90, 52] }, '', 1],
  legpress: [{ h: [37, 58], s: [45, 72], p: [68, 104], k: [73, 74], a: [101, 85], e: [50, 92], w: [66, 98] }, { h: [37, 58], s: [45, 72], p: [68, 104], k: [90, 83], a: [118, 75], e: [50, 92], w: [66, 98] }, 'M32 70L60 114H84M112 58L130 92'],
  hinge: [{ ...ST, e: [97, 46], w: [101, 66] }, { h: [132, 50], s: [117, 56], p: [80, 69], k: [97, 94], a: [95, 124], f: 1, e: [117, 76], w: [116, 96] }, '', 1],
  bridge: [{ h: [36, 117], s: [50, 119], p: [90, 121], k: [108, 96], a: [122, 122], f: 1, e: [66, 123], w: [84, 123] }, { h: [36, 117], s: [50, 119], p: [88, 100], k: [114, 92], a: [122, 122], f: 1, e: [66, 123], w: [84, 123] }, ''],
  hipext: [{ ...ST, e: [108, 44], w: [124, 42] }, { ...ST, e: [108, 44], w: [124, 42], k2: [80, 90], a2: [62, 114] }, 'M127 30V126'],
  press: [{ h: [44, 84], s: [60, 87], p: [100, 88], k: [122, 98], a: [124, 124], f: 1, e: [66, 106], w: [64, 74] }, { h: [44, 84], s: [60, 87], p: [100, 88], k: [122, 98], a: [124, 124], f: 1, e: [61, 66], w: [62, 44] }, 'M34 98H110M48 98V126M98 98V126', 1],
  mpress: [{ ...SEAT, e: [80, 82], w: [98, 72] }, { ...SEAT, e: [100, 66], w: [120, 66] }, 'M64 44V112H96M124 54V78'],
  wall: [{ h: [110, 24], s: [102, 37], p: [84, 72], k: [72, 98], a: [60, 124], f: 1, e: [110, 54], w: [126, 42] }, { h: [98, 16], s: [91, 30], p: [78, 68], k: [69, 96], a: [60, 124], f: 1, e: [109, 37], w: [126, 42] }, 'M131 -6V126'],
  ohp: [{ ...SEAT, h: [80, 46], e: [94, 74], w: [98, 54] }, { ...SEAT, h: [80, 46], e: [94, 46], w: [98, 24] }, 'M64 50V112H96', 1],
  lateral: [{ h: [100, 12], s: [100, 30], p: [100, 66], k: [108, 95], a: [111, 124], k2: [92, 95], a2: [89, 124], e: [112, 50], w: [114, 70], e2: [88, 50], w2: [86, 70] }, { h: [100, 12], s: [100, 30], p: [100, 66], k: [108, 95], a: [111, 124], k2: [92, 95], a2: [89, 124], e: [122, 33], w: [143, 33], e2: [78, 33], w2: [57, 33] }, '', 1],
  apart: [null, { h: [100, 12], s: [100, 30], p: [100, 66], k: [108, 95], a: [111, 124], k2: [92, 95], a2: [89, 124], e: [122, 35], w: [143, 37], e2: [78, 35], w2: [57, 37] }, 'M57 44H143'],
  pulldown: [{ ...SEAT, e: [92, 44], w: [100, 24] }, { ...SEAT, e: [90, 82], w: [102, 62] }, 'M102 -16V56M92 57H112M66 112H98'],
  row: [{ h: [82, 48], s: [80, 64], p: [78, 104], k: [106, 96], a: [132, 108], e: [100, 70], w: [120, 74] }, { h: [80, 48], s: [78, 64], p: [78, 104], k: [106, 96], a: [132, 108], e: [66, 82], w: [90, 78] }, 'M94 78H180M138 90V118M62 112H100'],
  mrow: [{ ...SEAT, e: [100, 70], w: [120, 72] }, { ...SEAT, e: [64, 78], w: [86, 78] }, 'M94 54V92M62 112H96M124 60V84'],
  srow: [{ ...ST, e: [113, 40], w: [132, 48] }, { ...ST, e: [80, 44], w: [102, 50] }, 'M106 50H178M178 20V126'],
  split: [{ h: [92, 11], s: [91, 26], p: [90, 66], k: [112, 90], a: [116, 124], f: 1, k2: [78, 94], a2: [56, 118], e: [92, 46], w: [93, 66] }, { h: [96, 33], s: [94, 48], p: [92, 88], k: [121, 92], a: [116, 124], f: 1, k2: [84, 117], a2: [56, 120], e: [95, 68], w: [96, 88] }, '', 1],
  step: [{ h: [100, 18], s: [96, 33], p: [90, 72], k: [118, 82], a: [112, 110], f: 1, k2: [88, 100], a2: [80, 124], e: [98, 53], w: [104, 71] }, { h: [114, -3], s: [112, 12], p: [112, 50], k: [112, 80], a: [112, 110], f: 1, e: [112, 32], w: [118, 50] }, 'M94 116H138V126H94Z'],
  legcurl: [{ ...SEAT, a: [135, 96], f: 0, e: [84, 80], w: [96, 94] }, { ...SEAT, a: [98, 124], f: 0, e: [84, 80], w: [96, 94] }, 'M64 44V112H98'],
  calf: [{ ...ST, a: [95, 118], k: [95, 90], p: [95, 60], s: [95, 24], h: [97, 9], f: 1, e: [110, 40], w: [126, 44] }, { h: [97, -5], s: [95, 11], p: [95, 48], k: [95, 78], a: [95, 107], f: 1, e: [110, 28], w: [126, 44] }, 'M98 122H120M130 30V126'],
  plank: [null, { h: [146, 86], s: [130, 92], p: [88, 103], k: [62, 111], a: [38, 118], e: [130, 121], w: [150, 121] }, ''],
  pallof: [{ ...ST, e: [102, 46], w: [112, 36] }, { ...ST, e: [115, 36], w: [136, 36] }, '', 0],
  bug: [{ h: [45, 116], s: [60, 118], p: [100, 119], k: [102, 88], a: [130, 88], e: [60, 98], w: [60, 78] }, { h: [45, 116], s: [60, 118], p: [100, 119], k: [129, 112], a: [158, 108], k2: [102, 88], a2: [130, 88], e: [46, 102], w: [30, 92] }, ''],
  curl: [{ ...ST, e: [98, 47], w: [102, 68] }, { ...ST, e: [98, 47], w: [115, 35] }, '', 1],
  pressdown: [{ ...ST, e: [94, 48], w: [114, 42] }, { ...ST, e: [94, 48], w: [106, 66] }, 'M122 -16L108 62'],
  walk: [null, { h: [99, 7], s: [96, 22], p: [92, 60], k: [106, 86], a: [106, 116], f: 1, k2: [84, 88], a2: [62, 108], e: [106, 40], w: [122, 46] }, 'M50 124L140 116L150 48L136 46'],
  bike: [null, { h: [100, 40], s: [90, 54], p: [72, 86], k: [100, 84], a: [98, 112], f: 1, e: [106, 68], w: [124, 66] }, 'M62 90H82M72 92V126M126 68V126M54 126H146' + c(98, 108, 12)]
};
const lim = (s, k, a, f) => k ? `M${s}L${k}L${a}` + (f ? `L${a[0] + 11} ${a[1]}` : '') : '';
const body = (j) => j ? `M${j.s}L${j.p}` + lim(j.p, j.k, j.a, j.f) + lim(j.p, j.k2, j.a2) + lim(j.s, j.e, j.w) + lim(j.s, j.e2, j.w2) + c(j.h[0], j.h[1], 7) : '';

/* ---- helpers (ported) ---- */
const num = (v) => { const n = parseFloat(v); return isFinite(n) ? n : 0; };
const has = (a, v) => (a || []).indexOf(v) >= 0;
const real = (a) => (a || []).filter((v) => v !== 'none');
const plates = (n, done, dark) => Array.from({ length: n }, (_, i) => { const on = i < done; return { h: PH[i % 7], bg: on ? PC[i % 7] : 'transparent', bd: on ? (PC[i % 7] === '#FFFFFF' ? '#6B747E' : PC[i % 7]) : (dark ? '#8B949E' : '#6B747E') }; });
const bmiOf = (f) => { const h = num(f.h) / 100, w = num(f.w); return h >= 1.2 && h <= 2.3 && w >= 30 && w <= 300 ? w / (h * h) : 0; };

/* HTML escaping for user-controlled strings (free-text notes, etc.) */
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

/* PRG-2: progression step per exercise. Isolation moves climb in smaller jumps
 * than compounds (fixes the prototype's flat +2.5 kg on a 5 kg lateral raise). */
const SMALL_SLOTS = ['side', 'bi', 'tri', 'rear', 'calf'];
const stepFor = (id) => { const E = EX[id]; return E && SMALL_SLOTS.indexOf(E[1]) >= 0 ? 1 : 2.5; };

/* ------------------------------------------------------------------ *
 *  Safety check (ported verbatim — PRD section 8.1)
 * ------------------------------------------------------------------ */
function holdsFor(f) {
  const o = [], ok = f.clear === 'yes';
  if (num(f.age) && num(f.age) < 18) o.push('This coach is built for adults. Under 18, train with a parent’s agreement and a qualified coach in person.');
  const s = real(f.sym);
  if (s.length) o.push('You ticked: ' + Q.sym[2].filter((x) => has(s, x[0])).map((x) => x[1].toLowerCase()).join(', ') + '. That needs a check-up before any training.');
  if (!ok) {
    if (has(f.cond, 'heart') || has(f.area, 'chestop')) o.push('With a heart condition or chest surgery, get your doctor’s go-ahead first. Ask about supervised cardiac rehab too.');
    if (f.level === 'new' && (has(f.cond, 'diab') || has(f.cond, 'kidney'))) o.push('You are starting from no training and have diabetes or kidney disease. Exercise guidelines advise a medical check first.');
    if (has(f.cond, 'preg')) o.push('In pregnancy or soon after birth, get your doctor’s or midwife’s go-ahead first.');
    if (real(f.area).length && (f.when === 'new' || f.when === 'mid')) o.push('Your surgery or injury was within the last year. Ask your surgeon or physio what is safe to load now.');
  }
  return o;
}

/* ------------------------------------------------------------------ *
 *  Equipment model (PRD ONB-7). Each exercise needs ALL its listed items;
 *  [] means bodyweight (always available). `equip` null/undefined = no gym
 *  profile set yet, so everything is treated as available (prior behaviour).
 * ------------------------------------------------------------------ */
const EQUIP_GROUPS = [
  ['Free weights', [['dumbbells', 'Dumbbells'], ['barbell', 'Barbell & plates'], ['rack', 'Squat rack / cage'], ['bench', 'Flat bench']]],
  ['Machines', [['chestpress', 'Chest press machine'], ['shoulderpress', 'Shoulder press machine'], ['latpulldown', 'Lat pulldown'], ['rowmachine', 'Row machine'], ['legpress', 'Leg press'], ['legcurl', 'Leg curl machine'], ['cable', 'Cable / functional trainer']]],
  ['Cardio', [['treadmill', 'Treadmill'], ['bike', 'Exercise bike']]],
  ['Bars & bands', [['pullup', 'Pull-up bar / assist'], ['bands', 'Resistance bands']]]
];
const EQUIP_LABEL = {}; EQUIP_GROUPS.forEach(([, items]) => items.forEach(([k, l]) => { EQUIP_LABEL[k] = l; }));
const ALL_EQUIP = Object.keys(EQUIP_LABEL);
const EX_EQUIP = {
  bsq: ['barbell', 'rack'], gob: ['dumbbells'], lpr: ['legpress'], box: ['bench'],
  rdl: ['barbell'], drd: ['dumbbells'], bri: [], hex: [],
  bbp: ['barbell', 'bench'], dbp: ['dumbbells', 'bench'], mcp: ['chestpress'], wpu: [],
  dsp: ['dumbbells'], msp: ['shoulderpress'], lat: ['dumbbells'],
  pul: ['pullup'], lpd: ['latpulldown'], csr: ['rowmachine'], scr: ['cable'], brw: ['bands'],
  spl: [], stp: [], lcu: ['legcurl'], clf: [],
  plk: [], pal: ['cable'], bug: [], brc: [], ppa: ['bands'],
  bic: ['dumbbells'], tri: ['cable'],
  warm: [], cool: [], walk: ['treadmill'], bike: ['bike']
};
const hasEquip = (equip, id) => { if (!equip) return true; return (EX_EQUIP[id] || []).every((k) => equip.indexOf(k) >= 0); };
WHY.equip = 'the equipment your gym is missing';

/* ------------------------------------------------------------------ *
 *  Weekly plan builder (ported verbatim — PRD section 7.3 + Appendix A)
 *  `equip` (optional) restricts the plan to the gym's available equipment.
 * ------------------------------------------------------------------ */
function build(f, blocked, equip) {
  const bmi = bmiOf(f), age = num(f.age), days = num(f.days), min = num(f.min), C = f.cond;
  const caution = has(C, 'bp') || has(C, 'heart') || has(C, 'kidney') || has(C, 'preg') || has(C, 'osteo') || age >= 60 || has(f.area, 'chestop') || (real(f.area).length > 0 && f.when === 'new');
  let goal = f.goal; const noCut = has(C, 'ed') || has(C, 'preg') || (bmi && bmi < 18.5);
  if (goal === 'lose' && noCut) goal = 'fit';
  const bad = real(f.area).slice();
  if (has(C, 'bp') || has(C, 'heart') || has(f.area, 'chestop')) bad.push('bp');
  if (has(C, 'disc')) bad.push('back');
  if (has(C, 'preg')) bad.push('preg');
  if (has(C, 'osteo')) bad.push('osteo');
  const lvl = f.level === 'reg' && !caution ? 2 : 1;
  const sets = min < 30 || f.level === 'new' ? 2 : min >= 75 && !caution ? 4 : 3;
  const rest = goal === 'strong' ? 120 : goal === 'gain' ? 90 : 60;
  const reps = caution ? '10–12' : { lose: '10–15', gain: '8–12', strong: f.level === 'new' ? '8–10' : '5–8', fit: '10–12' }[goal];
  const warm = caution || has(C, 'asthma') ? (min < 30 ? 5 : min < 45 ? 7 : 10) : (min < 30 ? 4 : 5), cool = min < 30 ? 3 : 5;
  const per = sets * (45 + rest) / 60 + 1;
  const easy = has(bad, 'knee') || has(bad, 'hip') || has(bad, 'ankle') || has(C, 'arth') || has(C, 'preg') || bmi >= 30;
  // Pick a cardio machine the gym actually has (bike preferred for joint-friendly).
  let cid = easy ? 'bike' : 'walk';
  if (!hasEquip(equip, cid)) { const alt = cid === 'bike' ? 'walk' : 'bike'; cid = hasEquip(equip, alt) ? alt : null; }
  const cname = cid === 'bike' ? 'Stationary bike' : cid === 'walk' ? 'Incline treadmill walk' : null;
  const want = Math.min(Math.round(min * ({ lose: .25, fit: .2, gain: 0, strong: 0 }[goal])), Math.floor(min - warm - cool - 2 * per)), cardio = (min < 30 || want < 5 || !cid) ? 0 : want;
  const slots = {}; Object.keys(EX).forEach((id) => { (slots[EX[id][1]] = slots[EX[id][1]] || []).push(id); });
  const occ = {}, sw = {};
  const pick = (slot) => {
    const lv = (slots[slot] || []).filter((id) => EX[id][2] <= lvl);
    const why = (id) => {
      if (has(blocked, id)) return 'pain';
      const t = EX[id][3].split(' ').find((x) => x && has(bad, x));
      if (t) return t;
      if (!hasEquip(equip, id)) return 'equip';
      return undefined;
    };
    const out = lv.filter(why), good = lv.filter((id) => !why(id));
    const n = occ[slot] || 0; occ[slot] = n + 1;
    const strict = good.filter((id) => ['box', 'hex', 'wpu', 'brw', 'brc'].indexOf(id) < 0);
    const pool = strict.length ? strict : good;
    const id = pool.length ? pool[n % pool.length] : null;
    if (out.length) {
      const r = []; out.forEach((o) => { const t = WHY[why(o)]; if (r.indexOf(t) < 0) r.push(t); });
      const names = out.map((o) => EX[o][0].toLowerCase()).join(', ');
      if (!sw[slot]) sw[slot] = { use: id ? 'Using ' + pool.slice(0, 2).map((p) => EX[p][0].toLowerCase()).join(' and ') : 'No ' + { hpush: 'chest presses', vpush: 'overhead pressing', vpull: 'overhead pulling', side: 'side raises', curlleg: 'leg curls', bi: 'arm curls', tri: 'pressdowns', lunge: 'lunges or steps', calf: 'calf raises' }[slot], why: 'Left out ' + names + ' because of ' + r.join(' and ') + '.' };
    }
    return id;
  };
  const item = (id) => ({ id, name: EX[id][0], sets, reps: id === 'plk' ? '15–30 sec' : reps, rest, slot: EX[id][1] });
  const timed = (id, name, m) => ({ id, name, sets: 1, reps: m + ' min', rest: 0, m });
  const cap = f.level === 'new' ? 3 : f.level === 'some' || caution ? 4 : 6;
  const lay = days <= 2 ? 'L..L...' : days === 3 ? 'L.L.L..' : cap === 3 ? { 4: 'LCL.L..', 5: 'LCLCL..', 6: 'LCLCLC.' }[days] : days === 4 ? 'LL.LL..' : cap === 4 ? { 5: 'LLCLL..', 6: 'LLCLLC.' }[days] : { 5: 'LLL.LL.', 6: 'LLLLLL.' }[days];
  const nl = lay.split('L').length - 1, seq = { 2: 'AB', 3: 'ABC', 4: 'ULUL', 5: 'PQLUL', 6: 'PQLPQL' }[nl];
  let li = 0;
  const week = lay.split('').map((ch, i) => {
    if (ch === '.') return { i, rest: true, train: false, name: 'Rest', sub: 'Recover, or take an easy walk', items: [], mins: 0, plate: '#C9CFD6' };
    let name, items = [timed('warm', 'Warm-up', warm)], t;
    if (ch === 'L') {
      const k = seq[li++]; name = T[k][0];
      const n = Math.max(2, Math.min(8, Math.floor((min - warm - cool - cardio) / per)));
      const ids = [];
      T[k][1].split(' ').concat(['core', 'rear', 'hrow']).forEach((s) => { if (ids.length < n) { const id = pick(s); if (id && ids.indexOf(id) < 0) ids.push(id); } });
      ids.forEach((id) => items.push(item(id)));
      if (cardio) items.push(timed(cid, cname, cardio));
      t = warm + cool + cardio + ids.length * per;
    } else {
      name = 'Cardio and mobility'; const ids = min < 45 ? [] : ['core', 'rear'].map(pick).filter(Boolean);
      if (cid) {
        const m = Math.min(40, Math.max(10, Math.round(min - warm - cool - ids.length * per)));
        items.push(timed(cid, cname, m)); ids.forEach((id) => items.push(item(id))); t = warm + cool + m + ids.length * per;
      } else {
        ids.forEach((id) => items.push(item(id))); t = warm + cool + ids.length * per;  // no cardio machine → mobility only
      }
    }
    items.push(timed('cool', 'Cool-down', cool));
    return { i, train: true, rest: false, name, items, mins: Math.min(min, Math.round(t)), plate: ch === 'L' ? PC[(li - 1) % 4] : '#8B949E' };
  });
  const N = [];
  N.push(caution || f.level === 'new' ? 'Pick weights that leave about 4 good reps in reserve. You should be able to talk between sets.' : 'Pick weights that leave about 2 good reps in reserve.');
  if (f.clear === 'no' && (real(f.area).length || real(C).some((x) => x !== 'thyroid' && x !== 'ed'))) N.push('You haven’t been cleared by a doctor yet. Keep to light weights and book that conversation before you add more.');
  if (f.goal === 'lose' && goal !== 'lose') N.push('I set your plan to fitness and strength. Weight loss isn’t a safe target with the answers you gave, so talk it over with your doctor.');
  if (has(bad, 'bp')) N.push('Never hold your breath while lifting. If your reading is above 160/100, check with your doctor before training. Go by how you feel, since some heart medicines blunt your pulse.');
  if (has(C, 'diab')) N.push('Check your sugar before and after, and carry fast sugar. If you take insulin or tablets that can cause lows, ask your doctor about adjusting around workouts.');
  if (has(C, 'asthma')) N.push('Keep your reliever inhaler with you and don’t cut the warm-up short.');
  if (has(C, 'thyroid')) N.push('If your thyroid levels are still being adjusted, expect more tired days and go lighter on them.');
  if (has(C, 'kidney')) N.push('Ask your kidney team about protein, fluids and supplements before changing any of them.');
  if (has(C, 'arth')) N.push('Mild soreness that settles within a day is usually fine. Swollen or hot joints mean rest.');
  if (has(C, 'osteo')) N.push('Avoid sit-ups, toe touches and loaded twisting.');
  if (has(C, 'preg')) N.push('Stop for bleeding, fluid leaking, contractions, dizziness or calf pain, and call your doctor.');
  if (cap < days && f.level === 'new') N.push('You asked for ' + days + ' days. While you’re starting out, 3 are for lifting and the rest are easier.');
  if (equip && !cid && (goal === 'lose' || goal === 'fit')) N.push('No cardio machine at your gym, so cardio is left out of the plan. Add a brisk 15–20 minute walk outside after your session.');
  if (equip) N.push('Built around the equipment you marked at your gym. Open “My gym” from Progress to update it.');
  if (f.other.trim()) N.push('Show this to your trainer or doctor, as it isn’t built into the plan: “' + f.other.trim() + '”');
  return { week, swaps: Object.values(sw).slice(0, 6), notes: N, goal, bmi, noCut };
}

/* ------------------------------------------------------------------ *
 *  Food guidance (ported verbatim — PRD section 7.6)
 *  FOD-3 fix: "Little protein" (lowp) now produces a tip.
 * ------------------------------------------------------------------ */
function foodFor(f, plan) {
  const C = f.cond, w = num(f.w), h = num(f.h), age = num(f.age), A = f.allergy, D = f.diet;
  const hide = has(C, 'ed') || has(C, 'kidney') || has(C, 'preg') || has(C, 'diab') || plan.bmi < 18.5;
  const ref = Math.min(w, 25 * (h / 100) ** 2), r5 = (n) => Math.round(n / 5) * 5;
  const bmr = 10 * w + 6.25 * h - 5 * age + (f.sex === 'm' ? 5 : f.sex === 'f' ? -161 : -78);
  const keep = bmr * (num(f.days) >= 4 ? 1.5 : 1.4);
  const cut = plan.goal === 'lose' && plan.bmi >= 23;
  let k = cut ? Math.max(keep * .85, bmr, 1500) : plan.goal === 'gain' ? keep * 1.1 : keep;
  k = Math.round(k / 50) * 50;
  let src = { veg: ['Paneer', 'Curd', 'Dal', 'Rajma', 'Chana', 'Soy chunks', 'Tofu', 'Sprouts'], egg: ['Eggs', 'Paneer', 'Curd', 'Dal', 'Chana', 'Soy chunks', 'Tofu'], non: ['Chicken', 'Fish', 'Eggs', 'Curd', 'Dal', 'Paneer', 'Rajma'], vegan: ['Tofu', 'Soy chunks', 'Dal', 'Rajma', 'Chana', 'Sprouts', 'Peanuts'], jain: ['Paneer', 'Curd', 'Moong dal', 'Chana', 'Rajma', 'Tofu', 'Soy chunks'] }[D] || [];
  const drop = []; if (has(A, 'dairy')) drop.push('Paneer', 'Curd'); if (has(A, 'soy')) drop.push('Tofu', 'Soy chunks'); if (has(A, 'nut')) drop.push('Peanuts'); if (has(A, 'fish')) drop.push('Fish');
  src = src.filter((x) => drop.indexOf(x) < 0).concat(has(A, 'gluten') ? ['Rice', 'Jowar or bajra roti'] : ['Whole-wheat roti', 'Rice'], ['Vegetables', 'Fruit']);
  const H = f.habit, t = [];
  if (has(H, 'skip')) t.push('Eat regular meals. Start with a protein-rich breakfast.');
  if (has(H, 'lowp') && !hide) t.push('You eat little protein now. Build every meal around a protein source — a palm-sized portion of paneer, dal, curd, eggs or chicken.');
  if (has(H, 'sweet') && !has(C, 'ed')) t.push('Swap sugary drinks for water' + (has(A, 'dairy') || D === 'vegan' ? '' : ', plain chaas') + ' or unsweetened tea.');
  if (has(H, 'out')) t.push('When you order in, choose a grilled or dal-based main and add a vegetable side.');
  if (has(H, 'late')) t.push('Move dinner earlier when you can, especially before a morning session.');
  if (has(H, 'alc')) t.push('Avoid alcohol the night before and the day of training.');
  if (!has(C, 'kidney')) t.push('Put a protein food in every meal rather than one large serving.');
  t.push('Have a light snack such as a banana 1 to 2 hours before training if you feel flat.');
  if (D === 'vegan' || D === 'veg' || D === 'jain') t.push('Ask your doctor about a B12 test. Plant-based diets often run low.');
  return { nums: !hide, protein: r5(ref * 1.2) + '–' + r5(ref * 1.6) + ' g', kcal: '~' + k.toLocaleString('en-IN'), msg: hide ? 'I’ve left out calorie and protein targets because of your health answers. A doctor or dietitian should set those with you.' : (cut ? 'A small cut of about 15%, so you lose weight slowly and keep muscle.' : plan.goal === 'gain' ? 'About 10% above what you burn, to support muscle gain.' : plan.goal === 'lose' ? 'Your BMI is already in the healthy range, so this keeps weight steady while training changes your shape.' : 'Roughly enough to hold your weight steady.') + ' These are estimates, so adjust to how your weight moves over 3 to 4 weeks.', src, tips: t.slice(0, 7) };
}

/* ------------------------------------------------------------------ *
 *  Exercise-video helpers (new design: 3D trainer + video library)
 * ------------------------------------------------------------------ */
const badOf = (f) => {
  const C = f.cond, b = real(f.area).slice();
  if (has(C, 'bp') || has(C, 'heart') || has(f.area, 'chestop')) b.push('bp');
  if (has(C, 'disc')) b.push('back');
  if (has(C, 'preg')) b.push('preg');
  if (has(C, 'osteo')) b.push('osteo');
  return b;
};
const whyNot = (f, blocked, id, equip) => {
  if (!EX[id]) return '';
  if (has(blocked, id)) return WHY.pain;
  const b = badOf(f), t = EX[id][3].split(' ').find((x) => x && has(b, x));
  if (t) return WHY[t];
  if (!hasEquip(equip, id)) return WHY.equip;
  return '';
};
const LIB = [
  ['Legs', ['bsq', 'gob', 'lpr', 'box', 'spl', 'stp', 'lcu', 'clf']],
  ['Hips', ['rdl', 'drd', 'bri', 'hex']],
  ['Chest and shoulders', ['bbp', 'dbp', 'mcp', 'wpu', 'dsp', 'msp', 'lat']],
  ['Back', ['pul', 'lpd', 'csr', 'scr', 'brw', 'ppa']],
  ['Arms', ['bic', 'tri']],
  ['Core', ['plk', 'pal', 'bug', 'brc']],
  ['Warm-up, cardio and cool-down', ['warm', 'walk', 'bike', 'cool']]
];
const OTHER = { warm: 'Warm-up', cool: 'Cool-down', walk: 'Incline treadmill walk', bike: 'Stationary bike' };
const nameOf = (id) => EX[id] ? EX[id][0] : OTHER[id];
const cuesOf = (id) => EX[id] ? EX[id][6]
  : id === 'warm' ? ['March on the spot until you feel warm.', 'Make big, slow arm circles each way.', 'Then do one light set of your first exercise.']
  : id === 'cool' ? ['Walk slowly until your breathing settles.', 'One heel forward, toes up, hips back. Hold 20 seconds a side.', 'Keep your back long. A gentle pull is enough.']
  : ['Set a pace where you can talk but not sing.', id === 'bike' ? 'Seat height: your knee stays slightly bent at the bottom.' : 'Use a gentle incline and keep your hands off the rails if steady.', 'Slow down over the last two minutes.'];
const figOf = (id) => { const po = PO[EX[id] ? EX[id][4] : id]; return po ? { ghost: body(po[0]), solid: body(po[1]), gear: po[2] || '' } : {}; };

/* ------------------------------------------------------------------ *
 *  Trainer: a 3D animated exercise player (three.js via window.GymDemo).
 *  Lives in a persistent, detached host node so it survives the app's
 *  full-DOM re-renders — we re-attach it instead of rebuilding it, which
 *  keeps the WebGL context (and the running animation) alive. Falls back
 *  to the static SVG figure when WebGL2 is unavailable.
 * ------------------------------------------------------------------ */
let trainerHost = null;   // detached <div> holding the player DOM
let trainer = null;       // { id, player, playing, slow, mus, view, step }
const reducedMotion = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
const PLAY_ICON = 'M5 2l14 9-14 9z';
const PAUSE_ICON = 'M5 3h4v16H5zM13 3h4v16h-4z';

function trainerCardHTML(spec, live) {
  const title = spec.title || 'Exercise';
  const film = 'https://www.youtube.com/results?search_query=' + encodeURIComponent('how to do ' + title.toLowerCase() + ' correct form');
  const steps = (spec.cues || []).map((t, i) =>
    `<button type="button" class="gc-tr-step" data-step="${i}" style="display:flex; gap:10px; align-items:center; text-align:left; min-height:48px; padding:8px 10px; border:0; border-radius:8px; background:#F2F4F6; color:#14181C; font:inherit; cursor:pointer"><span style="font-family:'Barlow Condensed',sans-serif; font-weight:700; font-size:22px; width:16px; flex:none; color:#1553C7">${i + 1}</span><span>${esc(t)}</span></button>`
  ).join('');
  const stage = live
    ? `<canvas class="gc-tr-canvas" role="img" aria-label="${esc(title)}, moving demonstration" style="display:block; width:100%; height:290px; cursor:grab"></canvas>
       <div style="position:absolute; left:10px; right:10px; top:10px; display:flex; justify-content:space-between; gap:8px; align-items:flex-start; pointer-events:none">
         <span class="gc-tr-cap" style="background:#14181C; color:#FFFFFF; font-weight:700; font-size:15px; padding:5px 10px; border-radius:6px"></span>
         <span class="gc-tr-cnt" style="background:#FFFFFF; font-weight:700; font-size:15px; padding:5px 10px; border-radius:6px; white-space:nowrap"></span>
       </div>`
    : `<svg viewBox="10 -18 180 150" role="img" aria-label="${esc(title)}, demonstration" style="display:block; width:100%; height:290px"><path d="M14 128H186" stroke="#C9CFD6" stroke-width="2" fill="none"></path><path d="${spec.fig && spec.fig.gear || ''}" stroke="#6B747E" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"></path><path d="${spec.fig && spec.fig.ghost || ''}" stroke="#8FB0EC" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"></path><path d="${spec.fig && spec.fig.solid || ''}" stroke="#1553C7" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"></path></svg>`;
  const controls = live
    ? `<div style="background:#14181C; color:#FFFFFF; display:flex; align-items:center; gap:10px; padding:6px 10px">
         <button type="button" class="gc-tr-play" aria-label="Pause" style="width:48px; height:48px; flex:none; border:0; border-radius:8px; background:#F2B705; cursor:pointer; display:flex; align-items:center; justify-content:center"><svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><path class="gc-tr-icon" d="${PAUSE_ICON}" fill="#14181C"></path></svg></button>
         <input type="range" class="gc-tr-bar" min="0" max="1000" value="0" aria-label="Position in the movement" style="flex:1; min-width:0; height:44px; margin:0; accent-color:#F2B705; cursor:pointer">
         <button type="button" class="gc-tr-speed" aria-label="Switch to slow motion" style="width:60px; height:44px; flex:none; border:1.5px solid #8B949E; border-radius:8px; background:transparent; color:#FFFFFF; font:inherit; font-weight:700; cursor:pointer">1×</button>
       </div>
       <div style="padding:12px 12px 0; display:flex; flex-direction:column; gap:8px">
         <div style="display:grid; grid-template-columns:repeat(4, minmax(0,1fr)); gap:6px">
           <button type="button" class="gc-tr-view" data-view="front" style="min-height:44px; border:1.5px solid #9AA3AD; border-radius:8px; background:#FFFFFF; color:#14181C; font:inherit; font-size:15px; font-weight:600; cursor:pointer; padding:0 4px">Front</button>
           <button type="button" class="gc-tr-view" data-view="side" style="min-height:44px; border:1.5px solid #9AA3AD; border-radius:8px; background:#FFFFFF; color:#14181C; font:inherit; font-size:15px; font-weight:600; cursor:pointer; padding:0 4px">Side</button>
           <button type="button" class="gc-tr-view" data-view="back" style="min-height:44px; border:1.5px solid #9AA3AD; border-radius:8px; background:#FFFFFF; color:#14181C; font:inherit; font-size:15px; font-weight:600; cursor:pointer; padding:0 4px">Back</button>
           <button type="button" class="gc-tr-view" data-view="muscles" style="min-height:44px; border:1.5px solid #1553C7; border-radius:8px; background:#1553C7; color:#FFFFFF; font:inherit; font-size:15px; font-weight:600; cursor:pointer; padding:0 4px">Muscles</button>
         </div>
         <p class="gc-tr-hint" style="margin:0; font-size:14px; color:#4A535D"></p>
       </div>`
    : '';
  return `
    <div style="width:100%; box-sizing:border-box; background:#FFFFFF; border-radius:10px; overflow:hidden; font-family:Barlow, sans-serif; font-size:16px; line-height:1.4; color:#14181C">
      <div style="position:relative; background:#DCE2E9; height:290px">${stage}</div>
      ${controls}
      <div style="padding:8px 12px 12px; display:flex; flex-direction:column; gap:6px">
        ${steps}
        <a href="${film}" target="_blank" rel="noopener" style="display:flex; align-items:center; min-height:44px; color:#1553C7; font-weight:600">Find a filmed demo on YouTube</a>
      </div>
    </div>`;
}

function destroyTrainer() {
  if (trainer && trainer.player) { try { trainer.player.destroy(); } catch (e) {} }
  if (trainerHost) trainerHost.innerHTML = '';
  trainer = null;
}

function buildTrainer(spec) {
  const G = typeof window !== 'undefined' ? window.GymDemo : null;
  const live = !!(G && G.supported());
  if (!trainerHost) trainerHost = document.createElement('div');
  trainerHost.innerHTML = trainerCardHTML(spec, live);
  trainer = { id: spec.id, spec, player: null, live, playing: !reducedMotion(), slow: false, mus: true, view: '', step: -1 };
  const host = trainerHost;

  const setIcon = () => { const p = host.querySelector('.gc-tr-icon'); if (p) p.setAttribute('d', trainer.playing ? PAUSE_ICON : PLAY_ICON); const b = host.querySelector('.gc-tr-play'); if (b) b.setAttribute('aria-label', trainer.playing ? 'Pause' : 'Play'); };
  const highlight = () => host.querySelectorAll('.gc-tr-step').forEach((el) => { el.style.background = (+el.dataset.step === trainer.step) ? '#FFF3C4' : '#F2F4F6'; });
  const viewStyle = () => host.querySelectorAll('.gc-tr-view').forEach((el) => {
    const on = el.dataset.view === 'muscles' ? trainer.mus : trainer.view === el.dataset.view;
    el.style.background = on ? '#1553C7' : '#FFFFFF'; el.style.color = on ? '#FFFFFF' : '#14181C'; el.style.borderColor = on ? '#1553C7' : '#9AA3AD'; el.setAttribute('aria-pressed', on);
  });

  if (live) {
    const canvas = host.querySelector('.gc-tr-canvas');
    const cap = host.querySelector('.gc-tr-cap');
    const cnt = host.querySelector('.gc-tr-cnt');
    const bar = host.querySelector('.gc-tr-bar');
    try {
      trainer.player = G.create(canvas, (i) => {
        if (cap && cap.textContent !== i.text) cap.textContent = i.text;
        const c = G.isLoop(trainer.id) ? 'Demo' : 'Rep ' + ((i.rep - 1) % 12 + 1);
        if (cnt && cnt.textContent !== c) cnt.textContent = c;
        if (bar && (document.activeElement !== bar || i.playing)) bar.value = Math.round(i.at * 1000);
      });
      trainer.player.load(trainer.id);
      trainer.player.play(trainer.playing);
      trainer.player.speed(trainer.slow ? .5 : 1);
      trainer.player.muscles(trainer.mus);
    } catch (e) { trainer.player = null; }

    const hint = host.querySelector('.gc-tr-hint');
    if (hint) { const mus = G.has(trainer.id) ? G.muscles(trainer.id) : []; hint.textContent = (mus.length ? 'Works your ' + mus.join(' and ') + '. ' : '') + 'Drag the picture to turn it. Tap a step to see it.'; }

    const play = host.querySelector('.gc-tr-play');
    if (play) play.addEventListener('click', () => { trainer.playing = !trainer.playing; trainer.player && trainer.player.play(trainer.playing); trainer.step = -1; setIcon(); highlight(); });
    const speed = host.querySelector('.gc-tr-speed');
    if (speed) speed.addEventListener('click', () => { trainer.slow = !trainer.slow; trainer.player && trainer.player.speed(trainer.slow ? .5 : 1); speed.textContent = trainer.slow ? '0.5×' : '1×'; speed.setAttribute('aria-label', trainer.slow ? 'Slow motion on, switch to normal speed' : 'Switch to slow motion'); });
    if (bar) bar.addEventListener('input', () => { if (!trainer.player) return; trainer.player.play(false); trainer.player.seek(bar.value / 1000); trainer.playing = false; trainer.step = -1; setIcon(); highlight(); });
    host.querySelectorAll('.gc-tr-view').forEach((el) => el.addEventListener('click', () => {
      const v = el.dataset.view;
      if (v === 'muscles') { trainer.mus = !trainer.mus; trainer.player && trainer.player.muscles(trainer.mus); }
      else { trainer.view = v; trainer.player && trainer.player.view(v); }
      viewStyle();
    }));
  }

  // Cue steps are tappable (seek) when a live player exists; harmless otherwise.
  host.querySelectorAll('.gc-tr-step').forEach((el) => el.addEventListener('click', () => {
    const i = +el.dataset.step;
    if (trainer.player && G) { trainer.player.play(false); trainer.player.seek((G.marks(trainer.id) || [])[i] || 0); trainer.playing = false; setIcon(); }
    trainer.step = i; highlight();
  }));
}

function syncTrainer(spec) {
  if (!spec) { destroyTrainer(); return; }
  const slot = document.getElementById('gc-trainer-slot');
  if (!slot) { destroyTrainer(); return; }
  if (!trainer || trainer.id !== spec.id) buildTrainer(spec);
  if (trainerHost && trainerHost.parentNode !== slot) slot.appendChild(trainerHost);
}

/* ------------------------------------------------------------------ *
 *  State + persistence
 * ------------------------------------------------------------------ */
const todayIdx = () => (new Date().getDay() + 6) % 7;

let state = {
  screen: 'login',              // login | consent | intake | hold | app | sess | done | demo
  // app tabs: today | week | videos | food | me
  step: 0,
  f: { ...EMPTY },
  tab: 'today',
  day: todayIdx(),
  blocked: [],
  kg: {},
  hist: [],
  weights: [],
  wIn: '',
  sess: null,
  demo: null,                   // { list:[ids], i, from }
  sure: false,
  // --- gym equipment (ONB-7) ---
  equip: null,                  // null = no gym profile yet; else array of equipment keys
  gymFrom: 'me',                // tab to return to from the My-gym screen
  gymDraft: null,               // equipment selection being edited on the gym screen
  media: [],                    // [{ id, type, thumb }] gym photos/videos (blobs in IndexedDB)
  aiBusy: false,                // on-device scan running
  aiMsg: '',                    // scan result summary
  // --- login / device-profile state (no backend) ---
  user: null,                   // mobile number of the signed-in profile
  authStep: 'mobile',           // mobile | pin
  authMode: '',                 // 'unlock' (existing) | 'create' (new)
  authMobile: '',               // mobile being entered
  authPin: '',                  // PIN being entered
  authPin2: '',                 // PIN confirmation (create)
  authErr: ''
};

/* ---- device-profile registry (on-device, no backend) ----
 * REG_KEY -> { session: '<mobile>', users: { '<mobile>': { salt, hash, createdAt } } }
 * Each profile's app data lives under a namespaced key: `${KEY}::${mobile}`. */
const REG_KEY = 'gym-coach-users';
const dataKey = (mobile) => KEY + '::' + (mobile || state.user);

function readReg() { try { return JSON.parse(localStorage.getItem(REG_KEY) || 'null') || { session: null, users: {} }; } catch (e) { return { session: null, users: {} }; } }
function writeReg(r) { try { localStorage.setItem(REG_KEY, JSON.stringify(r)); } catch (e) {} }

const randSalt = () => {
  try { const a = new Uint8Array(16); crypto.getRandomValues(a); return Array.from(a, (b) => b.toString(16).padStart(2, '0')).join(''); }
  catch (e) { return String(Date.now()) + Math.random(); }
};
async function hashPin(salt, pin) {
  try {
    const data = new TextEncoder().encode(salt + ':' + pin);
    const buf = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
  } catch (e) {
    // Fallback (older/insecure contexts): a simple non-crypto hash. PIN security
    // here is only a light on-device guard; see README.
    let h = 0; const s = salt + ':' + pin; for (let i = 0; i < s.length; i++) { h = (h * 31 + s.charCodeAt(i)) | 0; } return 'x' + (h >>> 0).toString(16);
  }
}
const validMobile = (m) => /^[6-9]\d{9}$/.test(m);  // Indian 10-digit mobile
const validPin = (p) => /^\d{4,6}$/.test(p);

/* Load a signed-in profile's data into state. */
function loadUserData(mobile) {
  state.user = mobile;
  let v = null;
  try { v = JSON.parse(localStorage.getItem(dataKey(mobile)) || 'null'); } catch (e) {}
  const f = { ...EMPTY, ...((v && v.f) || {}) };
  Object.assign(state, {
    f, blocked: (v && v.blocked) || [], kg: (v && v.kg) || {}, hist: (v && v.hist) || [],
    weights: (v && v.weights) || [], sess: (v && v.sess) || null, equip: (v && v.equip) || null,
    media: [], step: 0, tab: 'today', day: todayIdx(), sure: false
  });
  loadMedia(mobile);  // async: pull gym photo/video thumbnails from IndexedDB
  if (v && v.ready) {
    if (v.screen === 'sess' && v.sess) state.screen = 'sess';   // SES-5 resume
    else state.screen = holdsFor(f).length ? 'hold' : 'app';
  } else {
    state.screen = v && v.consented ? 'intake' : 'consent';
  }
}

function load() {
  const reg = readReg();
  if (reg.session && reg.users[reg.session]) { loadUserData(reg.session); return; }
  state.screen = 'login';
}

function persist() {
  if (!state.user) return;                 // only the login screens run without a user
  try {
    localStorage.setItem(dataKey(), JSON.stringify({
      f: state.f, blocked: state.blocked, kg: state.kg, hist: state.hist, weights: state.weights,
      sess: state.sess, equip: state.equip, screen: state.screen === 'gym' ? 'app' : state.screen,
      ready: state.screen !== 'intake' && state.screen !== 'consent' && state.screen !== 'login',
      consented: state.screen !== 'consent' && state.screen !== 'login'
    }));
  } catch (e) {}
}

/* Sign out: keep the profile + its data, just drop the live session. */
function logout() {
  const reg = readReg(); reg.session = null; writeReg(reg);
  destroyTrainer();
  Object.assign(state, { user: null, screen: 'login', authStep: 'mobile', authMode: '', authMobile: '', authPin: '', authPin2: '', authErr: '', f: { ...EMPTY }, blocked: [], kg: {}, hist: [], weights: [], sess: null, demo: null });
  render();
}

function setState(patch, opts) {
  Object.assign(state, patch);
  if (!opts || opts.save !== false) persist();
  render();
}

/* ------------------------------------------------------------------ *
 *  Gym media (photos/videos) — stored per profile in IndexedDB.
 *  localStorage can't hold binary; IndexedDB keeps the blobs on-device.
 * ------------------------------------------------------------------ */
const IDB_NAME = 'gym-coach-media', IDB_STORE = 'media';
function idb() {
  return new Promise((res, rej) => {
    if (typeof indexedDB === 'undefined') return rej(new Error('no-idb'));
    const r = indexedDB.open(IDB_NAME, 1);
    r.onupgradeneeded = () => { const db = r.result; if (!db.objectStoreNames.contains(IDB_STORE)) db.createObjectStore(IDB_STORE, { keyPath: 'id' }); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
}
async function idbAdd(rec) { const db = await idb(); return new Promise((res, rej) => { const tx = db.transaction(IDB_STORE, 'readwrite'); tx.objectStore(IDB_STORE).put(rec); tx.oncomplete = res; tx.onerror = () => rej(tx.error); }); }
async function idbAllForUser(mobile) { const db = await idb(); return new Promise((res) => { const out = []; const tx = db.transaction(IDB_STORE, 'readonly'); const cur = tx.objectStore(IDB_STORE).openCursor(); cur.onsuccess = (e) => { const c = e.target.result; if (c) { if (c.value.user === mobile) out.push(c.value); c.continue(); } else res(out); }; cur.onerror = () => res(out); }); }
async function idbDel(id) { const db = await idb(); return new Promise((res) => { const tx = db.transaction(IDB_STORE, 'readwrite'); tx.objectStore(IDB_STORE).delete(id); tx.oncomplete = res; tx.onerror = res; }); }

async function loadMedia(mobile) {
  if (typeof indexedDB === 'undefined') return;
  try {
    const recs = await idbAllForUser(mobile);
    if (state.user !== mobile) return;
    state.media = recs.sort((a, b) => a.at - b.at).map((r) => ({ id: r.id, type: r.type, thumb: r.thumb }));
    if (state.screen === 'gym') render();
  } catch (e) {}
}

function drawScaled(src, w, h) {
  const max = 360, scale = Math.min(1, max / Math.max(w || max, h || max));
  const cw = Math.max(1, Math.round((w || max) * scale)), ch = Math.max(1, Math.round((h || max) * scale));
  const cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
  cv.getContext('2d').drawImage(src, 0, 0, cw, ch);
  try { return cv.toDataURL('image/jpeg', 0.7); } catch (e) { return ''; }
}
function fileToThumb(file) {
  return new Promise((res) => {
    const url = URL.createObjectURL(file);
    if (file.type.startsWith('video')) {
      const v = document.createElement('video'); v.preload = 'metadata'; v.muted = true; v.playsInline = true;
      v.onloadeddata = () => { try { v.currentTime = Math.min(1, (v.duration || 2) / 2); } catch (e) { res(''); } };
      v.onseeked = () => { const t = drawScaled(v, v.videoWidth, v.videoHeight); URL.revokeObjectURL(url); res(t); };
      v.onerror = () => { URL.revokeObjectURL(url); res(''); };
      v.src = url;
    } else {
      const img = new Image();
      img.onload = () => { const t = drawScaled(img, img.naturalWidth, img.naturalHeight); URL.revokeObjectURL(url); res(t); };
      img.onerror = () => { URL.revokeObjectURL(url); res(''); };
      img.src = url;
    }
  });
}
async function addFiles(fileList) {
  const files = Array.from(fileList || []).slice(0, 12);
  for (const file of files) {
    const id = 'm' + Date.now().toString(36) + Math.random().toString(16).slice(2, 7);
    const type = file.type.startsWith('video') ? 'video' : 'image';
    let thumb = ''; try { thumb = await fileToThumb(file); } catch (e) {}
    try { await idbAdd({ id, user: state.user, type, blob: file, thumb, at: Date.now() }); state.media.push({ id, type, thumb }); } catch (e) {}
  }
  setState({ aiMsg: '' }, { save: false });
}
async function deleteMedia(id) {
  try { await idbDel(id); } catch (e) {}
  state.media = state.media.filter((m) => m.id !== id);
  setState({}, { save: false });
}

/* ---- on-device AI scan (lazy TensorFlow.js MobileNet, best-effort) ---- */
let AI_MODEL = null;
function loadScript(src) { return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('load ' + src)); document.head.appendChild(s); }); }
async function ensureModel() {
  if (AI_MODEL) return AI_MODEL;
  if (!window.tf) await loadScript('https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.11.0/dist/tf.min.js');
  if (!window.mobilenet) await loadScript('https://cdn.jsdelivr.net/npm/@tensorflow-models/mobilenet@2.1.1/dist/mobilenet.min.js');
  AI_MODEL = await window.mobilenet.load({ version: 2, alpha: 1.0 });
  return AI_MODEL;
}
// MobileNet (ImageNet) reliably knows free weights; machines aren't in its classes.
const AI_MAP = [['dumbbell', 'dumbbells'], ['barbell', 'barbell'], ['horizontal bar', 'pullup'], ['parallel bars', 'pullup']];
function loadImg(src) { return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; }); }
async function scanGym() {
  if (!state.media.length) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return setState({ aiMsg: 'The AI scan needs a connection the first time. You can tick equipment by hand below.' }, { save: false });
  setState({ aiBusy: true, aiMsg: 'Scanning your photos…' }, { save: false });
  let model;
  try { model = await ensureModel(); } catch (e) { return setState({ aiBusy: false, aiMsg: 'Couldn’t load the AI scanner (needs a connection). Please tick equipment by hand below.' }, { save: false }); }
  const found = new Set();
  for (const m of state.media) {
    if (!m.thumb) continue;
    try { const img = await loadImg(m.thumb); const preds = await model.classify(img, 5); preds.forEach((p) => AI_MAP.forEach(([kw, eq]) => { if (p.className.toLowerCase().indexOf(kw) >= 0 && p.probability > 0.12) found.add(eq); })); } catch (e) {}
  }
  const draft = new Set(state.gymDraft || state.equip || []);
  found.forEach((e) => draft.add(e));
  const names = Array.from(found).map((e) => EQUIP_LABEL[e]).filter(Boolean);
  setState({ aiBusy: false, gymDraft: Array.from(draft), aiMsg: names.length ? 'AI spotted: ' + names.join(', ') + '. Tick anything it missed (machines aren’t auto-detected).' : 'The AI couldn’t confidently spot equipment. Please tick what your gym has below.' }, { save: false });
}

/* ------------------------------------------------------------------ *
 *  Tiny render helpers: HTML strings + a click/change handler registry
 * ------------------------------------------------------------------ */
let HANDLERS = {};
let hidCounter = 0;
function act(fn) { const k = 'a' + (hidCounter++); HANDLERS[k] = fn; return k; }

const root = typeof document !== 'undefined' ? document.getElementById('app') : null;

function bindHandlers() {
  root.querySelectorAll('[data-click]').forEach((el) => el.addEventListener('click', HANDLERS[el.dataset.click]));
  root.querySelectorAll('[data-change]').forEach((el) => el.addEventListener('change', (e) => HANDLERS[el.dataset.change](e)));
  // text/number inputs update state live WITHOUT a full re-render (which would
  // wipe the other fields' in-progress values and drop focus).
  root.querySelectorAll('[data-input]').forEach((el) => el.addEventListener('input', (e) => HANDLERS[el.dataset.input](e)));
}

/* Live-update the intake step-0 BMI card and the Next button in place, so typing
 * age/height/weight never triggers a full DOM replacement. */
function intakeLive() {
  const S = state, f = S.f;
  const needClear = real(f.cond).some((x) => x !== 'thyroid' && x !== 'ed') || real(f.area).length > 0;
  const show = (k) => k === 'when' ? real(f.area).length > 0 : k === 'clear' ? needClear : true;
  const keys = STEPS[S.step][1].filter(show);
  const bmi = bmiOf(f), a = num(f.age);
  const okNow = keys.every((k) => Q[k][3] ? f[k].length : f[k]) && (S.step > 0 || (bmi && a >= 10 && a <= 100));
  const numEl = document.getElementById('gc-bmi-num');
  if (numEl) numEl.textContent = bmi ? bmi.toFixed(1) : '–';
  const bandEl = document.getElementById('gc-bmi-band');
  if (bandEl) bandEl.textContent = !bmi ? 'Your BMI shows here' : bmi < 18.5 ? 'Underweight' : bmi < 23 ? 'Healthy range' : bmi < 25 ? 'Overweight' : 'Obesity range';
  const next = document.getElementById('gc-next');
  if (next) next.disabled = !okNow;
  const hint = document.getElementById('gc-hint');
  if (hint) hint.textContent = okNow ? (S.step === 4 ? 'You can change any answer later.' : 'Saved only in this browser.') : (S.step === 0 ? 'Fill in age, height, weight and sex to go on.' : 'Answer each question to go on. “None” counts.');
}

function render() {
  HANDLERS = {}; hidCounter = 0;
  const S = state;
  let html = '';
  if (S.screen === 'login') html = viewLogin();
  else if (S.screen === 'consent') html = viewConsent();
  else if (S.screen === 'intake') html = viewIntake();
  else if (S.screen === 'hold') html = viewHold();
  else if (S.screen === 'app') html = viewApp();
  else if (S.screen === 'sess') html = viewSession();
  else if (S.screen === 'done') html = viewDone();
  else if (S.screen === 'demo') html = viewDemo();
  else if (S.screen === 'gym') html = viewGym();
  root.innerHTML = html;
  bindHandlers();

  // Attach / rebuild / tear down the 3D trainer for the current screen.
  if (S.screen === 'sess' && S.sess && !S.sess.hurt) {
    const it = S.sess.items[S.sess.i];
    syncTrainer({ id: it.id, title: it.name, cues: cuesOf(it.id), fig: figOf(it.id) });
  } else if (S.screen === 'demo' && S.demo) {
    const id = S.demo.list[S.demo.i];
    syncTrainer({ id, title: nameOf(id), cues: cuesOf(id), fig: figOf(id) });
  } else {
    syncTrainer(null);
  }
}

/* ------------------------------------------------------------------ *
 *  Screen: Login (mobile number + PIN device profiles, no backend)
 * ------------------------------------------------------------------ */
function viewLogin() {
  const S = state;
  const reg = readReg();
  const err = S.authErr ? `<p style="color:#B01C30; font-weight:600; font-size:15px">${esc(S.authErr)}</p>` : '';

  // Step 1: enter mobile number.
  if (S.authStep === 'mobile') {
    const setMob = act((e) => { state.authMobile = (e.target.value || '').replace(/\D/g, '').slice(0, 10); state.authErr = ''; });
    const cont = act(() => {
      const m = (state.authMobile || '').replace(/\D/g, '');
      if (!validMobile(m)) return setState({ authErr: 'Enter a valid 10-digit Indian mobile number.' }, { save: false });
      const exists = !!readReg().users[m];
      setState({ authMobile: m, authStep: 'pin', authMode: exists ? 'unlock' : 'create', authPin: '', authPin2: '', authErr: '' }, { save: false });
    });
    // Quick-switch chips for profiles already on this device.
    const mobiles = Object.keys(reg.users);
    const profiles = mobiles.length ? `
      <div class="col" style="gap:8px">
        <p class="muted" style="font-size:14px">Profiles on this device</p>
        <div style="display:flex; flex-wrap:wrap; gap:8px">
          ${mobiles.map((m) => { const pick = act(() => setState({ authMobile: m, authStep: 'pin', authMode: 'unlock', authPin: '', authErr: '' }, { save: false })); return `<button class="chip" type="button" data-click="${pick}" style="background:#FFFFFF; border-color:#9AA3AD; color:#14181C">+91 ${esc(m)}</button>`; }).join('')}
        </div>
      </div>` : '';
    return `
    <div class="scroll" style="padding:40px 20px 20px; display:flex; flex-direction:column; gap:22px">
      <div class="col" style="gap:8px"><p class="muted">Personal Gym Coach</p><h1 style="font-size:40px">Sign in</h1><p class="muted">Your mobile number keeps your plan and progress on this device.</p></div>
      <label class="col" style="gap:6px; font-weight:600; font-size:15px">Mobile number
        <span style="display:flex; align-items:center; gap:8px"><span style="font-weight:700; font-size:20px">+91</span><input class="field" type="tel" inputmode="numeric" autocomplete="tel" placeholder="10-digit number" value="${esc(S.authMobile)}" data-input="${setMob}" style="flex:1; min-width:0"></span>
      </label>
      ${err}
      ${profiles}
    </div>
    <div style="padding:12px 20px 20px; background:#FFFFFF; display:flex; flex-direction:column; gap:8px">
      <button class="main" type="button" data-click="${cont}" style="width:100%">Continue</button>
      <p class="muted" style="font-size:13px">A PIN secures this profile on this device. No SMS is sent — data never leaves your phone.</p>
    </div>`;
  }

  // Step 2: enter / set PIN.
  const create = S.authMode === 'create';
  const setPin = act((e) => { state.authPin = (e.target.value || '').replace(/\D/g, '').slice(0, 6); state.authErr = ''; });
  const setPin2 = act((e) => { state.authPin2 = (e.target.value || '').replace(/\D/g, '').slice(0, 6); state.authErr = ''; });
  const back = act(() => setState({ authStep: 'mobile', authPin: '', authPin2: '', authErr: '' }, { save: false }));
  const submit = act(async () => {
    const pin = (state.authPin || '');
    if (!validPin(pin)) return setState({ authErr: 'PIN must be 4 to 6 digits.' }, { save: false });
    const reg2 = readReg(), m = state.authMobile;
    if (create) {
      if (pin !== state.authPin2) return setState({ authErr: 'The two PINs don’t match.' }, { save: false });
      const salt = randSalt(), hash = await hashPin(salt, pin);
      reg2.users[m] = { salt, hash, createdAt: Date.now() };
      reg2.session = m; writeReg(reg2);
      loadUserData(m);           // new profile → consent → intake
      render();
    } else {
      const u = reg2.users[m];
      const hash = await hashPin(u.salt, pin);
      if (hash !== u.hash) return setState({ authErr: 'Wrong PIN. Try again.' }, { save: false });
      reg2.session = m; writeReg(reg2);
      loadUserData(m);           // existing profile → their saved plan
      render();
    }
  });
  const pinFields = create
    ? `<label class="col" style="gap:6px; font-weight:600; font-size:15px">Create a PIN (4–6 digits)<input class="field" type="password" inputmode="numeric" autocomplete="new-password" value="${esc(S.authPin)}" data-input="${setPin}"></label>
       <label class="col" style="gap:6px; font-weight:600; font-size:15px">Confirm PIN<input class="field" type="password" inputmode="numeric" autocomplete="new-password" value="${esc(S.authPin2)}" data-input="${setPin2}"></label>`
    : `<label class="col" style="gap:6px; font-weight:600; font-size:15px">Enter your PIN<input class="field" type="password" inputmode="numeric" autocomplete="current-password" value="${esc(S.authPin)}" data-input="${setPin}"></label>`;
  return `
  <div class="scroll" style="padding:40px 20px 20px; display:flex; flex-direction:column; gap:22px">
    <div class="col" style="gap:8px"><p class="muted">+91 ${esc(S.authMobile)}</p><h1 style="font-size:38px">${create ? 'Create your PIN' : 'Enter your PIN'}</h1><p class="muted">${create ? 'You’ll use this PIN to open your profile on this device.' : 'Unlock your saved plan and progress.'}</p></div>
    ${pinFields}
    ${err}
  </div>
  <div style="padding:12px 20px 20px; background:#FFFFFF; display:flex; flex-direction:column; gap:10px">
    <button class="main" type="button" data-click="${submit}" style="width:100%">${create ? 'Create profile' : 'Unlock'}</button>
    <button class="side" type="button" data-click="${back}" style="width:100%">Use a different number</button>
  </div>`;
}

/* ------------------------------------------------------------------ *
 *  Screen: Consent / not-medical-advice (PRD ONB-1)
 * ------------------------------------------------------------------ */
function viewConsent() {
  const go = act(() => setState({ screen: 'intake', step: 0 }));
  return `
  <div class="scroll" style="padding:32px 20px 20px; display:flex; flex-direction:column; gap:20px">
    <div class="col" style="gap:8px">
      <p class="muted">Personal Gym Coach</p>
      <h1 style="font-size:40px">Before we start</h1>
    </div>
    <div class="card col" style="gap:10px">
      <h2 style="font-size:22px">This is not medical advice</h2>
      <p>This app builds a gym plan around your answers and leaves out exercises that may not suit you. It can’t diagnose or treat anything. If a question needs a doctor, it will tell you and won’t show a plan until you’ve been checked.</p>
      <p style="font-weight:600">Chest pain, fainting or severe breathlessness right now is an emergency. In India, call 112.</p>
    </div>
    <div class="card col" style="gap:10px">
      <h2 style="font-size:22px">What we collect and where it stays</h2>
      <p>We ask about your body, health history, how you eat, your goal and your time — only what changes your plan.</p>
      <p>Your answers and progress stay in this browser on this device. They are not sent to a server. If you clear the browser, they go too.</p>
    </div>
    <p class="muted" style="font-size:14px">The exercise rules in this prototype have not yet been reviewed by a clinician.</p>
  </div>
  <div style="padding:12px 20px 20px; background:#FFFFFF; display:flex; flex-direction:column; gap:10px">
    <button class="main" type="button" data-click="${go}" style="width:100%">I understand — start</button>
  </div>`;
}

/* ------------------------------------------------------------------ *
 *  Screen: Intake (five steps)
 * ------------------------------------------------------------------ */
function viewIntake() {
  const S = state, f = S.f;
  // Always merge into the *current* state.f — step-0 inputs mutate it in place
  // without a re-render, so the render-time `f` closure can be stale.
  const set = (k, v) => setState({ f: { ...state.f, [k]: v } });
  const needClear = real(f.cond).some((x) => x !== 'thyroid' && x !== 'ed') || real(f.area).length > 0;
  const show = (k) => k === 'when' ? real(f.area).length > 0 : k === 'clear' ? needClear : true;
  const keys = STEPS[S.step][1].filter(show);
  const bmi = bmiOf(f), a = num(f.age);
  const okNow = keys.every((k) => Q[k][3] ? f[k].length : f[k]) && (S.step > 0 || (bmi && a >= 10 && a <= 100));

  const stepPlates = plates(5, S.step + 1, true);
  const platesHtml = stepPlates.map((p) => `<div style="box-sizing:border-box; width:18px; height:${p.h}px; margin-left:3px; border-radius:4px; background:${p.bg}; border:1.5px solid ${p.bd}"></div>`).join('');

  // Step 0: age / height / weight fields + BMI
  let s0 = '';
  if (S.step === 0) {
    // Mutate state in place and live-update BMI + Next, with no full re-render.
    const live = (k) => act((e) => { state.f = { ...state.f, [k]: e.target.value }; persist(); intakeLive(); });
    const setAge = live('age'), setH = live('h'), setW = live('w');
    const band = !bmi ? 'Your BMI shows here' : bmi < 18.5 ? 'Underweight' : bmi < 23 ? 'Healthy range' : bmi < 25 ? 'Overweight' : 'Obesity range';
    // SAF-6: hide BMI entirely when an eating disorder is recorded (e.g. on edit).
    const hideBmi = has(f.cond, 'ed');
    const bmiCard = hideBmi ? '' : `
      <div class="card" style="display:flex; align-items:center; gap:16px">
        <div id="gc-bmi-num" style="font-family:'Barlow Condensed',sans-serif; font-weight:700; font-size:48px; line-height:1; min-width:88px">${bmi ? bmi.toFixed(1) : '–'}</div>
        <div class="col" style="gap:2px"><p id="gc-bmi-band" style="font-weight:700">${band}</p><p class="muted" style="font-size:14px">BMI, using the Indian cut-offs of 23 and 25. It can’t tell muscle from fat.</p></div>
      </div>`;
    s0 = `
      <div style="display:grid; grid-template-columns:repeat(3, minmax(0,1fr)); gap:12px">
        <label class="col" style="gap:6px; font-weight:600; font-size:15px">Age<input class="field" type="number" inputmode="numeric" placeholder="years" value="${esc(f.age)}" data-input="${setAge}"></label>
        <label class="col" style="gap:6px; font-weight:600; font-size:15px">Height, cm<input class="field" type="number" inputmode="decimal" placeholder="cm" value="${esc(f.h)}" data-input="${setH}"></label>
        <label class="col" style="gap:6px; font-weight:600; font-size:15px">Weight, kg<input class="field" type="number" inputmode="decimal" placeholder="kg" value="${esc(f.w)}" data-input="${setW}"></label>
      </div>${bmiCard}`;
  }

  // Question groups
  const groupsHtml = keys.map((k) => {
    const multi = Q[k][3];
    const opts = Q[k][2].map(([v, label]) => {
      const on = multi ? has(f[k], v) : f[k] === v;
      const pick = act(() => {
        const cur = state.f[k];
        const isOn = multi ? has(cur, v) : cur === v;
        set(k, !multi ? v : v === 'none' ? (isOn ? [] : ['none']) : isOn ? cur.filter((x) => x !== v) : real(cur).concat(v));
      });
      const bg = on ? '#1553C7' : '#FFFFFF', fg = on ? '#FFFFFF' : '#14181C', bd = on ? '#1553C7' : '#9AA3AD';
      return `<button class="chip" type="button" aria-pressed="${on}" data-click="${pick}" style="background:${bg}; color:${fg}; border-color:${bd}">${label}</button>`;
    }).join('');
    return `
      <div role="group" aria-label="${esc(Q[k][0])}" class="col" style="gap:10px">
        <div><p style="font-weight:700; font-size:17px">${Q[k][0]}</p>${Q[k][1] ? `<p class="muted" style="font-size:14px">${Q[k][1]}</p>` : ''}</div>
        <div style="display:flex; flex-wrap:wrap; gap:8px">${opts}</div>
      </div>`;
  }).join('');

  // Step 2 free-text
  let s2 = '';
  if (S.step === 2) {
    const setOther = act((e) => { state.f = { ...state.f, other: e.target.value }; persist(); });
    s2 = `
      <label class="col" style="gap:6px; font-weight:700; font-size:17px">Anything else?<span class="muted" style="font-weight:400; font-size:14px">Medicines, implants, other surgeries. The coach can’t interpret this, so it shows it back to you to raise with your doctor or trainer.</span>
      <textarea rows="3" data-input="${setOther}" style="width:100%; padding:12px 14px; border:1.5px solid #9AA3AD; border-radius:8px; background:#FFFFFF; font-size:16px">${esc(f.other)}</textarea></label>`;
  }

  const stepHint = okNow ? (S.step === 4 ? 'You can change any answer later.' : 'Saved only in this browser.') : (S.step === 0 ? 'Fill in age, height, weight and sex to go on.' : 'Answer each question to go on. “None” counts.');
  const next = act(() => S.step < 4 ? setState({ step: S.step + 1 }) : setState({ screen: holdsFor(state.f).length ? 'hold' : 'app', tab: 'today', day: todayIdx() }));
  const back = act(() => setState({ step: S.step - 1 }, { save: false }));
  const backBtn = S.step > 0 ? `<button class="side" type="button" data-click="${back}" style="width:96px">Back</button>` : '';

  return `
  <div style="background:#14181C; color:#FFFFFF; padding:20px 20px 18px; display:flex; flex-direction:column; gap:14px">
    <div style="display:flex; align-items:center; height:60px" role="img" aria-label="Step ${S.step + 1} of 5">
      <div style="width:34px; height:8px; background:#8B949E"></div>
      <div style="width:10px; height:26px; background:#C9CFD6; border-radius:2px"></div>
      ${platesHtml}
      <div style="flex:1; height:8px; margin-left:3px; background:#8B949E; border-radius:0 4px 4px 0"></div>
    </div>
    <div class="col" style="gap:4px">
      <p style="font-size:14px; color:#C9CFD6">Step ${S.step + 1} of 5</p>
      <h1 style="font-size:34px">${STEPS[S.step][0]}</h1>
    </div>
  </div>
  <div class="scroll" style="padding:20px; display:flex; flex-direction:column; gap:22px">
    ${s0}${groupsHtml}${s2}
  </div>
  <div style="padding:12px 20px 20px; background:#FFFFFF; display:flex; flex-direction:column; gap:10px">
    <p id="gc-hint" class="muted" style="font-size:14px">${stepHint}</p>
    <div style="display:flex; gap:10px">
      ${backBtn}
      <button id="gc-next" class="main" type="button" data-click="${next}" ${okNow ? '' : 'disabled'} style="flex:1">${S.step === 4 ? 'Build my plan' : 'Next'}</button>
    </div>
  </div>`;
}

/* ------------------------------------------------------------------ *
 *  Screen: Safety hold (see a doctor first)
 * ------------------------------------------------------------------ */
function viewHold() {
  const f = state.f;
  const holds = holdsFor(f).map((t) => `<div class="card">${esc(t)}</div>`).join('');
  const edit = act(() => setState({ screen: 'intake', step: 0 }, { save: false }));
  return `
  <div class="scroll" style="padding:28px 20px 20px; display:flex; flex-direction:column; gap:20px">
    <h1 style="font-size:38px">See a doctor before your first session</h1>
    <div class="col" style="gap:10px">${holds}</div>
    <div class="col" style="gap:8px">
      <h2 style="font-size:24px">Ask them</h2>
      <ul style="margin:0; padding-left:20px; display:flex; flex-direction:column; gap:6px">
        <li>Can I do moderate strength training and cardio?</li>
        <li>Which movements or weights should I avoid, and until when?</li>
        <li>Do any of my medicines change how I should exercise?</li>
        <li>Which warning signs mean I should stop?</li>
      </ul>
    </div>
    <p style="font-weight:600">Chest pain, fainting or severe breathlessness right now is an emergency. In India, call 112.</p>
    <p class="muted" style="font-size:14px">Once you have been checked, update your answers and your plan will open.</p>
  </div>
  <div style="padding:12px 20px 20px; background:#FFFFFF"><button class="main" type="button" data-click="${edit}" style="width:100%">Update my answers</button></div>`;
}

/* ------------------------------------------------------------------ *
 *  Screen: App shell (Today / Week / Food / Progress)
 * ------------------------------------------------------------------ */
function viewApp() {
  const S = state, f = S.f;
  const P = build(f, S.blocked, S.equip);
  const today = todayIdx();
  let body = '';
  if (S.tab === 'today') body = tabToday(P, today);
  else if (S.tab === 'week') body = tabWeek(P, today);
  else if (S.tab === 'videos') body = tabVideos();
  else if (S.tab === 'food') body = tabFood(P);
  else if (S.tab === 'me') body = tabProgress(P, f);

  const tabs = [['Today', 'today'], ['Week', 'week'], ['Videos', 'videos'], ['Food', 'food'], ['Progress', 'me']].map(([label, k]) => {
    const cur = S.tab === k;
    const go = act(() => setState({ tab: k, sure: false, ...(k === 'today' ? { day: today } : {}) }, { save: false }));
    return `<button type="button" aria-current="${cur ? 'page' : 'false'}" data-click="${go}" style="background:none; min-height:60px; font-weight:700; font-size:14px; color:${cur ? '#1553C7' : '#4A535D'}; border-top:4px solid ${cur ? '#1553C7' : 'transparent'}">${label}</button>`;
  }).join('');

  return `
  <div class="scroll col">${body}</div>
  <nav aria-label="Main" style="display:grid; grid-template-columns:repeat(5, minmax(0,1fr)); background:#FFFFFF; border-top:1px solid #C9CFD6">${tabs}</nav>`;
}

/* Videos tab — the exercise-video library inside the app shell (keeps the nav). */
function tabVideos() {
  const S = state, f = S.f;
  const all = [].concat(...LIB.map((g) => g[1]));
  const groups = LIB.map(([title, ids]) => {
    const items = ids.map((id) => {
      const w = whyNot(f, S.blocked, id, S.equip);
      const open = act(() => setState({ screen: 'demo', demo: { list: all, i: all.indexOf(id), from: 'videos' } }, { save: false }));
      const note = w ? `<span style="font-size:14px; color:#8A1525">Left out of your plan because of ${w}</span>` : '';
      return `<button type="button" data-click="${open}" style="background:#FFFFFF; border-radius:8px; padding:10px 14px; text-align:left; display:flex; flex-direction:column; justify-content:center; min-height:52px"><span style="font-weight:600">${nameOf(id)}</span>${note}</button>`;
    }).join('');
    return `<div class="col" style="gap:8px"><h2 style="font-size:24px">${title}</h2>${items}</div>`;
  }).join('');
  return `<div style="padding:24px 20px 24px; display:flex; flex-direction:column; gap:18px"><h1 style="font-size:38px">Exercise videos</h1>${groups}</div>`;
}

function sub(x) { return x.train ? 'About ' + x.mins + ' minutes, ' + x.items.length + ' parts' : x.sub; }
function dose(it) { return it.sets > 1 ? it.sets + ' × ' + it.reps : it.reps; }

function tabToday(P, today) {
  const S = state, d = P.week[S.day];
  const full = (S.day === today ? 'Today, ' : '') + FULL[S.day];
  const startSession = act(() => setState({ screen: 'sess', sess: { day: S.day, name: d.name, items: d.items, i: 0, set: 0, rest: 0, hurt: false, msg: '' } }));

  let head = `
    <div style="background:#14181C; color:#FFFFFF; padding:22px 20px; display:flex; flex-direction:column; gap:14px">
      <div class="col" style="gap:4px"><p style="color:#C9CFD6">${full}</p><h1 style="font-size:42px">${d.name}</h1><p style="color:#C9CFD6">${sub(d)}</p></div>
      ${d.train ? `<button type="button" data-click="${startSession}" style="background:#F2B705; color:#14181C; border-radius:8px; font-weight:700; font-size:17px; min-height:54px">Start session</button>` : ''}
    </div>`;

  // Prompt to set up the gym so the plan matches available equipment (ONB-7).
  let gymBanner = '';
  if (S.equip === null) {
    const setup = act(() => openGym());
    gymBanner = `<button type="button" data-click="${setup}" class="card" style="display:flex; justify-content:space-between; align-items:center; gap:12px; background:#FFF3C4; text-align:left; width:100%"><span class="col" style="gap:2px"><span style="font-weight:700">Set up your gym</span><span class="muted" style="font-size:14px">Add photos and tag equipment so your plan uses only what you have.</span></span><span style="font-weight:700; color:#1553C7">Set up ›</span></button>`;
  }

  let listOrRest = '';
  if (d.train) {
    const items = d.items.map((it, i) => {
      const open = act(() => setState({ screen: 'demo', demo: { list: d.items.map((z) => z.id), i, from: 'today' } }, { save: false }));
      const play = `<span style="width:30px; height:30px; flex:none; border-radius:6px; background:#1553C7; display:flex; align-items:center; justify-content:center"><svg width="14" height="14" viewBox="0 0 22 22" aria-hidden="true"><path d="M5 2l14 9-14 9z" fill="#FFFFFF"></path></svg></span>`;
      return `<li style="border-top:${i ? '1px solid #DDE1E6' : '0'}"><button type="button" data-click="${open}" aria-label="${esc(it.name + ', ' + dose(it) + ', watch video')}" style="width:100%; background:none; padding:10px 0; display:flex; align-items:center; gap:12px; text-align:left; min-height:52px">${play}<span style="flex:1; font-weight:600">${it.name}</span><span class="muted" style="white-space:nowrap">${dose(it)}</span></button></li>`;
    }).join('');
    listOrRest = `<ol style="list-style:none; margin:0; padding:0 16px; background:#FFFFFF; border-radius:10px">${items}</ol>`;
  } else {
    listOrRest = `<div class="card">Muscle is built between sessions. An easy walk of 20 to 30 minutes is plenty today, and sleep matters more than an extra workout.</div>`;
  }

  const swaps = P.swaps.length ? `
    <div class="col" style="gap:10px">
      <h2 style="font-size:26px">What I changed for you</h2>
      ${P.swaps.map((w) => `<div class="card col" style="gap:4px"><p style="font-weight:700">${w.use}</p><p class="muted" style="font-size:15px">${w.why}</p></div>`).join('')}
    </div>` : '';

  const notes = `
    <div class="col" style="gap:10px">
      <h2 style="font-size:26px">Keep in mind</h2>
      <ul style="margin:0; padding-left:20px; display:flex; flex-direction:column; gap:8px">${P.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>
    </div>`;

  return head + `<div style="padding:20px; display:flex; flex-direction:column; gap:22px">${gymBanner}${listOrRest}${swaps}${notes}</div>`;
}

function tabWeek(P, today) {
  const S = state, f = S.f;
  const goalText = { lose: 'lose weight', gain: 'gain muscle', strong: 'get stronger', fit: 'get fitter' }[P.goal];
  const weekSub = f.days + ' days, up to ' + f.min + ' minutes each. Goal: ' + goalText + '.';
  const rows = P.week.map((x) => {
    const open = act(() => setState({ day: x.i, tab: 'today' }, { save: false }));
    const bg = x.i === today ? '#FFF3C4' : '#FFFFFF';
    return `<button type="button" data-click="${open}" style="display:flex; align-items:center; gap:14px; text-align:left; background:${bg}; border-radius:10px; padding:12px 16px; min-height:64px">
      <span style="font-family:'Barlow Condensed',sans-serif; font-weight:700; font-size:22px; width:42px">${DOW[x.i]}</span>
      <span style="width:10px; height:38px; border-radius:3px; background:${x.plate}"></span>
      <span style="flex:1; display:flex; flex-direction:column"><span style="font-weight:700">${x.name}</span><span class="muted" style="font-size:14px">${sub(x)}</span></span>
    </button>`;
  }).join('');
  return `
  <div style="padding:24px 20px; display:flex; flex-direction:column; gap:16px">
    <div class="col" style="gap:6px"><h1 style="font-size:38px">Your week</h1><p class="muted">${weekSub}</p></div>
    ${rows}
    <p class="muted" style="font-size:15px">Tap a day to see it. If you miss one, pick up where you left off and skip the double session.</p>
  </div>`;
}

function tabFood(P) {
  const F = foodFor(state.f, P);
  const nums = F.nums ? `
    <div style="display:grid; grid-template-columns:repeat(2, minmax(0,1fr)); gap:12px">
      <div class="card"><p class="muted" style="font-size:14px">Protein a day</p><p style="font-family:'Barlow Condensed',sans-serif; font-weight:700; font-size:34px; line-height:1.1">${F.protein}</p></div>
      <div class="card"><p class="muted" style="font-size:14px">Energy a day, kcal</p><p style="font-family:'Barlow Condensed',sans-serif; font-weight:700; font-size:34px; line-height:1.1">${F.kcal}</p></div>
    </div>` : '';
  const srcChips = F.src.map((x) => `<span style="background:#FFFFFF; border-radius:8px; padding:8px 12px; font-weight:600">${x}</span>`).join('');
  const tips = F.tips.map((x) => `<li>${esc(x)}</li>`).join('');
  return `
  <div style="padding:24px 20px; display:flex; flex-direction:column; gap:20px">
    <h1 style="font-size:38px">Eating for this plan</h1>
    ${nums}
    <p>${esc(F.msg)}</p>
    <div class="col" style="gap:10px"><h2 style="font-size:26px">Build meals around</h2><div style="display:flex; flex-wrap:wrap; gap:8px">${srcChips}</div></div>
    <div class="col" style="gap:10px"><h2 style="font-size:26px">Change first</h2><ul style="margin:0; padding-left:20px; display:flex; flex-direction:column; gap:8px">${tips}</ul></div>
  </div>`;
}

function tabProgress(P, f) {
  const S = state;
  const dt = (t) => new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  const mon = new Date(); mon.setHours(0, 0, 0, 0); mon.setDate(mon.getDate() - (mon.getDay() + 6) % 7);
  const wk = S.hist.filter((x) => x.at >= mon.getTime()).length;
  const wkPlates = plates(num(f.days), wk).map((p) => `<div style="box-sizing:border-box; width:18px; height:${p.h}px; margin-left:3px; border-radius:4px; background:${p.bg}; border:1.5px solid ${p.bd}"></div>`).join('');

  // Weight log (hidden for eating disorder / pregnancy — SAF-6)
  let weightCard = '';
  if (!has(f.cond, 'ed') && !has(f.cond, 'preg')) {
    const setWIn = act((e) => { state.wIn = e.target.value; });
    const saveW = act(() => { const w = num(state.wIn); if (w >= 30 && w <= 300) setState({ weights: S.weights.concat({ at: Date.now(), w }), f: { ...f, w: String(w) }, wIn: '' }); });
    const rows = S.weights.slice(-6).reverse().map((x) => `<p style="display:flex; justify-content:space-between"><span class="muted">${dt(x.at)}</span><span style="font-weight:600">${x.w} kg, BMI ${bmiOf({ h: f.h, w: x.w }).toFixed(1)}</span></p>`).join('');
    weightCard = `
      <div class="card col" style="gap:12px">
        <label class="col" style="gap:6px; font-weight:700">Log today’s weight, kg<span style="display:flex; gap:10px"><input class="field" type="number" inputmode="decimal" value="${esc(S.wIn)}" data-input="${setWIn}" style="flex:1; min-width:0"><button class="side" type="button" data-click="${saveW}">Save</button></span></label>
        ${rows}
      </div>`;
  }

  // Finished sessions
  const hist = S.hist.slice(-8).reverse().map((x) => `<p style="display:flex; justify-content:space-between; gap:12px"><span style="font-weight:600">${esc(x.n)}</span><span class="muted">${dt(x.at)}</span></p>`).join('');
  const histBlock = `
    <div class="col" style="gap:10px"><h2 style="font-size:26px">Finished sessions</h2>
    ${S.hist.length ? hist : '<p class="muted">None yet. Finish a session and it shows up here.</p>'}</div>`;

  // SES-4: restore exercises blocked by "This hurts".
  let blockedBlock = '';
  if (S.blocked.length) {
    const rows = S.blocked.map((id) => {
      const restore = act(() => setState({ blocked: S.blocked.filter((b) => b !== id) }));
      return `<div style="display:flex; justify-content:space-between; align-items:center; gap:12px"><span style="font-weight:600">${EX[id] ? EX[id][0] : id}</span><button class="side" type="button" data-click="${restore}">Restore</button></div>`;
    }).join('');
    blockedBlock = `
      <div class="col" style="gap:10px"><h2 style="font-size:26px">Set aside after “This hurts”</h2>
      <p class="muted" style="font-size:14px">These stay out of your plan until you bring them back.</p>${rows}</div>`;
  }

  const editAnswers = act(() => setState({ screen: 'intake', step: 0 }, { save: false }));
  const signOut = act(() => logout());
  const wipe = act(() => {
    if (!S.sure) return setState({ sure: true }, { save: false });
    const m = S.user;
    try { localStorage.removeItem(dataKey(m)); } catch (e) {}
    const reg = readReg(); delete reg.users[m]; if (reg.session === m) reg.session = null; writeReg(reg);
    destroyTrainer();
    Object.assign(state, { user: null, screen: 'login', authStep: 'mobile', authMode: '', authMobile: '', authPin: '', authPin2: '', authErr: '', f: { ...EMPTY }, blocked: [], kg: {}, hist: [], weights: [], sess: null, demo: null, sure: false });
    render();
  });

  return `
  <div style="padding:24px 20px; display:flex; flex-direction:column; gap:20px">
    <h1 style="font-size:38px">Your progress</h1>
    <div class="card" style="display:flex; justify-content:space-between; align-items:center; gap:12px">
      <div class="col" style="gap:2px"><p class="muted" style="font-size:14px">Signed in as</p><p style="font-weight:700">+91 ${esc(S.user || '')}</p></div>
      <button class="side" type="button" data-click="${signOut}">Log out</button>
    </div>
    <div class="card" style="display:flex; justify-content:space-between; align-items:center; gap:12px">
      <div class="col" style="gap:2px"><p style="font-weight:700">My gym</p><p class="muted" style="font-size:14px">${S.equip ? S.equip.length + ' items marked — plan uses only these' : 'Not set — plan assumes all equipment'}</p></div>
      <button class="side" type="button" data-click="${act(() => openGym())}">Set up</button>
    </div>
    <div class="card col" style="gap:10px">
      <p style="font-weight:700">${wk} of ${f.days} sessions done this week</p>
      <div style="display:flex; align-items:center; height:60px" aria-hidden="true"><div style="width:34px; height:8px; background:#8B949E"></div><div style="width:10px; height:26px; background:#6B747E; border-radius:2px"></div>${wkPlates}<div style="flex:1; height:8px; margin-left:3px; background:#8B949E; border-radius:0 4px 4px 0"></div></div>
    </div>
    ${weightCard}
    ${histBlock}
    ${blockedBlock}
    <div class="col" style="gap:10px">
      <button class="side" type="button" data-click="${editAnswers}">Change my answers</button>
      <button class="side" type="button" data-click="${wipe}" style="color:#B01C30">${S.sure ? 'Tap again to delete this profile' : 'Delete my data'}</button>
      <p class="muted" style="font-size:14px">Your answers and progress are saved on this device under +91 ${esc(S.user || '')}. They aren’t sent anywhere. Delete removes this profile from this device.</p>
    </div>
  </div>`;
}

/* ------------------------------------------------------------------ *
 *  Screen: Guided session
 * ------------------------------------------------------------------ */
function sessionAlt(it, blk) {
  const f = state.f;
  const bad = real(f.area).concat(
    has(f.cond, 'bp') || has(f.cond, 'heart') || has(f.area, 'chestop') ? 'bp' : [],
    has(f.cond, 'disc') ? 'back' : [],
    has(f.cond, 'preg') ? 'preg' : [],
    has(f.cond, 'osteo') ? 'osteo' : []
  );
  const ls = Object.keys(EX).filter((id) => EX[id][1] === it.slot && EX[id][2] === 1 && !has(blk, id) && !EX[id][3].split(' ').some((t) => t && has(bad, t)) && hasEquip(state.equip, id));
  const at = ls.indexOf(it.id), o = ls.filter((id) => id !== it.id);
  return o.length ? (at >= 0 ? ls[(at + 1) % ls.length] : o[0]) : null;
}

function viewSession() {
  const S = state, s = S.sess;
  if (!s) { setState({ screen: 'app', sess: null }, { save: false }); return ''; }
  const it = s.items[s.i], E = EX[it.id];
  const n = s.items[s.i + 1], last = s.set + 1 >= it.sets, kg = S.kg[it.id];

  const up = (p) => setState({ sess: { ...s, ...p } });
  const go = (p) => s.i + 1 < s.items.length ? up({ i: s.i + 1, set: 0, rest: 0, hurt: false, msg: '', ...p }) : setState({ screen: 'done' });
  const quit = act(() => setState({ screen: 'app', sess: null }));

  const setLabel = it.sets > 1 ? s.set + ' of ' + it.sets + ' sets done' : 'One block';
  const doseText = it.sets > 1 ? it.sets + ' sets of ' + it.reps + (it.reps.indexOf('sec') < 0 ? ' reps' : '') : it.reps;
  const pos = s.name + ', part ' + (s.i + 1) + ' of ' + s.items.length;
  const setPlates = plates(it.sets, s.set, true).map((p) => `<div style="box-sizing:border-box; width:18px; height:${p.h}px; margin-left:3px; border-radius:4px; background:${p.bg}; border:1.5px solid ${p.bd}"></div>`).join('');

  const header = `
    <div style="background:#14181C; color:#FFFFFF; padding:12px 20px 16px; display:flex; flex-direction:column; gap:6px">
      <div style="display:flex; justify-content:space-between; align-items:center"><p style="color:#C9CFD6; font-size:15px">${pos}</p><button type="button" data-click="${quit}" style="background:none; color:#FFFFFF; font-weight:600; text-decoration:underline; padding:0 4px">Leave</button></div>
      <h1 style="font-size:34px">${it.name}</h1>
      <p style="font-size:18px; color:#F2B705; font-weight:600">${doseText}</p>
      <div style="display:flex; align-items:center; height:60px" role="img" aria-label="${setLabel}"><div style="width:34px; height:8px; background:#8B949E"></div><div style="width:10px; height:26px; background:#C9CFD6; border-radius:2px"></div>${setPlates}<div style="width:60px; height:8px; margin-left:3px; background:#8B949E; border-radius:0 4px 4px 0"></div><p style="margin-left:14px; font-weight:600">${setLabel}</p></div>
    </div>`;

  // "This hurts" panel
  if (s.hurt) {
    const hurtSwap = act(() => {
      const blk = S.blocked.concat(it.id), id = sessionAlt(it, blk);
      setState({ blocked: blk, sess: { ...s } }, { save: true });
      if (id) up2(id, { hurt: false, rest: 0, msg: 'Go light on this one. If it hurts too, stop there for today.' });
      else go({ msg: 'There was no safe swap, so I moved you on.' });
    });
    // helper to replace exercise in-place (closure over current s/it)
    function up2(id, extra) {
      const items = s.items.slice();
      items[s.i] = { ...it, id, name: EX[id][0], reps: id === 'plk' ? '15–30 sec' : (it.reps.indexOf('sec') >= 0 ? '10–12' : it.reps) };
      setState({ sess: { ...state.sess, items, ...extra } });
    }
    const endSession = act(() => setState({ screen: 'app', sess: null }));
    return header + `
      <div class="scroll" style="padding:16px 20px; display:flex; flex-direction:column; gap:16px">
        <div class="card col" style="gap:12px">
          <h2 style="font-size:28px">Stop this exercise</h2>
          <p>Put the weight down. I’ll keep it out of your plan from now on.</p>
          <p style="font-weight:600">Chest pain, dizziness, or pain spreading to your arm or jaw: end the session, tell someone near you and call 112.</p>
          <p>Sharp joint pain, swelling or numbness: end the session and get it looked at.</p>
          <button class="main" type="button" data-click="${hurtSwap}">It’s mild. Give me another exercise</button>
          <button class="side" type="button" data-click="${endSession}">End the session</button>
        </div>
      </div>`;
  }

  // Normal exercise view — the 3D trainer (cues live inside it) mounts into the slot.
  const trainerSlot = `<div id="gc-trainer-slot"></div>`;

  // weight control (only for weighted exercises: real EX that isn't bodyweight)
  let loadCard = '';
  if (E && !E[5]) {
    const step = stepFor(it.id);
    const kgUp = act(() => setState({ kg: { ...S.kg, [it.id]: Math.max(0, (kg || 0) + step) } }));
    const kgDown = act(() => setState({ kg: { ...S.kg, [it.id]: Math.max(0, (kg || 0) - step) } }));
    loadCard = `
      <div class="card col" style="gap:10px">
        <div style="display:flex; align-items:center; gap:10px">
          <p style="flex:1; font-weight:700">Weight used</p>
          <button class="side" type="button" aria-label="Less weight" data-click="${kgDown}" style="width:48px; font-size:22px">−</button>
          <p style="min-width:74px; text-align:center; font-weight:700; font-size:20px">${kg ? kg + ' kg' : 'Not set'}</p>
          <button class="side" type="button" aria-label="More weight" data-click="${kgUp}" style="width:48px; font-size:22px">+</button>
        </div>
        <p class="muted" style="font-size:14px">${kg ? 'Remembered for next time.' : 'Start light, then add until the last reps feel like work.'}</p>
      </div>`;
  }

  const msg = `<p role="status" class="muted" style="font-size:15px">${esc(s.msg || '')}</p>`;

  // swap / hurt buttons (footer, above the set button — only for real exercises)
  let actionBtns = '';
  if (E) {
    const swap = act(() => {
      const id = sessionAlt(it, S.blocked);
      if (id) {
        const items = s.items.slice();
        items[s.i] = { ...it, id, name: EX[id][0], reps: id === 'plk' ? '15–30 sec' : (it.reps.indexOf('sec') >= 0 ? '10–12' : it.reps) };
        up({ items, rest: 0, msg: 'Swapped from ' + it.name.toLowerCase() + '. It works the same muscles.' });
      } else up({ msg: 'Nothing else safe fits here. Do the next exercise first or ask to share the machine.' });
    });
    const hurt = act(() => up({ hurt: true, rest: 0 }));
    actionBtns = `<div style="display:grid; grid-template-columns:repeat(2, minmax(0,1fr)); gap:10px"><button class="side" type="button" data-click="${swap}">Machine is taken</button><button class="side" type="button" data-click="${hurt}" style="color:#B01C30">This hurts</button></div>`;
  }

  // footer: swap/hurt + rest timer + primary button
  const resting = s.rest > 0;
  const clock = Math.floor(s.rest / 60) + ':' + String(s.rest % 60).padStart(2, '0');
  const btnLabel = resting ? 'Skip rest' : it.sets > 1 ? (last ? 'Last set done' : 'Set ' + (s.set + 1) + ' done') : n ? 'Done. Next: ' + n.name : 'Finish session';
  const doSet = act(() => {
    const cur = state.sess;
    if (cur.rest > 0) return up({ rest: 0 });
    if (last) return go(it.rest ? { rest: it.rest, until: Date.now() + it.rest * 1000 } : {});
    up({ set: cur.set + 1, rest: it.rest, until: Date.now() + it.rest * 1000, msg: '' });
  });
  const footer = `
    <div style="padding:10px 20px 16px; background:#FFFFFF; display:flex; flex-direction:column; gap:10px">
      ${actionBtns}
      <div style="display:flex; gap:12px; align-items:center">
        ${resting ? `<p id="gc-clock" style="font-family:'Barlow Condensed',sans-serif; font-weight:700; font-size:38px; line-height:1; min-width:78px">${clock}</p>` : ''}
        <button class="main" type="button" data-click="${doSet}" style="flex:1">${btnLabel}</button>
      </div>
    </div>`;

  return header + `
    <div class="scroll" style="padding:16px 20px; display:flex; flex-direction:column; gap:16px">
      ${trainerSlot}${loadCard}${msg}
    </div>${footer}`;
}

/* ------------------------------------------------------------------ *
 *  Screen: Session done (rate it)
 * ------------------------------------------------------------------ */
function viewDone() {
  const S = state;
  const rate = (v) => {
    const kg = { ...S.kg };
    // PRG-2: scale each weight by its own step, not a flat 2.5 kg.
    S.sess.items.forEach((i) => {
      if (kg[i.id]) {
        if (v > 0) kg[i.id] = kg[i.id] + stepFor(i.id);
        else if (v < 0) kg[i.id] = Math.max(1, Math.floor(kg[i.id] * .9 * 2) / 2);
      }
    });
    setState({ kg, hist: S.hist.concat({ at: Date.now(), n: S.sess.name }), screen: 'app', tab: 'me', sess: null });
  };
  const opts = [['Too easy', 'Nudge each weight you logged up a notch', 1], ['About right', 'Keep the same weights', 0], ['Too hard', 'Drop each weight by about 10%', -1]];
  const buttons = opts.map(([a, b, v]) => {
    const go = act(() => rate(v));
    return `<button type="button" data-click="${go}" style="background:#FFFFFF; color:#14181C; border-radius:8px; padding:14px 16px; text-align:left; display:flex; flex-direction:column"><span style="font-weight:700; font-size:18px">${a}</span><span class="muted" style="font-size:15px">${b}</span></button>`;
  }).join('');
  return `
  <div style="flex:1; background:#14181C; color:#FFFFFF; padding:40px 20px 24px; display:flex; flex-direction:column; justify-content:space-between; gap:24px; overflow-y:auto">
    <div class="col" style="gap:10px"><h1 style="font-size:48px">Session done</h1><p style="font-size:18px; color:#C9CFD6">How did the weights feel? Your answer sets the weights for next time.</p></div>
    <div class="col" style="gap:12px">${buttons}</div>
  </div>`;
}

/* ------------------------------------------------------------------ *
 *  Screen: standalone exercise video (demo)
 * ------------------------------------------------------------------ */
function viewDemo() {
  const S = state, q = S.demo;
  if (!q) { setState({ screen: 'app' }, { save: false }); return ''; }
  const id = q.list[q.i], w = whyNot(S.f, S.blocked, id, state.equip);
  const back = act(() => setState({ screen: 'app', tab: q.from || 'today' }, { save: false }));
  const prev = act(() => setState({ demo: { ...q, i: (q.i - 1 + q.list.length) % q.list.length } }, { save: false }));
  const next = act(() => setState({ demo: { ...q, i: (q.i + 1) % q.list.length } }, { save: false }));
  const warn = w ? `<div class="card" style="background:#FFF3C4; font-weight:600">Not in your plan because of ${w}. Check with your doctor or physio before trying it.</div>` : '';
  return `
  <div style="background:#14181C; color:#FFFFFF; padding:10px 20px 16px; display:flex; flex-direction:column; gap:4px">
    <button type="button" data-click="${back}" style="background:none; color:#FFFFFF; font-weight:600; text-decoration:underline; padding:0; align-self:flex-start">Back</button>
    <h1 style="font-size:34px">${nameOf(id)}</h1>
  </div>
  <div class="scroll" style="padding:16px 20px; display:flex; flex-direction:column; gap:14px">
    ${warn}
    <div id="gc-trainer-slot"></div>
  </div>
  <div style="padding:12px 20px 20px; background:#FFFFFF; display:grid; grid-template-columns:repeat(2, minmax(0,1fr)); gap:10px"><button class="side" type="button" data-click="${prev}">Previous video</button><button class="side" type="button" data-click="${next}">Next video</button></div>`;
}

/* ------------------------------------------------------------------ *
 *  Screen: My gym — upload photos/videos, on-device AI assist, tag equipment
 * ------------------------------------------------------------------ */
function openGym() { setState({ screen: 'gym', gymFrom: state.tab || 'me', gymDraft: state.equip ? state.equip.slice() : [], aiMsg: '' }, { save: false }); }

function viewGym() {
  const S = state;
  const draft = S.gymDraft || [];
  const back = act(() => setState({ screen: 'app', tab: S.gymFrom || 'me' }, { save: false }));

  // Upload
  const onFiles = act((e) => { addFiles(e.target.files); e.target.value = ''; });
  const upload = `
    <label class="side" style="display:flex; align-items:center; justify-content:center; gap:8px; cursor:pointer; min-height:54px; border-radius:8px">
      <span style="font-weight:700">+ Add photos or videos</span>
      <input type="file" accept="image/*,video/*" multiple data-change="${onFiles}" style="display:none">
    </label>`;

  // Thumbnails
  let thumbs = '';
  if (S.media.length) {
    thumbs = `<div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:8px">` + S.media.map((m) => {
      const del = act(() => deleteMedia(m.id));
      const img = m.thumb ? `<img src="${m.thumb}" alt="" style="width:100%; height:92px; object-fit:cover; display:block; border-radius:8px">` : `<div style="width:100%; height:92px; background:#C9CFD6; border-radius:8px"></div>`;
      const vid = m.type === 'video' ? `<span style="position:absolute; left:50%; top:46px; transform:translate(-50%,-50%); width:26px; height:26px; border-radius:50%; background:rgba(20,24,28,.7); display:flex; align-items:center; justify-content:center"><svg width="12" height="12" viewBox="0 0 22 22"><path d="M5 2l14 9-14 9z" fill="#FFF"></path></svg></span>` : '';
      return `<div style="position:relative">${img}${vid}<button type="button" aria-label="Remove" data-click="${del}" style="position:absolute; top:4px; right:4px; width:24px; height:24px; min-height:24px; border-radius:50%; background:rgba(20,24,28,.75); color:#FFF; font-weight:700; line-height:1; padding:0">×</button></div>`;
    }).join('') + `</div>`;
  }

  // AI scan
  const scan = act(() => scanGym());
  const scanBtn = `<button class="main" type="button" data-click="${scan}" ${(!S.media.length || S.aiBusy) ? 'disabled' : ''} style="width:100%">${S.aiBusy ? 'Scanning…' : 'Scan photos with AI'}</button>`;
  const aiMsg = S.aiMsg ? `<p class="muted" style="font-size:14px">${esc(S.aiMsg)}</p>` : '';

  // Equipment checklist
  const toggle = (k) => act(() => { const d = new Set(S.gymDraft || []); d.has(k) ? d.delete(k) : d.add(k); setState({ gymDraft: Array.from(d) }, { save: false }); });
  const groups = EQUIP_GROUPS.map(([title, items]) => {
    const chips = items.map(([k, label]) => {
      const on = draft.indexOf(k) >= 0;
      return `<button class="chip" type="button" aria-pressed="${on}" data-click="${toggle(k)}" style="background:${on ? '#1553C7' : '#FFFFFF'}; color:${on ? '#FFFFFF' : '#14181C'}; border-color:${on ? '#1553C7' : '#9AA3AD'}">${label}</button>`;
    }).join('');
    return `<div class="col" style="gap:10px"><p style="font-weight:700; font-size:17px">${title}</p><div style="display:flex; flex-wrap:wrap; gap:8px">${chips}</div></div>`;
  }).join('');

  const save = act(() => setState({ equip: (S.gymDraft || []).slice(), screen: 'app', tab: 'today' }));
  const reset = act(() => setState({ equip: null, screen: 'app', tab: 'today' }));

  return `
  <div style="background:#14181C; color:#FFFFFF; padding:10px 20px 16px; display:flex; flex-direction:column; gap:4px">
    <button type="button" data-click="${back}" style="background:none; color:#FFFFFF; font-weight:600; text-decoration:underline; padding:0; align-self:flex-start">Back</button>
    <h1 style="font-size:34px">My gym</h1>
  </div>
  <div class="scroll" style="padding:16px 20px 24px; display:flex; flex-direction:column; gap:18px">
    <p class="muted">Add photos or videos of your gym, let the app spot the gear, then tick anything it misses. Your plan will only use the equipment you have. Photos stay on this device.</p>
    ${upload}
    ${thumbs}
    ${scanBtn}
    ${aiMsg}
    <p class="muted" style="font-size:13px">AI auto-detects free weights well; machines aren’t in the on-device model, so tick those yourself.</p>
    <div class="col" style="gap:16px">${groups}</div>
    <p class="muted" style="font-size:14px">Ticked ${draft.length} of ${ALL_EQUIP.length}. Leave all unticked to train with bodyweight only.</p>
  </div>
  <div style="padding:12px 20px 20px; background:#FFFFFF; display:flex; flex-direction:column; gap:8px">
    <button class="main" type="button" data-click="${save}" style="width:100%">Save &amp; rebuild my plan</button>
    <button class="side" type="button" data-click="${reset}" style="width:100%">Use any equipment (clear gym)</button>
  </div>`;
}

/* ------------------------------------------------------------------ *
 *  Rest timer: tick every 500ms while resting (survives reload via `until`).
 *  Updates the clock text in place so the 3D trainer is never re-rendered;
 *  only when rest hits 0 do we re-render (trainer is preserved via move).
 * ------------------------------------------------------------------ */
if (typeof document !== 'undefined') {
  setInterval(() => {
    const s = state.sess;
    if (state.screen === 'sess' && s && !s.hurt && s.rest > 0 && s.until) {
      const left = Math.max(0, Math.ceil((s.until - Date.now()) / 1000));
      if (left !== s.rest) {
        s.rest = left;
        const clockEl = document.getElementById('gc-clock');
        if (clockEl) clockEl.textContent = Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0');
        if (left === 0) { persist(); render(); }
      }
    }
  }, 500);
}

/* ------------------------------------------------------------------ *
 *  Boot
 * ------------------------------------------------------------------ */
if (typeof document !== 'undefined') {
  load();
  render();
}

/* Exposed for the automated test harness (PRD section 7.8 / NFR Testing). */
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    Q, STEPS, EX, EMPTY, build, foodFor, holdsFor, bmiOf, num, has, real,
    EX_EQUIP, ALL_EQUIP, hasEquip,
    _render: render, _setState: setState, _state: () => state, _getHTML: () => (root ? root.innerHTML : '')
  };
}
