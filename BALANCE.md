# Duel balance

## Casual accuracy

The old all-round opponent could get a range bonus as soon as the player
fired. In 500 Casual openings it hit the tank directly on 460 replies
(92%) and removed health or shield points on 493 (98.6%). The player
stayed put and charged a basic shell for one second at the starting angle.

Casual now starts on Rookie. Rust learns from its own shots. Moving
the target, moving the gun or changing the wind reduces the value of
the last observation. Both players still use the same live ballistics.
The measurements below use Balanced tank positions, so the opening
distance varies with the seed.

| Skill | Target direct hits | First reply, seeds 1–500 | All shots, seeds 1–500 | All shots, seeds 501–1,000 |
| --- | ---: | ---: | ---: | ---: |
| Rookie | 20–35% | 19.4% | 29.1% | 28.5% |
| Regular | 40–55% | 40.0% | 49.8% | 49.7% |
| Veteran | 60–75% | 61.8% | 68.4% | 66.8% |
| Nightmare | 80–95% | 90.0% | 91.2% | 90.7% |

Run `node tools/accuracy.cjs 500` for the tuning sample and
`node tools/accuracy.cjs 500 501` for the held-out sample. The script
repeats the same player input for up to six CPU replies or until the
round ends. Each sample covers all ten worlds. A direct hit counts
once per trigger pull, including multi-shell weapons. Loss counts
any decrease in HP plus shields over a CPU turn, including indirect
effects. Rookie removed health or shield points on 41.4% of opening
replies on seeds 1–500.

### Human playtest

The target for returning players is **60–70% of completed Casual matches
won on Rookie**. A stationary scripted target cannot measure that outcome.
After a practice match, record each returning player's start and end totals
under **Profile → Casual CPU → Rookie**. Divide the sum of wins gained by
the sum of matches gained. Report the player and match counts alongside
the result. The game keeps these totals locally and excludes changes of
skill or opponent after the CPU's first turn begins. Also ask players if
they could recover after an early miss and if moving helped them survive.

## Earlier bot-versus-bot tuning

The comparison below predates the new aiming model and used the original
five worlds. Its first-reply bonus has since been removed.

Two mixed CPU pilots played the same ridge twice, swapping who fired first.
Across 400 seeds and five worlds the opener won 2,027 of 4,000 rounds after
tuning, down from 2,341. This measures one pair of bot policies. Human play,
other pilots, class matchups and the new objectives need separate testing.

| Battlefield | Rounds per version | Opener wins before | Opener wins after |
| --- | ---: | ---: | ---: |
| Sunset Duel | 800 | 471 | 401 |
| Monsoon Steps | 800 | 450 | 382 |
| Earthrise Array | 800 | 482 | 418 |
| Whalefall | 800 | 482 | 420 |
| The Last Bell | 800 | 456 | 406 |
| **All** | **4,000** | **2,341 (58.53%)** | **2,027 (50.68%)** |

Draws fell from 42 to 3 and remain in the denominator. The mean round
length fell from 7.64 to 6.47 turns. No run exhausted the 36-turn cap or
stalled for 30 simulated seconds in a turn. Seeds 1–200 include tuning
runs. On the separate seeds 201–400 the opener won 1,065 of 2,000 rounds
(53.25%), down from 1,176 (58.8%). Some first-shot advantage remains
on that sample.

### What changed

* The mixed pilot can range its first reply more accurately after seeing
  the opening shot in the same wind. Its long-range aim error narrows
  from ±162.5 to ±55 pixels for that reply. A pass, wind rerolled every
  shot or a simultaneous volley gives no such information. Both seats
  follow the same rule. Human aiming and projectile physics are unchanged
  by this adjustment.
* The pilot saves special shots when a direct HE hit should finish a tank.
  It considers the direction to a drop or lava for Harpoon and Shockwave,
  avoids pushing a braced Siege, and checks for a basin before using Magma.
  Magma went from 573 damaging launches in 1,579 attempts to 220 in 244.
* The mixed pilot replenishes spent shells before buying duplicates.
  In the baseline it spent 494,720 of 1,423,575 credits on six payloads
  it never fired in this scenario. After tuning it spent zero on those
  six. Other pilot types have their own lists. Human loadouts remain
  unrestricted within the chosen match rules.

### Prices

| Payload | Before | After | Reason |
| --- | ---: | ---: | --- |
| Quake | 45 | 60 | Damaged the opponent on 1,757 of 1,820 baseline launches and removes a platform. |
| Bounce | 40 | 50 | Two chances to bank a miss plus a strong direct hit. |
| Harpoon | 50 | 35 | A good landing spot matters more than raw damage. |
| Shockwave | 45 | 35 | Gives up damage to force movement, with a counter in Brace. |
| Magma | 55 | 35 | Needs a basin and time to deny ground. |
| Paver | 40 | 30 | Investing a turn in a crossing should leave room for a follow-up shot. |

These are design choices. The two bots never use Paver in these duels.
The benchmark counts a hit when enemy HP plus shields drop between launch
and the next handoff or round end. That includes environmental losses and
misses later effects such as a mine denying a route. The shop sample
measures spending only. Purchased ammunition does not carry into the next
seed, so price changes cannot explain the change in opener wins.

### Repeat the comparison

Run from the repository root with Node and Git. The script executes a
local simulation module, so only pass a checkout you trust. Without
arguments, `node tools/balance.cjs` prints JSON for 20 seeds across the
worlds available in the checkout. The current game has ten worlds.

```sh
original=$(mktemp -d)
git archive 10cdb7e src/simulation | tar -x -C "$original"
node tools/balance.cjs "$original/src/simulation/source.cjs" 400 1 > "$original/before.json"
node tools/balance.cjs src/simulation/source.cjs 400 1 > "$original/after.json"
diff -u "$original/before.json" "$original/after.json"
```

The last two arguments are seed count and starting seed. Use `200 201`
for the held-out sample. The harness runs the real 120 Hz simulation,
enabling CPU input for both seats. Each round starts fresh with Sandbox
world defaults, classic elimination, Medium hulls, shields, repair,
one of each limited shell and free HE. Weather, class powers and chain
reactions are off for comparability with the baseline. Each pilot shops
once after receiving 90 credits on top of the starting 100.
