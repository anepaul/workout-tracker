# Game rules

Everything here is calculated from saved workouts every time the app opens. Nothing is stored, so changing a number re-scores all of history. The numbers live in `GAME_RULES` and `RANKS` in `js/game.js`. Packages and chapters live in `js/packages.js`.

## Cash

Each finished workout pays:

| Part | Amount |
| --- | --- |
| Mission payout | $250 |
| Lifting | $1 per 10 lb moved (weight × reps). Kilograms are converted, so units don't change pay |
| Bodyweight reps | $2 per rep (plus added weight at the lifting rate) |
| Timed holds | $1 per second |
| Cardio | $100 per km (miles converted), plus $1 per whole minute |
| Personal record | $500 each |
| Quick log | $10 per set logged with "same as last time" |

Work pay is rounded down to whole dollars. **Bank balance** = all cash earned − shop purchases.

## Personal records

A record is beating your best ever for an exercise. The first time you log an exercise sets your baseline and is not a record.

| Exercise type | Measured by |
| --- | --- |
| Weight and reps | Best estimated one-rep max in the session (Epley: weight × (1 + reps / 30)) |
| Bodyweight reps | Most reps in one set |
| Timed | Longest hold |
| Distance and time | Fastest pace |

## The briefing's target

The briefing picks the day's first exercise that has history and suggests what to beat (`suggestNext` in `js/sessions.js`):

- **Weight and reps:** if every planned set reached the top of the rep range last time, add 5 lb (2.5 kg) and aim for the bottom of the range. Otherwise keep the weight and aim for one more rep than last time's heaviest set, up to the top of the range.
- **Bodyweight reps:** one more rep than your best set.
- **After a missed set:** if any set was swiped as missed in mission mode (`hitTarget: false`), the target is to repeat last time's weight and reps on target: no added weight, no extra rep. This applies to weight-and-reps and bodyweight exercises.
- **Timed:** 5 seconds longer than your best hold.
- **Distance and time:** beat last time.

## Same as last time

Tapping last time's numbers in the Prev column fills the set and ticks it. The set is saved with `prefilled: true`, which earns the quick-log bonus, only if the numbers are still the same when the workout is saved.

## Results

Shown on History, Stats and Trends (`js/stats.js`). All calculated, nothing stored.

- **Replay cards:** each workout's payout, the heat stars it was done at, and its records. The set that set a record is marked (the best set by the record measure, first if tied).
- **Year heatmap:** one square per day for the last 52 weeks plus this week, Monday at the top.
- **On target:** of the sets logged with a swipe in mission mode, the share that hit the target reps in reserve. Replay cards mark each judged set ✓ or ✗. While logging the next session, a set missed last time is marked in red: on its previous-set button in the list (✗), as an "N missed last time" chip on the exercise, and as "Last time: … · ✗ missed" on its mission card.
- **Favourite lift:** the weighted lift done in the most workouts; the most recent wins a tie.
- **Comparisons:** total weight against a grand piano (1,000 lb) and a car (4,000 lb), distance against laps of a 400 m track, time against a two-hour movie. Only shown once reached.
- **Weekly newspaper:** last week, Monday to Sunday before the current week: workouts, cash, weight moved, distance, records (one line per exercise), packages found and the most worked lift. Shared as plain text through the phone's share sheet, or copied when there is none.

## XP and rank

XP = 100 per workout + 1 per $10 earned.

| Rank | XP |
| --- | --- |
| Street Rookie | 0 |
| Corner Hustler | 500 |
| Boardwalk Runner | 1,500 |
| Neon Enforcer | 3,500 |
| Boulevard Boss | 7,000 |
| Harbor Captain | 12,000 |
| Skyline Mogul | 20,000 |
| Sunset Kingpin | 32,000 |

## Heat

One star for each different day you trained in the last 7 days, today included, up to five. Two workouts on one day count once. Heat cools on its own as days pass.

## Weekly streak

Weeks run Monday to Sunday. A week counts when it has at least the weekly goal of workouts (setting `weeklyGoal`, default 3). The streak is the run of counting weeks up to now. The current week can add to the streak once it meets the goal, but doesn't break it while it's still in progress.

## Turf

Each muscle group is a district. For every set in the last 7 days, the exercise's primary muscles get 1 and its secondary muscles get 0.5. A district is fully controlled (held) at 10 sets and fades as those days pass.

The map (Stats → Turf, `js/turf.js`) is an original neon city: Ridgeline (shoulders), Chrome Heights (chest), The Backlot (back), Flex Row (biceps), Downtown Core (core), Tri Point (triceps), Grip Street (forearms), Quad Plaza (quads), Glute Park (glutes), Ham Hollow (hamstrings), Calf Creek (calves) and The Boardwalk (cardio). Lit windows and glow grow with control; held districts pulse.

## Rampages

Timed challenges, started from the Rampages card at the bottom of the Train tab (`js/rampage.js`). The list is `CHALLENGES` in `js/packages.js`:

| Rampage | How it works | Cash per point |
| --- | --- | --- |
| Push-Up Blitz | Count push-ups for 60 s (up to 120) | $5 |
| Squat Storm | Count squats for 90 s (up to 150) | $3 |
| Burpee Breakout | Count burpees for 120 s (up to 60) | $8 |
| Plank Standoff | Hold; the clock runs until you stop it (up to 10 min) | $1 per second |

A 3-second countdown, then the clock runs (the screen stays awake). For counted rampages you tap once per rep and can fix the count before saving. Discarding asks first and saves nothing.

Payout: the first rampage at each challenge each day with a score above 0 pays $100 plus score × the cash per point. Later tries at the same challenge that day pay nothing, except that beating your previous best (not on the first attempt ever) always pays $250. Scores are capped (Push-Up Blitz 120, Squat Storm 150, Burpee Breakout 60, Plank Standoff 10 minutes), so a typo can't print money. This cash also earns XP.

A rampage is not a workout: it doesn't count towards the workout count, training time, heat, the weekly streak, the weekly goal, the heatmap, the week in review, packages or chapters, and the next workout's packages ignore it. It shows in History with its own card and can be deleted there.

## Shop

Spend cash on cosmetics (`SHOP_ITEMS` in `js/shop.js`). Each kind has a free default that's always owned. Buying asks first, saves a purchase `{ id, itemId, price, at }` and equips the item. Owned items can be switched freely.

| Kind | Items (price) |
| --- | --- |
| Theme (the scene behind the app) | Sunset Strip (free), Midnight Marina ($4,000), Acid Rain ($8,000), Heatwave ($12,000) |
| Timer sound (end of rest) | Getaway (free), Siren Wail ($2,500), Arcade Coin ($3,000), Synth Bell ($3,500) |
| Banner style ("Mission complete") | Neon Pink (free), Gold Rush ($6,000), Chrome ($6,000), Ice Cold ($9,000) |

An item can only be bought when the bank balance covers it. If deleting workouts later pushes the balance below zero, owned items stay owned and nothing new can be bought until it's positive again. An equipped item with no purchase behind it (for example after clearing data) falls back to the free one.

## Hidden packages

Secret achievements. The app shows how many you've found, and a found package shows its name and what earned it. See `PACKAGES` in `js/packages.js` (33 to start). Each remembers the workout that found it.

## Chapters

A short story that unlocks in order. Each chapter opens only after the one before it.

1. **Arrival:** first workout.
2. **Making a Name:** 10 workouts.
3. **The Heat Is On:** 25 workouts and five heat stars at some point.
4. **Turf War:** 50 workouts and every muscle group trained.
5. **Big Money:** $100,000 earned.
6. **Empire:** rank of Harbor Captain.
7. **Legend of the Coast:** 200 workouts.
