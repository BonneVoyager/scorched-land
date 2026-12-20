# Scorched Land

## Playable now

The [main menu](concepts/main-menu.png) opens on an animated battlefield. Choose Casual, the daily duel, a [game mode](README.md#game-modes), Sandbox or the [map editor](README.md#map-editor). Local players and bots can share a match with two to eight seats. Presets include the rules, seed, bot assignments and any custom map.

King of the Hill rewards control of the central ridge. Survival and the Kiln boss battle let a crew fight a common enemy. Simultaneous volleys use sequential planning and a shared launch tick. Each chassis has a tactical power. Optional forecasts, electrical conduction, collapsing towers and spreading fires change the cost of holding ground. The camera, music and world ambience have independent switches.

The [first balance pass](BALANCE.md) covers CPU targeting, shopping and weapon prices. The opening tank won 50.68% of 4,000 mirrored CPU duels overall and 53.25% on held-out seeds. Human play and the new objectives need separate testing.

The Node room host validates live commands, timestamps input, enforces turn deadlines and coordinates purchases across all seats. Local and hosted simulations use the same fixed time step, bot decisions and team rotation. Browser tests replay a full Crossfire rotation against a room created from the exported preset. The playable client is still offline.

[All ten worlds](concepts/landscapes.md) are playable at [four widths](README.md#map-size) in Sandbox and the map editor. Presets, replays and rooms retain the width. The minimap and camera are local to each player. The browser and room host both simulate the jungle reservoirs, lunar gravity, underwater plumes and collapsing rooftops. [Five more worlds](concepts/worlds-06-10/README.md) add folding terrain, sticky honey, a timed hammer, ricochet bumpers and breakable ice shelves. Sandbox gives each setting a short illustrated guide.

## Next multiplayer milestone

1. Connect two browser clients to a private room over WebSockets. Reserve bot seats and bind each human connection to one open seat. Show the seed, rules, teams and builds before everyone readies up. Lock the settings at match start. Repeat with eight seats and mixed teams.
2. Run the host clock independently from the clients. Send live drive, facing, aim, weapon, ability and charge inputs with sequence numbers. Broadcast accepted inputs and periodic snapshots. Predict the local charge meter, then reconcile it against the host. Measure delayed releases on high-latency connections.
3. Reconnect from a snapshot and the latest accepted sequence number. Test duplicate inputs, dropped releases, background tabs, late joins and disconnects during shopping. Decide how long to hold a disconnected player's seat in untimed rooms.
4. Save full matches as a versioned starting configuration and an ordered log of accepted events. Check playback across browsers. Include periodic checkpoints for seeking and diagnosing divergence.

The first online mode keeps alternating turns. For concurrent planning in online volleys, test private orders, a shared deadline, disconnect handling and conflicts between movement orders. The existing room already handles the simultaneous launch and its consequences.

## Next playtest

- Compare duel length and the first hit on Compact and Massive. Test whether a tank can close the gap in a headwind with the available fuel and Blink charges.
- Compare scoring and elimination in Hill duels. Check whether a Scout can contest a braced Siege on the steepest seeds.
- Test Kiln telegraphs and EMP timing with human crews. Measure how long a player waits for a turn in larger Survival squads.
- Check storm, current and eruption warnings on hand-drawn maps. Compare visibility during high flights and multi-shell volleys with the camera on and off.

- Track whether each of the 18 weapons changes a decision. Score damage prevented by cover, fall damage caused by displacement, fuel saved by paving and routes denied by mines alongside direct hits.
- Play Deluge into Arc against opponents with Frost. Check whether a defender can recognize the threat, freeze the pool or get clear before the next shot. Try removing ice with Magma and measure whether the landing is predictable.
- Test Salvo against single-use reflectors, EMP against groups with mixed defenses and Harpoon against tanks near cliffs. Check whether players understand which defenses remain available.
- Compare Crossfire with friendly fire on and off. Check how often teammates can act on a setup shot and how long a player waits for another turn after losing a tank.
- Check how often players use the water, vents and bell deliberately. Compare the first two turns on both sides of each world and test whether the warning gives players time to escape a collapse.
- Compare Gale Force, Moonshot and standard Casual on the same seeds. Measure first-player advantage, round length and which weapons players buy.
- Test whether the windsock, lava, water and gas pockets make the effects of each rule easy to anticipate.
- Balance CPU decisions and shop prices separately. Compare the same starting seeds after each change.
