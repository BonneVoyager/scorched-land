# Scorched Land

## Playable now

Casual duels start immediately. Sandbox supports two to eight tanks in a free-for-all or two teams. Local players and bots can share a match. Presets save the world, seed, rules and bot assignments. **Crossfire** starts a jungle 2v2 with three bots, reflective walls and full knockback.

The Node room host validates live commands, timestamps input, enforces turn deadlines and coordinates purchases across all seats. Local and hosted simulations use the same fixed time step, bot decisions and team rotation. Browser tests replay a full Crossfire rotation against a room created from the exported preset. The playable client is still offline.

[All five worlds](concepts/landscapes.md) are playable. Sandbox can combine each world with a ridge profile and custom flight settings. The browser and room host both simulate the jungle reservoirs, lunar gravity, underwater plumes and collapsing rooftops.

## Next multiplayer milestone

1. Connect two browser clients to a private room over WebSockets. Reserve bot seats and bind each human connection to one open seat. Show the seed, rules, teams and builds before everyone readies up. Lock the settings at match start. Repeat with eight seats and mixed teams.
2. Run the host clock independently from the clients. Send live drive, facing, aim, weapon, ability and charge inputs with sequence numbers. Broadcast accepted inputs and periodic snapshots. Predict the local charge meter, then reconcile it against the host. Measure delayed releases on high-latency connections.
3. Reconnect from a snapshot and the latest accepted sequence number. Test duplicate inputs, dropped releases, background tabs, late joins and disconnects during shopping. Decide how long to hold a disconnected player's seat in untimed rooms.
4. Save full matches as a versioned starting configuration and an ordered log of accepted events. Check playback across browsers. Include periodic checkpoints for seeking and diagnosing divergence.

The first online mode keeps alternating turns. Simultaneous movement or firing would need separate rules for competing inputs, collision order, shared wind windows and draws.

## Next playtest

- Track whether each of the 18 weapons changes a decision. Score damage prevented by cover, fall damage caused by displacement, fuel saved by paving and routes denied by mines alongside direct hits.
- Play Deluge into Arc against opponents with Frost. Check whether a defender can recognize the threat, freeze the pool or get clear before the next shot. Try removing ice with Magma and measure whether the landing is predictable.
- Test Salvo against single-use reflectors, EMP against groups with mixed defenses and Harpoon against tanks near cliffs. Check whether players understand which defenses remain available.
- Compare Crossfire with friendly fire on and off. Check how often teammates can act on a setup shot and how long a player waits for another turn after losing a tank.
- Check how often players use the water, vents and bell deliberately. Compare the first two turns on both sides of each world and test whether the warning gives players time to escape a collapse.
- Compare Gale Force, Moonshot and standard Casual on the same seeds. Measure first-player advantage, round length and which weapons players buy.
- Test whether the windsock, lava, water and gas pockets make the effects of each rule easy to anticipate.
- Balance CPU decisions and shop prices separately. Compare the same starting seeds after each change.
