# Scorched Land

After cloning or downloading the repository, open [index.html](index.html) in a browser to play offline. No install or server is required. Aim by dragging in the sky, hold **Space** or **Fire** to charge, then release to shoot.

![Animated Scorched Land title screen with two tanks trading shots at sunset](concepts/main-menu.png)

Choose **Play casual** for a duel against Rust. The game shuffles all ten worlds. Win three rounds to take the match. Press **Esc** or tap **☰** beside the ability button and choose **Match options** to switch **Opponent** to local two-player, change worlds or set up a Sandbox match for up to eight tanks. The status bar marks local players by seat (**P1** through **P8**) and computer-controlled tanks as **CPU**. Local players take turns on the same device. The [Node room host](#real-time-room-host) runs the same simulation for multiplayer development. A browser adapter accepts room snapshots, but online play still needs a live connection and room service.

[Profiles](#player-profiles) · [Replays](#share-and-replay) · [Modes](#game-modes) · [Firing range](#firing-range) · [Controls](#controls) · [Match stats](#match-statistics) · [Map size](#map-size) · [Worlds](#choose-a-world) · [Supplies](#supply-drops) · [Weather](#weather-and-chain-reactions) · [Map editor](#map-editor) · [Sandbox](#sandbox-settings) · [Teams and bots](#teams-and-bots) · [Garage](#garage) · [Weapons](#weapons) · [Sharing](#share-and-replay) · [Development](#development)

For a quick team match, choose **Sandbox → Presets → Crossfire → Start match** from the main menu. Try knocking Nova into the central valley. Jade can follow up on your next team turn.

![Crossfire on Monsoon Steps, with Mica and Jade facing Nova and Rust across a flooded valley](concepts/crossfire.png)

## Player profiles

You can play immediately as Mica. Select the pilot name in the top right of the main menu to edit Player 1 or create another profile. Choose a name of up to eight characters, a chassis, paint, gear and an ability. **Save & use** applies the build to new matches. Garage changes stay with the match. A match in progress keeps its original pilot when you switch profiles.

The game tracks matches, wins, shots, hit rate, damage and knockouts for each pilot. Only completed matches count. Daily duels, practice and replays leave these totals alone. The browser stores up to eight profiles locally. If storage is unavailable, you can still play as a guest and edit profiles for this tab.

**Casual CPU** starts at Rookie. Use the arrows in your profile to pick a different level and see your Casual wins and completed matches at that skill. Changing the opponent or skill after Rust has started playing keeps the match in your lifetime totals and excludes it from the per-level record.

## Game modes

Open **Game modes**, choose a battlefield and pick **CPU** or **Local players**. The preview uses the same seed as the game. Choose **Customize** to change the rules or take the objective to another world. The four quick matches each take one round to win.

| Mode | How to win | Starting conditions |
| --- | --- | --- |
| King of the Hill | End your turn with a teammate or yourself between the flags and no enemy there. Score twice or eliminate the opposition. | High Mesa with shifting currents. Tanks recover up to 320 fuel per turn. |
| Survival | Defeat three waves on the same damaged terrain. Each surviving crewmate gets up to 12 HP and 80 fuel back between waves. | Monsoon Steps with thunderstorms and combustible groves. Play solo or bring a local teammate. |
| Simultaneous volleys | Hold Space or **Lock in**, then release to commit. Once everyone has planned, every surviving gun fires on the same tick. The last surviving side wins. | Whalefall with changing currents. Planning goes seat by seat. Wind and weather advance once per volley. The first planner rotates. |
| Co-op boss | Defeat the Kiln with a human or CPU teammate. Move away from the red markers before its turn. At half health the Kiln starts marking three mortar targets. EMP blocks one barrage. | Red Dunes with eruptions, towers and groves. The Kiln's health scales with crew size. |

In Survival and Co-op boss, the enemy takes seat 1 and always runs on the CPU. The other seats form the crew and each gets a turn before the next enemy attack. Friendly fire starts off in the quick matches. With two seats you fight solo.

![Mica and Jade face the Kiln on Red Dunes, with an eruption forecast and a mortar warning over Mica](concepts/kiln.png)

## Firing range

Choose **Firing range** from the main menu to practice against three stationary targets. Each marker shows the horizontal distance in pixels and the target's remaining health. Open the Arsenal with **Q** or tap the shell to try any weapon with unlimited ammunition. The targets never fire back.

Try a shot in calm air. Set **Wind** between −24 and +24 m/s and **Gravity** between 60% and 140%, then repeat the same angle and power. The counter tracks direct hits, shots and damage.

- **Esc → Restore after each shot** reloads the targets and terrain between shots. Leave it off to test combinations on a changing battlefield.
- **R** or **Reset** restores the range and clears the counters. Your weapon, aim, wind and gravity stay in place.
- **Exit** returns to the main menu. If you entered from a paused fight, choose **Resume match** to pick up where you left off.

## Controls

On phones, play upright for larger controls or turn sideways for a wider battlefield view. In portrait, tap the angle to adjust your shot below the field. Tap **Done** to return to the controls or hold **Fire** directly.

| Action | Keyboard | Mouse or touch |
| --- | --- | --- |
| Drive | Hold A/D or ←/→ | Hold the arrows around Fuel |
| Aim | W/S or ↑/↓, hold Shift for 5° steps | Drag in the sky or open the angle control for a slider and ± buttons |
| Turn around | F | Aim behind the tank or choose **Face left** or **Face right** in the angle control |
| Zoom while aiming | + or − | Scroll the wheel, pinch with two fingers or use the minimap buttons |
| Pan | [ or ] | Drag the minimap, drag with the right or middle mouse button, or slide two fingers while zoomed |
| Follow the active tank / see the whole field | C / 0 | Tap the crosshair / **Fit** |
| Pick a weapon | Q opens the Arsenal. Browse with arrows and select with Enter or Space. Use 1–9 or Shift+1–9 for direct selection | Tap the shell, then a weapon |
| Charge and fire | Hold Space and release | Hold Fire and release |
| Use an ability | E | Tap the ability beside ☰ |
| Pause | Esc opens the menu. If charging or using a control, press Esc once to cancel and again for the menu | Tap ☰ |
| Toggle sound | M | Choose **Settings & controls → Master sound** |
| Replay the last shot | Esc or Space skips playback | Choose **Replay last shot** from the pause menu after a shot settles |

Each tank remembers its angle and last shot power during the round. Aim from 2° to 88° in either direction. Turning costs no fuel. When a tank runs out of fuel or tries to drive on empty, the fuel indicator flashes twice. Reduced motion uses a steady highlight.

The **Last shot guide** marks your previous impact on your next turn. For HE, Cluster and Salvo on open maps, it estimates how many tank lengths short or long you were, using the target's position when you fired. Watch for **Wind changed** before reusing the previous power. The firing range shows distance in pixels. Toggle the guide in **Settings → Audio & visuals**.

Open **Options** from the title or **Esc → Settings & controls** in play. Music and world ambience have independent switches. Sound starts after the first interaction. Each world has its own score and ambient sounds. The score reacts to danger, weather and combat. The cinematic camera tracks shots and pulls back for volleys, then returns to your aiming zoom on the next tank. Reduced motion starts with the cinematic camera off and freezes the title animation. Manual zoom and pan still work. Preferences persist when the browser allows storage.

On the first turn, **Garage & shop** lets you change equipment. Once you have a shot to review, **Replay last shot** takes that spot. Open **Match options** to change worlds, set up a match or restart. **Restart match**, **New terrain** and **Classic ridge** ask for confirmation during play. Press **Esc** to go back one level, then again to resume.

**Esc → Main menu** pauses the current fight. Choose **Resume match** to return. Starting another match or reloading the page replaces it.

### Match statistics

Choose **Stats** beside the score in the pause menu, between rounds or at the end of the match. Each tank's totals carry across rounds. Watching a replay leaves them unchanged.

- **Accuracy** counts shots that hit an enemy directly. A Salvo or Cluster counts as one shot and can earn one hit, even if several shells connect. The longest direct hit uses horizontal distance in map pixels.
- **Damage and KOs** track enemy hull damage and eliminations. You can earn a hazard KO by knocking a tank off a cliff, setting a tree on fire, igniting gas or bringing down a tower. Natural collapses and lightning stay neutral.
- **Tactical contributions** include supply pickups, combos, mines cleared and damage absorbed by shields.

### Read the wind

The windsock, smoke, embers and arrow show which way shots drift. The windsock in setup previews the opening wind. In Casual, wind holds for two turns on most worlds. Earthrise Array stays calm and Folded Sky changes wind every turn. A shot in an 8 m/s wind drifts 32 map pixels relative to calm after one second and 128 after two. Try a flatter arc in a headwind. A volley shares one wind, even with **Every shot** enabled. A timed pass also advances the wind schedule.

In Casual, power climbs from 5% to 100% in two seconds and stays full until release. The white mark on the bar shows the previous shot. Power changes launch speed. The weapon determines damage and crater radius. Press **Esc** during a charge to cancel it.

## Map size

Choose **Sandbox → Battlefield → Map size** or change **Width** in the map editor. All ten worlds support every size. Casual and Daily duels use Standard.

| Size | Width in map pixels | Duel distance with Fixed positions |
| --- | ---: | ---: |
| Compact | 1,256 | 872 |
| Standard | 1,672 | 1,194 |
| Wide | 2,092 | 1,500 |
| Massive | 3,344 | 1,800 |

Map height stays at 941 pixels. **Hill height** controls the relief of generated ridges. Each terrain column is four pixels wide. Tanks, fuel, blast radii and projectile speeds keep their original scale. On Massive, the starting tanks are set in from the edges so a full charge can cross the opening gap on level ground in calm air. Heavy drag, strong headwinds or high gravity can put an opponent out of range. Keep fuel or Blink available to close the distance.

Each round opens with the whole width visible. The minimap shows the ridge, water and lava levels, which way the tanks face and how much of the field you can see. A cream arrow marks the active tank. On Standard the minimap appears when you zoom in. Camera movement is local to your device and has no effect on a replay or another player's view.

![Eight tanks on a Massive Earthrise Array map, with a draggable overview above the firing controls](concepts/massive.png)

## Choose a world

Casual draws each round from a shuffled set of ten worlds. The match seed fixes their order. A seed from the earlier five-world rotation can now open on a different world. Each world uses its own gravity, wind and hazards. **Match setup → Casual** shows the opening world. The setup pictures illustrate each landscape and its landmarks. Your seed and rules determine the exact ridge and starting conditions. To keep one landscape throughout a match, open **☰ → Match options → Change world**, choose it and press **Start match**.

![Four live matches showing the jungle, Moon, ocean and bell city](concepts/playable-worlds.png)

| World | URL and rules ID | What to try |
| --- | --- | --- |
| Sunset Duel | `desert` | Dig into a desert ridge to release a spring or set off a gas pocket. |
| Monsoon Steps | `jungle` | Breach a spillway to flood a lower shelf. Driving in water costs double fuel. |
| Earthrise Array | `moon` | Aim low in the lunar bowl. Gravity starts at 60% and the wind is calm. The cinematic camera follows high shots to their peak. Arrows mark shells that leave the screen. |
| Whalefall | `ocean` | Aim through the bright jet to lift a shell. Destroy its vent to cut off the lift. Bubbles keep drifting up to the surface. |
| The Last Bell | `bell` | Hit the bell once to crack both rooftops. Move off the marked ledge before the second strike drops them. Each volley can ring the bell once. |
| Folded Sky | `paper` | Shoot the red crease to fold the peak downwind. The old peak sinks and a new ridge rises. |
| Amber Vault | `hive` | Crack a cell to coat the ground with honey. It slows driving and stops slides and Rollers. |
| Hammerfall | `forge` | Watch the hammer lights. One flashing light means it strikes at the end of this turn or volley. |
| Tilt City | `pinball` | Bank a shot off a lit cap. The next shell passes through until the bumper recharges. |
| Deep Freeze | `glacier` | Hit either glowing fault to drop that side of the ice shelf. Tanks and mines slide toward the break. |

The bright seam under the tracks marks the playable surface. Each world suggests wind, gravity and hazards. Explicit edits in setup take priority when you switch worlds. **World defaults** restores the world's ridge, hill height, wind mode, gravity and terrain effects. See the [original field guide](concepts/landscapes.md) and [five new opening shots](concepts/worlds-06-10/README.md) for seed 123.

### Terrain and hazards

- **Rock and sand** change crater depth on generated maps. Rock resists blasts. Sand gives way more easily and costs 40% extra fuel to cross without Cleats. Loose slopes can slide into a crater after impact.
- **Falls** can hurt when a shot destroys your footing or you drive over a cliff. At standard gravity, drops under 40 map pixels are safe. A 100-pixel fall deals 16 damage before defenses. Lower gravity softens the landing. The orange FALL label distinguishes landing damage from the blast.
- **Amber gas pockets** explode when breached. Aim a Drill at a buried pocket to trigger a second blast.
- **Water and lava** run downhill, settle in pools and spill over a ridge only when the basin fills. They quench each other in equal amounts. On Monsoon Steps, break the stone lip of a reservoir to watch the water drain into the valley. Craters can release finite underground springs. On the classic desert map the springs start buried.
- **Lava** deals 10 damage at the end of every turn to each tank touching it, subject to defenses. Animated fire along crater rims is cosmetic.
- **Wreck cover** lets a destroyed tank block one low shot. Lob a shell over the wreck or drive through to crush it. The flying tracks, flames and ammunition bursts add no extra damage. Turn off **Sandbox → Battlefield → Terrain & hazards → Wreck cover** to keep the route clear.

### Supply drops

Choose **Sandbox → Battlefield → Supply drops**. **Standard** drops a crate at the start of each round and every three resolved turns after that. **Frequent** shortens the interval to two turns. In Simultaneous volleys, a full volley counts once. Choose **Off** to disable drops.

Hollow squares on the minimap mark **fuel** (gold), **repairs** (green) and **ammunition** (purple). Drive within 64 map pixels of a landed crate on the same level to collect up to **120 fuel**, up to **25 HP** or **one round** of the marked special weapon. Ammunition crates use enabled weapons with limited stock. If your tank cannot use the contents, the crate stays available.

**Harpoon** pulls a crate to your tank. **Shockwave** pushes it away from the impact, so you can send it toward an ally. A conventional blast destroys it.

### Weather and chain reactions

Casual uses the original wind and terrain rules. **Sandbox → Battlefield → Weather** lets you add a specific hazard or rotate through all three with **Dynamic cycle**. The forecast shows when the next event will resolve. A turn ending in a pass still counts.

- **Thunderstorms** add an upper gust and a marked lightning strike. A hit can deal 22 damage and travel through connected water. Drive clear or freeze the pool.
- **Shifting current** reverses direction on the forecast interval. It adds 14–21 m/s of crosswind high above the ridge. Fly low to avoid it or use Anchor to ignore both wind and currents.
- **Volcanic eruptions** blast the marked ground for up to 20 damage and spill lava downhill.
- **Field reactions** generate towers and groves. A breaking scaffold can drop a tank onto a mine or ignite a buried gas pocket. Lightning and Arc can jump along steel. Burning vegetation spreads fire downwind and deals 8 damage per turn for up to two turns. Frost and Deluge put it out.

## Map editor

Choose **Map editor** from the main menu. During play, go to **Esc → Main menu → Map editor**. Pick a world, draw the ridge, carve channels and smooth slopes. Use a mouse, touch, or the arrow keys and Space on the focused canvas. Switch to a hazard brush to place water, lava, gas, groves and towers. Erase removes a stamp or restores the original ridge. Tank pads stay clear. Red markers show stamps blocked by the current roster.

Changing **Width** resizes your ridge and moves stamps to the nearest available positions. If they cannot all fit, the editor keeps the original width. **Undo** restores the previous size and terrain. On Wide and Massive maps, use **Zoom** and the **Pan** slider to edit individual columns, then **Fit** to see the whole map.

**Save** and **Load** use one local slot. **Share / Import → Copy** exports the world, width, terrain seed, ridge and up to 24 stamps. Standard maps keep the original SL1 format. Other widths use SL2. Paste the code into the same window and choose **Import map** to try it. **Play map** starts the battle. Choose **Back** to leave the current game untouched.

The editor replaces generated springs and gas with your stamps. Placed groves and towers work even with automatic field reactions off. The map repeats between rounds. Changing the world, seed or ridge in setup returns to generated terrain. Share a **Sandbox preset** after starting the map to include the rules and players too.

![Map editor on Monsoon Steps with hazard brushes and the playable ridge](concepts/map-editor.png)

## Sandbox settings

Choose **Sandbox** from the main menu, or **☰ → Match options → Match setup → Sandbox** during a match. **Back** discards your draft. **Start match** keeps tank builds for returning seats and resets the score, credits and inventory. Switch to **Casual** for the standard duel rules.

Select the landscape preview to browse all ten worlds. The preview updates as you change the seed, width, terrain and tank count. Select the human and CPU counts in the footer to edit the roster. Open **Presets** in the header for four ready-to-play setups, three local save slots and the sharing controls.

A gold square marks a section with changes. Use the curved arrow to reset one setting or **Reset section** to reset the whole group. Hover over a setting or focus it with Tab to see how it works. On a touchscreen, press and hold a setting label, weapon or preset to inspect it without changing your setup. The diagrams follow the current values and respect reduced motion.

Open a dropdown and hover, use the arrow keys or press and hold an option to preview its effect. The checkmark stays on the current choice. Click, tap or press **Enter** to choose, or press **Esc** to cancel.

![Sandbox showing a low-gravity shot on Folded Sky](concepts/sandbox-guide.png)

| Section | Options |
| --- | --- |
| Match | Choose the objective, set 1–6 hill points or 2–6 survival waves, and play to 1–5 round wins. Pick [tank positions](#tank-positions) and who goes first. Allow 1–300 seconds per turn or 0 for no limit. |
| Players | Choose 2–8 tanks, free for all or two teams, friendly fire, CPU style, [CPU skill](#teams-and-bots) and who controls each seat. |
| Battlefield | Choose a [map size](#map-size), seed from 1 to 999999 and [supply drop](#supply-drops) frequency. Open **Terrain & hazards** for ridge shape, hill height (50–150%), gas, landslides, water, lava, wreck cover, field reactions and world features. Open **Weather** to choose a forecast and set 1–6 turns per event. |
| Physics | Turn wind off, hold it steady from −24 to +24 m/s, or change it every round, every two turns or every shot. Set the random cap to 1–24 m/s, gravity to 60–140% and time to full power to 0.75–4 seconds. **Advanced physics** covers walls, ceiling, air drag (0–100%), knockback (0–200%) and **Rock & sand**. |
| Tanks | Scale hull health to 50–200% and fuel to 0–200% of each chassis rating. Zero fuel disables driving and Boost. Chassis powers, gear, abilities and fall damage have separate switches. |
| Arsenal | Choose weapons and limited or unlimited ammo. **HE only** and **All** change the whole set. Start with 0–9 of each special weapon. **Economy** sets starting credits (0–500), income (0–300) and shop access. Unlimited ammo or HE only closes the shop. |

### Tank positions

Choose **Sandbox → Match → Tank positions**. The battlefield preview shows round one. Change the seed under **Battlefield** to try another opening.

| Setting | What changes each round |
| --- | --- |
| **Balanced** | Opposing pairs start the same distance from the center. The distance and order of tanks on each side can change. The terrain can still give one side higher ground. |
| **Random** | Each side draws its own positions. One side may start closer to the center. |
| **Fixed** | Tanks keep their original horizontal positions for that world, map size and roster. |

New Casual and Sandbox games use **Balanced**. Daily Duel and the classic seed-zero Casual match use **Fixed**. Restarting a match or loading a shared preset repeats the same opening. The seed and round number determine the draw, even on a hand-drawn map. A busy map can leave very few legal positions. The editor marks any stamps blocked by the current roster in red.

### Turn timer and boundaries

When the timer expires, a held shot fires or locks at its current power. An idle player passes. Each planner in Simultaneous volleys gets a separate clock. Other modes wait for shots and landings to resolve before starting the next clock. A timer shorter than the full charge can put distant targets out of reach.

Side walls affect projectiles. An open side lets a shot leave the map, while an open ceiling allows high arcs to return. Solid edges trigger impacts. Bouncing edges reverse the perpendicular speed at 85% of its incoming value. Wraparound sends a shot through the opposite side. Air drag slows shots. Knockback adds displacement to explosions. Even at zero, Harpoon can pull and Shockwave can push. Constructed surfaces and weapon payloads still work when natural materials or springs are disabled.

### Presets

| Preset | Match |
| --- | --- |
| Gale force | Twin Peaks at 125% height, 30-second turns and wind changing every shot up to 24 m/s. |
| Moonshot | Red Dunes, 60% gravity, calm air and unlimited ammunition. |
| Old iron | HE only, 150% hulls, no fuel, gear or abilities, and a steady 6 m/s wind to the left. |
| Crossfire | Four tanks on Monsoon Steps. You and CPU teammate Jade face Rust and Nova. Friendly fire is off, side walls bounce and knockback is 100%. Change seats in **Players** before starting. |

## Teams and bots

Under **Players**, set **Opponents** to **CPU** to automate every seat except Mica, or **Local** to let humans control them all. Tap individual tanks to switch between human and CPU control. A mix is labeled **Mixed**. Mica always stays human. Survival and Co-op boss reserve the enemy for the CPU regardless of this setting.

| Seat | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Tank | Mica | Rust | Jade | Nova | Pico | Zinc | Opal | Flux |
| Two teams | Sun | Tide | Sun | Tide | Sun | Tide | Sun | Tide |

**Free for all** cycles through surviving seats. **Two teams** alternates between Sun and Tide, rotating through each team's surviving tanks. Switching off friendly fire protects teammates from your direct shots, blast damage and weapon effects. You can still hit yourself. Falls, lava and gas can hurt anyone.

Winning the objective or eliminating the other side earns a round point. A draw awards no points. The menu shows the score. In Casual, the squares beside the health bars track wins. Each new round restores health, fuel and equipment. By default the first turn rotates and the seed generates another battlefield.

Choose **CPU skill** in Casual setup or **Sandbox → Players**. To change it during a local match, use **Esc → Match options → CPU skill**. A shot already lined up stays intact. The change applies when the CPU plans again. Casual remembers your choice per profile. Daily duels use a fixed level.

The CPU estimates range, wind and elevation. It learns from its own impacts and gets more accurate over two follow-up shots. Driving about one tank length forces it to find the range again. A new target, strong wind shift or a new round can also spoil its aim.

| CPU skill | How it plays |
| --- | --- |
| Rookie | Casual default. Tries fewer angles, sometimes charges too long and tends to underestimate strong wind. |
| Regular | Sandbox default. Checks more angles and makes smaller range errors. |
| Veteran | Budgets charge time against the turn timer and saves special ammunition when an HE hit should finish the target. |
| Nightmare | Tests the most trajectories in complex conditions and rarely mistimes the release. |

**CPU style** in Sandbox sets tactics independently of skill. A Rookie-level Daredevil still closes the gap. A Veteran-level Daredevil takes the same risks with better aim.

| CPU style | Behavior |
| --- | --- |
| All-rounder | Rust adjusts after misses and varies weapons in a duel. In larger matches the six styles below repeat in seat order starting with Rust. |
| Sniper | Holds position, follows vulnerable targets and uses EMP against shields. |
| Demolitionist | Undermines ledges, floods basins to set up Arc and uses Shockwave against tanks on ice. |
| Daredevil | Closes on nearby enemies and favors Salvo, Harpoon, Roller and Cluster. |
| Trickster | Banks shots, targets gas pockets and tries to electrify water. |
| Survivor | Seeks repair crates, backs away from threats and builds cover with Berm when damaged. |
| Rookie | Tries unfamiliar weapons and switches targets, with an extra chance of overcharging. |

Bots use the same fuel, stock, costs and charge rate as humans. They can drive, collect nearby supplies, activate an ability and restock between rounds. Their decisions use seeded random streams. The [balance report](BALANCE.md) covers the paired bot benchmark, targeting changes and six price adjustments.

## Garage

Open **Garage & shop** before your first shot. After the opening turn, **Match options → Garage** lets you start over with new equipment. Between rounds, **Shop & next round** lets you change equipment and spend credits while keeping your score. Switch between human tank names to edit each build. With the shop closed, **Next round** goes straight to the battlefield.

Changing a build is free. Choose one chassis, one passive gear item, one ability and one of eight paints. Your profile gets first pick of paint when a match starts. Each tank has a different colour. Choosing another tank’s colour in the Garage swaps the two paints for this match.

Tables use the same zero-based indices as the [room API](#real-time-room-host).

| Index | Chassis | HP | Fuel | Speed in map pixels/s | Class power |
| --- | --- | ---: | ---: | ---: | --- |
| 0 | Medium | 80 | 320 | 126 | **Field repair** restores up to 8 HP after driving 72 pixels, once per turn. |
| 1 | Scout | 65 | 440 | 170 | **Sweeper** disarms dangerous mines within 104 pixels while driving. Water costs no extra fuel. |
| 2 | Siege | 100 | 240 | 96 | **Brace** blocks pushes and pulls. Driving folds the stabilizers. Fire without driving to redeploy them. |

Class powers are independent of gear and active abilities. EMP jams all three for the rest of the round on ordinary tanks.

| Index | Gear | Effect |
| --- | --- | --- |
| 0 | Shield | Absorbs the first 15 damage each round. |
| 1 | Plating | Reduces damage by 20%. |
| 2 | Cleats | Removes uphill and sand fuel surcharges and allows steep climbs. |
| 3 | Chute | Slows the first dangerous fall each round and prevents its landing damage. |
| 4 | Reflector | Reverses the first incoming direct projectile each round. The defending tank becomes its owner. |
| 5 | Deflector | Diverts the first incoming direct projectile upward each round. Its owner stays the same. |

Use an **ability** once per round before charging. Repair (0) restores up to 25 HP. Boost (1) adds 120 fuel and enables steep climbing. Anchor (2) cancels wind for the next volley. The **paints** in order from 0 to 7 are Gold, Scarlet, Sky, Violet, Lime, Rose, Orange and Mint.

## Weapons

In Casual, each player starts with 100 credits, unlimited HE shells and one of each special weapon. Everyone earns 90 credits between rounds. Credits and unused ammunition carry over. A volley consumes one charge even for Cluster or Salvo. Construction, traps and teleportation each take a full shot.

In the Garage, browse three pages of six weapons. Select a name to inspect it. Use **+ price** to buy up to nine of a kind and **−** to undo purchases made during this visit. In combat, press **Q** and hover over or focus a weapon for details. Direct shortcuts work with number keys or the numeric keypad.

![The 18 weapons and their keyboard shortcuts with Arc highlighted](concepts/arsenal.png)

**Playing around water** takes a little planning. Deluge can connect several tanks in one pool. Arc hits every exposed tank with tracks in the connected water, including the shooter. The other side has a turn to drive clear, raise a Berm to divide the pool or freeze it with Frost. Ice blocks conduction and makes a shove carry farther. Magma melts the ice, releasing trapped water that quenches some or all of the lava.

**Mines and ice** interact even with **Field reactions** off. Frost stops a mine from triggering as you drive over it. Once the ice thaws, the mine is dangerous again. Shockwave shatters a frozen pool and releases the stored water without digging a crater. Thin ice on a dry slope stays slick. Fire Arc into connected water to detonate submerged mines in that pool.

**Knockback** defaults to zero for ordinary blasts. Harpoon and Shockwave still move tanks at their standard strength. Crossfire sets knockback to 100%, so explosions can also throw tanks off a ledge.

| Index | Key | Weapon | Family | Credits | Tactic |
| ---: | --- | --- | --- | ---: | --- |
| 0 | 1 | HE Shell | Strike | Free | Aim for the hull for 45 damage before defenses. |
| 1 | 2 | Cluster | Strike | 45 | Splits into five bomblets at the apex. A low arc keeps the spread tight. |
| 2 | 3 | Quake | Terrain | 60 | Hit just below the tracks to dig a wide crater and cause a fall. |
| 3 | 4 | Salvo | Strike | 65 | Fire three shells in a fan. The first can exhaust a Reflector or Deflector. |
| 4 | 5 | Bounce | Strike | 50 | Bank off slopes twice. A direct hull hit detonates immediately. |
| 5 | 6 | Drill | Terrain | 50 | Burrow through a ridge for up to 0.42 seconds to reach cover or buried gas. |
| 6 | 7 | Berm | Terrain | 35 | Raise a breakable dirt wall to block flat shots or dam a stream. |
| 7 | 8 | Paver | Terrain | 30 | Fill a gap between banks. Driving on the road uses 35% less fuel. |
| 8 | 9 | Roller | Strike | 45 | Land uphill of an enemy to roll downhill into cover. |
| 9 | Shift+1 | Harpoon | Control | 35 | A direct hit pulls a tank toward you. Try pulling it off a ledge. |
| 10 | Shift+2 | Frost | Terrain | 40 | Freeze water, coat slopes in slippery ice or cool lava into stone. |
| 11 | Shift+3 | Magma | Control | 35 | Pour lava downhill, melt ice and deny low ground. |
| 12 | Shift+4 | Deluge | Control | 35 | Flood a route to double fuel costs, quench lava or set up Arc. |
| 13 | Shift+5 | Arc | Strike | 50 | Electrify a connected pool for 34 damage to exposed tanks. Dry hits deal 12. |
| 14 | Shift+6 | EMP | Control | 40 | Clear mines, disable gear and class powers, or stop the next Kiln barrage. |
| 15 | Shift+7 | Shockwave | Control | 35 | Push tanks away from impact without a crater. Aim beyond a target to throw it back. |
| 16 | Shift+8 | Mine | Utility | 35 | Trap a route. The mine arms next turn. Driving close triggers it and ends your turn. EMP clears it safely. |
| 17 | Shift+9 | Blink | Utility | 60 | Teleport to a clear landing near impact. Choose level ground away from lava and mines. |

## Share and replay

- **Share a setup.** In **Sandbox → Presets**, choose **Copy preset**. Paste into **Rules & seed** on the other device, choose **Load text**, then **Start match**. If the browser denies clipboard access, copy the selected text manually. The three save slots depend on browser storage, which may be unavailable for local files.
- **Reproduce a landscape.** A URL with a seed, world or map size skips the title. Append `?seed=54520` to the file URL to repeat a Casual rotation. Use `?seed=0` to start on the illustrated classic desert. Pin a world and width with `?world=moon&size=massive&seed=123`. **New terrain** changes the opening world in Casual and keeps the selected world and size in Sandbox.
- **Watch a match.** Select **Replays** in the top left of the main menu for your last five finished matches on this device. **Pause → Stats → Watch match** plays the current match up to the pause. Replays include movement, shots, CPU decisions, loadout changes and purchases. The timeline skips time spent in menus. Exiting returns to the original screen and preserves the live game.
- **Control playback.** Press **Space** to play or pause, drag the timeline to seek, or use **← / →** to skip five seconds. The speed button cycles through 0.5×, 1×, 2× and 4×. Press **Esc** to exit. If browser storage is unavailable, recordings last only for this tab.
- **Replay a volley.** Once a shot settles, choose **Replay last shot** to watch it in a copy of the pre-shot state. Returning to the live game preserves the score and ammo. The latest shot stays in memory until a new round or reload.
- **Repeat a match.** **Restart match** and **Rematch** restore the starting seed, rules and loadouts. **Daily duel** on the main menu uses the UTC calendar date, Casual rules, standard builds and the CPU. Different inputs can change terrain, CPU decisions and the outcome.

A preset is JSON containing `seed` and `rules`, including `rules.version` (currently 1), Sandbox settings and the resolved human/CPU roster. Tank builds, purchases and live progress stay local. Older version 1 presets without `bots` preserve the browser's opponent setting.

## Development

The custom JavaScript engine uses Canvas 2D for rendering and Web Audio for sound. Reload [index.html](index.html) to play your edits directly. To create a portable copy, run `node build.mjs` or `npm run build` from the project root. This embeds the game, art, fonts and font license in `dist/Scorched-Land.html`. The build uses only Node.js. Git ignores the generated file.

| Directory | Contents |
| --- | --- |
| [src/simulation](src/simulation) | Fixed-step rules, physics, world generation, weapons and bots shared by the browser and host |
| [src/client](src/client) | Title, controls, sound, setup, firing range, garage, map editor and styles |
| [src/rendering](src/rendering) | Canvas drawing, terrain, weather and effects |
| [src/server](src/server) | Node room host |
| [assets](assets) | Game artwork, browser and home-screen icons, fonts and font license |
| [concepts](concepts) | Field guide, screenshots and art prompts. The five [world illustrations](concepts/worlds-06-10) supply terrain textures and sprites. The game renders their setup previews with the same scenery layers as the map editor. |
| [tests](tests) | Simulation, room and browser checks |

When adding a simulation script, include it in [index.html](index.html) and [source.cjs](src/simulation/source.cjs) in the same order. The build checks that the browser and room host load identical simulation code.

- [rules.js](src/simulation/rules.js) defines the shared settings schema. [duel.js](src/simulation/duel.js) owns turns, teams, charge timing, inventory, wind and shot snapshots. [cpu.js](src/simulation/cpu.js) plans bot turns and purchases.
- [supplies.js](src/simulation/supplies.js) handles drops, pickups and crate movement. [wrecks.js](src/simulation/wrecks.js) handles debris and cover. [statistics.js](src/simulation/statistics.js) records per-seat match totals.
- [modes.js](src/simulation/modes.js) handles objectives, reinforcements, boss attacks and volley locks. [classes.js](src/simulation/classes.js) handles chassis powers. [environment.js](src/simulation/environment.js) resolves forecasts and chain reactions. [battlefields.js](src/simulation/battlefields.js) validates and applies shared maps.
- [physics.js](src/simulation/physics.js) integrates motion and handles collisions. [weapons.js](src/simulation/weapons.js) defines the arsenal and tactical effects. [terrain.js](src/simulation/terrain.js) and [hazards.js](src/simulation/hazards.js) generate and update the terrain, materials and liquids. [worlds.js](src/simulation/worlds.js) handles the five new landmarks. The height field supports craters but no persistent tunnels or overhangs.
- [controls.js](src/client/controls.js) translates input, schedules frames and routes events. [navigation.js](src/client/navigation.js) handles the minimap and camera gestures. [camera.js](src/rendering/camera.js) maps between the viewport and battlefield coordinates. [setup.js](src/client/setup.js) and [garage.js](src/client/garage.js) edit draft rules and loadouts. [setup-guide.js](src/client/setup-guide.js) illustrates each setting using the draft.
- `art.js`, `terrain-art.js`, `tactical-art.js`, `atmosphere.js`, `hazard-art.js`, `effects.js` and `audio.js` present the game. [tank-art.js](src/rendering/tank-art.js) draws the same tank in the garage, on the battlefield and in score portraits. `world-art.js` clips ground to the live ridge. `world-atmosphere.js` and `expansion-art.js` animate weather and world events. The title, score, soundscapes and shot camera use presentation clocks or read match state. They never advance the simulation.

### Sessions and replays

[sessions.js](src/client/sessions.js) routes player input and clock updates. A local session runs the fixed-step simulation. A room session forwards sequenced commands and accepts state from the host, even with the settings dialog open. The browser never advances a hosted match on its own.

From the main menu, a transport can call `attachRoom(seat, send, snapshot)` with a trusted seat assignment, a callback that delivers a command packet, and the initial room snapshot. The returned object exposes `receive(snapshot)`, `ready(buy)` and `leave()`. The latter restores the previous local session. The adapter rejects stale acknowledgments, restores shared ammo and sparse terrain marks after JSON transport, and resumes sequencing from the assigned seat. It does not open a socket or assign seats.

[replays.js](src/client/replays.js) plays a versioned starting roster, seed and rules, followed by ordered commands at simulation ticks. The round event contains the committed roster before CPU purchases. Playback rebuilds up to 64 in-memory checkpoints and discards them on exit. Saved recordings and profiles use separate local storage keys.

Recording version 2 includes skill changes and uses the new CPU and water simulation. Earlier recordings stay in their original browser storage and require the previous build to play. The rules and preset format stays at version 1.

Run `node tools/snapshots.mjs` to measure the JSON and gzip sizes of an opening, a flight and the resulting field. At seed 54521, the opening snapshot measured 10,391 bytes for two tanks on Standard desert and 21,578 bytes for eight on Massive jungle. The gzip column estimates compression for comparison. No transport is active.

### Real-time room host

[rooms.mjs](src/server/rooms.mjs) exports `createRoom(seed, rules = {}, builds)` and `TICK_RATE` for Node. Each room runs its own copy of the browser engine without a DOM. Turns alternate while movement, aiming, charge duration and time limits advance in real time. The module supplies no listener, matchmaking, authentication, synchronization or reconnection. A service must assign seats and maintain the host clock.

```js
import { createRoom, TICK_RATE } from './src/server/rooms.mjs'

const room = createRoom(54521, {
  seats: 4, teams: 'sides', bots: 10, friendlyFire: false, deployment: 'balanced',
  wind: 'steady', steadyWind: -12, chargeMs: 1000, turnSeconds: 30
})
const edge = (seq, type) => room.input(0, {
  round: 1, turn: 0, seq, action: { type }
})
edge(1, 'press')
room.advance(TICK_RATE / 2)
edge(2, 'release')
console.log(room.snapshot().state.tanks[0].lastPower) // 52
```

**Start a room.** The seed is an integer from 0 to 999999. Pass partial rules or use `createRoom(preset.seed, preset.rules)` with a parsed Sandbox preset. The host fills missing defaults, applies world suggestions and validates the result. Unknown fields, unsupported versions and out-of-range values are rejected. Explicit `mode: 'casual'` fixes the standard rules. Omit the mode or use `'sandbox'` for custom settings.

- `objective` accepts `classic`, `hill`, `survival`, `volley` or `boss`. Use `holdTurns` for hill points and `waves` for Survival. The two cooperative objectives force side play and reserve seat 1 for the enemy CPU.
- `worldEffects` defaults to true. Set it to false to remove the folding crease, honey cells, hammer, bumpers or ice faults on the selected world. Weather, lava, plumes and resonance have their own settings.
- `mapSize` accepts `compact`, `standard`, `wide` or `massive`. Older presets without the setting use Standard. A nonempty `battlefield` must be a valid editor code matching the selected world and width.
- `deployment` accepts `balanced`, `random` or `fixed`. Sandbox room rules, older presets and recordings that omit this field retain fixed positions.
- `weather` accepts `off`, `dynamic`, `storm`, `current` or `eruption`. Use `forecastInterval` for spacing. `reactions` and `classPowers` are independent booleans.
- `supplies` accepts `off`, `standard` (default) or `frequent`. The boolean `wrecks` defaults to true. Set `difficulty` to `rookie` (Casual default), `standard` (Regular, Sandbox default), `veteran` or `nightmare` independently of `personality`.
- `seats` defaults to 2. `teams` accepts `'ffa'` or `'sides'`. In the order of the style table, the `personality` keys are `mixed`, `sniper`, `engineer`, `hunter`, `gambler`, `survivor` and `rookie`.
- `bots` is a bit mask with bit `1 << seat` set for each CPU. Zero requests all human seats except for the reserved cooperative enemy. Seat 0 must be human and bits above the last seat are invalid. In the example, 10 assigns Rust and Nova to the CPU, leaving Mica and Jade human. Crossfire uses 14 for all three other seats.
- `weapons` uses `1 << index` from the weapons table. HE at bit 0 is mandatory. Use 1 for HE alone or 262143 for all 18.
- The optional `builds` array must contain one object per seat. Only `chassis`, `gear`, `ability` and `paint` indices are accepted. An empty object gives Medium, Shield, Repair and the seat's default paint. The engine derives health, fuel, credits and inventory.

**Run the clock.** Call `room.advance(steps = 1)` at 120 fixed steps per second independently of rendering. It accepts a nonnegative safe integer and returns the total room tick. `room.snapshot()` returns a detached copy of `{ tick, seq, ready, state }`. The tick spans rounds, while `state.clock` restarts each round. The arrays `seq` and `ready` are indexed by seat.

**Send input.** Pass the authenticated seat separately to `room.input(seat, { round, turn, seq, action })`. Read `round` and `turn` from the current state. Start `seq` at 1 for each human seat and increase it across turns and rounds. Only the active human seat can act in the aiming phase. While charging, only `release` and `cancel` are valid. The host computes power from the elapsed ticks between button events.

| Action type | Additional action fields |
| --- | --- |
| `drive` | `dir` of −1, 0 or 1 for left, stop or right |
| `face` | `dir` of −1 or 1 |
| `aim` | Integer `angle` from 2 to 88 |
| `weapon` | Enabled, stocked weapon `index` from 0 to 17 |
| `ability`, `press`, `release`, `cancel` | None |
| `ready` | Optional `buy` array of special weapon indices, one per purchase |

**Close a round.** In the `round` phase each human seat sends `ready` once. Omit `buy` or send an empty array to skip shopping, including when the shop is disabled. Invalid carts spend nothing. Once all humans are ready, the host applies purchases, lets bots shop and starts the next round. The `over` phase ends the match.

**Record a match.** Invalid or stale input returns `false`. Accepted input returns `{ seat, round, turn, seq, tick, action }`. Save the initial seed, rules and builds, then replay accepted events at their host ticks in arrival order, including events sharing a tick. The engine handles bot turns automatically.

### Checks

Use Node.js 22 or newer and an installed Chrome browser for the full suite. From the project root, install the locked Playwright development dependency, then run all checks. The test command rebuilds the offline game first.

```sh
npm ci
npm test
```

Individual headless checks run directly with Node, even without installing Playwright.

```sh
node tests/simulation.cjs
node tests/rules.cjs
node tests/landscape.cjs
node tests/worlds.cjs
node tests/new-worlds.cjs
node tests/fluids.cjs
node tests/falls.cjs
node tests/physics-plus.cjs
node tests/tactics.cjs
node tests/rooms.mjs
node tests/multiplayer.mjs
node tests/modes.mjs
node tests/classes.cjs
node tests/weather.cjs
node tests/dimensions-terrain.cjs
node tests/deployment.mjs
node tests/dimensions-cpu.cjs
node tests/difficulty.cjs
node tests/accuracy.cjs
node tests/wrecks.cjs
node tests/field-play.cjs
```

The browser checks require Playwright and Chrome. Set `CHROME_CHANNEL` to select another installed Playwright Chromium channel. Build first. Browser checks cover both the source and the portable file. They cover keyboard, mouse, touch, small screens and browser/room agreement. The arsenal check compares a Crossfire volley and subsequent CPU turns against a room created from the shared preset.

```sh
node build.mjs
node tests/charge.cjs
node tests/facing.cjs
node tests/feedback.cjs
node tests/match.cjs
node tests/portrait.cjs
node tests/profiles.cjs
node tests/casual-skill.cjs
node tests/shot-guide.cjs
node tests/replays.cjs
node tests/sessions.cjs
node tests/synchronization.cjs
node tests/range.cjs
node tests/statistics.cjs
node tests/setup.cjs
node tests/setup-guide.cjs
node tests/dropdowns.cjs
node tests/fuel.cjs
node tests/terrain-contrast.cjs
node tests/terrain-cache.cjs
node tests/world-play.cjs
node tests/new-world-art.cjs
node tests/new-world-editor.cjs
node tests/lobby.cjs
node tests/garage.cjs
node tests/arsenal.cjs
node tests/loading.cjs
node tests/title.cjs
node tests/audio.cjs
node tests/editor.cjs
node tests/dimensions-editor.cjs
node tests/dimensions.cjs
node tests/icons.cjs
```

### Art and fonts

The web entry point uses AVIF scenery with PNG fallbacks. Art requests total 6.09 MB on AVIF-capable browsers, down from 28.23 MB with PNGs. The sprite atlas and portable build retain the original PNGs. After editing scenery, run `node tools/scenery.mjs` with libavif's `avifenc` installed and commit the regenerated files in [assets/avif](assets/avif). Regular builds use the checked-in assets.

The renderer caches unchanged terrain columns. [terrain-cache.cjs](tests/terrain-cache.cjs) compares the pixels after a local crater and new cover with a complete redraw on each of the ten Massive maps.

The [icon artwork](assets/icons) uses a compact gold tank for tabs and a sunset battlefield for home screens. After editing the SVGs, run `npm run icons` with Playwright and Chrome installed. Commit the generated PNGs and `favicon.ico` alongside the source artwork. The standard build embeds these icons and the [web app manifest](site.webmanifest) in the portable file.

The [original illustration](assets/art/sunset-duel.png) doubles as a sprite atlas. The [field guide](concepts/landscapes.md#artwork) links the additional world art and prompts. Pixelify Sans and its variants Scorched Digits and Scorched C are included under the [SIL Open Font License](assets/fonts/OFL.txt).
