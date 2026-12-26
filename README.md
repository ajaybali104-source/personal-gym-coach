# Personal Gym Coach

A phone-sized web app that builds a weekly gym plan around a person's body, health
history, eating habits, goal and available time, then coaches them through each
session. It decides what to **leave out** before it decides what to include, and
tells the user why.

Built from the **Personal Gym Coach PRD** and the **`gym-coach-design/`** prototype.
The design prototype runs only inside the Claude Design canvas; this is a real,
standalone app that runs in any modern browser, works fully offline, and keeps all
data on the device.

---

## Get the app

- **Web / install (iOS + Android):** <https://ajaybali104-source.github.io/personal-gym-coach/>
  (open in the browser, then "Add to Home Screen" / "Install app").
- **Android native APK:** <https://github.com/ajaybali104-source/personal-gym-coach/releases/tag/v1.0.0-android>
  — download `gym-coach.apk`, open it on an Android phone, allow "Install unknown apps".
  A Capacitor wrapper that bundles the web app (see [`mobile/`](mobile/README.md)).
- **iOS native:** not built — needs an Apple Developer account + Xcode; `mobile/README.md`
  has the steps.

---

## Run it

No build step, no dependencies. Serve the folder with any static server:

```bash
cd GymInstructor
python3 -m http.server 8000
# open http://localhost:8000
```

Or just open `index.html` directly in a browser.

To exercise it at a phone size, use your browser's device toolbar (390 × 844).

## Test it

```bash
node test.js     # plan-builder acceptance tests (PRD §7.8 + NFR "Testing")
```

`test.js` runs the plan builder across **154,440** combinations of sex, goal,
level, days, minutes, conditions and injury areas and asserts, on every one:

- no excluded exercise ever appears in a plan, swap or pain replacement;
- no session exceeds the user's chosen minutes;
- food targets are hidden for the conditions the PRD lists;
- the safety check holds / releases correctly;
- weight-loss goals are replaced for eating disorder / pregnancy / low BMI.

## Files

| File | What it is |
|------|-----------|
| `index.html` | App shell (loads fonts, styles, script) |
| `styles.css` | Colours, fonts and layout from the design system |
| `app.js` | All logic + the five screens (plan builder, safety check, food, session) |
| `test.js` | Automated acceptance tests |
| `gym-coach-design/` | The original design prototype and screen renders |
| `Personal Gym Coach PRD.docx` | The product requirements |

## How it works

`app.js` has two halves:

1. **Pure logic**, ported verbatim from the design prototype so the
   clinician-reviewable rules stay identical:
   - `holdsFor(f)` — the safety check (PRD §8.1).
   - `build(f, blocked)` — the weekly plan builder (PRD §7.3, Appendix A).
   - `foodFor(f, plan)` — protein/energy estimates and food guidance (§7.6).
   - the exercise library `EX`, templates `T`, and the SVG figure drawings `PO`.
2. **A small vanilla render loop** — a single `state` object, `setState` →
   `render()`, HTML built with template strings, click/change handlers bound via a
   registry. State persists to `localStorage` (key `gym-coach-v1`).

### My gym — equipment-aware plans (PRD ONB-7)
A **My gym** screen (from Progress, or the Today banner) lets each user:

- **Add photos/videos** of their gym — stored per-profile in **IndexedDB**, on-device.
- **Scan photos with AI** — lazy-loads TensorFlow.js **MobileNet** in the browser and
  pre-ticks what it recognizes. ImageNet reliably knows **free weights
  (dumbbells/barbells)**; gym machines aren't in its classes, so the user ticks those
  from the checklist. The scan needs a connection the first time (model from CDN);
  tagging works fully offline.
- **Tag equipment** from a grouped checklist (free weights / machines / cardio / bars
  & bands).

The plan builder is then **equipment-aware**: any exercise needing missing gear is
swapped for an available alternative (**machine → dumbbell → band → bodyweight**),
with a "what I changed" reason, and cardio uses only a machine the gym has. Each
exercise's requirements are in `EX_EQUIP`; `hasEquip()` gates selection in `build()`,
`sessionAlt()` (in-session swap), and the video library's "not in your plan" notes.
With no gym set, the plan assumes all equipment (prior behaviour). `test.js` checks
2,520 equipment combinations never surface unavailable gear and stay within time.

> **AI accuracy is limited by design** (on-device, no backend): expect free-weight
> detection only. Cloud vision (Claude/Google) would detect machines too but needs a
> backend + sends photos off-device — a documented future option.

### Login & per-person profiles (device-local, no backend)
The app opens on a **Sign in** screen. Each person logs in with their **mobile
number + a PIN** they set; their plan and progress are saved **per login on the
device**, namespaced in `localStorage` under `gym-coach-v1::<mobile>`. The profile
registry (`gym-coach-users`) stores a random salt + **SHA-256 hash** of each PIN —
never the PIN itself.

- Several people can keep separate data on one device (quick-switch chips list the
  profiles already on the phone).
- **Log out** / **Delete my data** live in Progress; the session resumes on reload
  until you log out.
- **No SMS / no server.** The user picked a no-backend design, so a real one-time
  SMS code isn't possible offline — the PIN is the no-backend equivalent of OTP, and
  health data never leaves the device. PIN security is a light on-device guard, not
  server-grade auth. Real SMS OTP + cross-device sync would need a backend (Firebase
  Phone Auth / MSG91 / Twilio) — a documented future add-on.
- Testers who used the app before this change start a fresh profile (old un-namespaced
  data isn't migrated).

The screens match the design: **About you** (five-step intake with live BMI),
**Today**, **During an exercise** (3D trainer, cues, set counter, rest timer, weight
used), **The week**, and **Food**, plus a **Progress** tab and a safety-hold screen.

### 3D exercise trainer (new design)
Each exercise is shown by an animated **3D trainer** (three.js, via `gym-demo.js`)
instead of a static drawing:

- play/pause, a scrub bar, a **0.5× / 1×** speed toggle;
- **Front / Side / Back** camera angles, drag-to-rotate, and a **Muscles** overlay;
- tappable cue steps that jump the model to that point, and a "filmed demo on
  YouTube" link.

It appears in the guided session, in a standalone **video demo** screen (opened by
tapping any exercise on Today), and in an **Exercise videos** library grouped by body
part — where movements left out of your plan are labelled with the reason. If a
device lacks WebGL2, it falls back to the static SVG figure automatically.

`gym-demo.js` is the design team's prebuilt bundle (three.js, MIT). The Trainer in
`app.js` wraps `window.GymDemo` and is kept in a persistent detached node so the app's
re-renders never tear down the live WebGL context.

---

## PRD coverage

### Ported from the design (already "In design" in the PRD)
Intake and BMI (ONB-2/3/4/5), the full safety check and doctor page
(SAF-1/2/3/4, SES-3), the weekly plan and lifting-day caps (PLN-1/3), the guided
session with swap-on-busy-machine (SES-1/2), food estimates and diet/allergy
handling (FOD-1/2), progress and two-tap delete (PRG-3, DAT-1).

### P0 improvements added on top (were "New" / "Partial")
| PRD ID | Change |
|--------|--------|
| **ONB-1** | A consent / **"not medical advice"** screen before the first question, stating what is collected and that data stays on the device. |
| **SAF-6** | BMI is now hidden **everywhere**, including intake step 1 on edit, when an eating disorder is recorded (the prototype still showed it on edit). |
| **SES-4** | Exercises set aside by **"This hurts"** are listed in Progress with a **Restore** button (the prototype's only way back was deleting all data). |
| **SES-5** | An in-progress session now **survives a reload / locked phone** — the session and rest-timer deadline are persisted and resumed. |
| **PRG-2** | "Too easy" and the ± buttons now step **per exercise** (isolation moves like lateral raises climb in 1 kg, compounds in 2.5 kg) instead of a flat +2.5 kg. |
| **FOD-3** | The **"Little protein"** habit now produces a tip (it was collected but changed nothing). |

### Deliberately **not** built here (and why)
These need a backend, native platform, or clinical/legal sign-off that is out of
scope for a device-local web prototype:

- **SAF-5** rule versioning + **clinician sign-off** — a process/governance item.
  **The exercise exclusions have not been reviewed by any clinician and must be
  before anyone outside the team trains with this app** (design README; PRD Open
  decision #2).
- **ONB-6/7** user-chosen training days and gym-equipment filtering, **PLN-4/5/6**
  missed-session handling and periodisation, **PRG-1** full per-set rep/weight
  history, **SES-6/7/8** lock-screen rest alerts + video, **SAF-8/9** re-consent and
  doctor summary, **DAT-2** encrypted backup/export, **AI-1**, **LAN-1** — all P1/P2
  or platform-level.
- **PLN-2** time overrun: sessions are capped at the chosen minutes; the prototype's
  rare 1-minute raw overrun is a known Partial carried over from the design.

## Important safety note

The exercise-exclusion rules are **cautious rules that no clinician has reviewed.**
Have them reviewed before anyone else uses the app. This app does not diagnose,
treat or manage any condition; it only leaves exercises out, lowers intensity, or
sends the user to a doctor.
