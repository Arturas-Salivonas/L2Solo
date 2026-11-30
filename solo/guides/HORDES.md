# Hordes of Aden (L2Solo mod, first playable version)

> **Archived 30 Nov 2026.** Played once on the owner's server: it felt slow and dull, so it is out of the `solo` branch. This branch keeps it as it was, in case it comes back reworked (more happening sooner, a faster ramp).

A survivors-style run for [L2Solo](https://github.com/pmbstyle/L2Solo): you alone in the Coliseum against a horde that keeps growing. Kill, collect Seal Stones, pick relics, survive 10 minutes.

## How to play

1. Type `.hordes` in chat and press **Start a run**. You go to the Coliseum (near Aden).
2. **Pick your weapon**, one of three attack relics. It fires on its own.
3. Monsters of about your level come from every side, more each minute. An **elite** comes every 75 seconds and the **boss** at minute 5.
4. Kills drop **Seal Stones** that fly to you: green 1, blue 3, red 10 (elites and the boss). Enough of them is a **run level**: pick one of three relics, a new one or a level up of one you hold (up to 5). The horde doesn't wait while you choose. Closed the window? `.hordes` brings it back.
5. Survive **10 minutes**. Dying ends the run, and so does leaving the floor. `.hordes` shows the run and can give it up.

Your title shows the run: `04:32 L12 K345` (time, run level, kills).

## Relics

Most relics are **C4 cubics**: the cubic floats over you for the run and fires on its own while you run.

| Relic | What it does |
|---|---|
| Aqua Cubic | Icy air on everything around you |
| Storm Cubic | Lightning on the nearest monster (more targets as it grows) |
| Spark Cubic | A shock that jumps from monster to monster |
| Binding Cubic | Strikes the thickest pack |
| Viper Cubic | Poison on the closest few |
| Vampiric Cubic | Each kill heals you |
| Life Cubic | Heals you every 3 seconds |
| Wind Walk | Run faster, attack faster from level 3 |
| Magnet | Seal Stones fly to you from further away |
| Empower | Every cubic hits harder |

Cubic hits are a share of a monster's HP, so they matter at any level. The boss and elites have 25 and 4 times the HP. Cubics you have of your own stay yours.

## It changes nothing else

- Run monsters give **no XP, SP, drops or quest credit**. Seal Stones never reach your bag.
- **Dying costs no EXP**: you are revived with all of it back, where you started, with the buffs you came with.
- Your **title** comes back, and so do any buffs a run buff replaced.
- **Only you**: bots can't start a run, and there is one run at a time.

## Settings (optional, `config/local.ini`)

```
[Hordes]
enabled = true    ; false turns it off: .hordes says so, nothing else changes
minutes = 10      ; how long to survive, 3-30
bossAt = 5        ; the minute the boss comes
```

## Remove it

- **Off:** `enabled = false` and restart the server.
- **Gone:** delete the folder `src/GameServer/Events/Hordes/` and the file `src/GameServer/World/Generics/NpcBypasses/Hordes.js`. The `.hordes` line in `Speak.js` loads the event only while its folder is there, so nothing breaks.
- **With git:** `git revert --no-edit 27040e379..l2mods/feat/hordes`.

The shared lines this mod adds are harmless without it: `.hordes` in `Network/Request/Speak.js` (skipped once the folder is gone), and `eventSpawn` in `World/Generics/RemoveNpc.js` and `Actor/Generics/NpcDied.js` (a monster marked so drops nothing and gives no XP or quest credit; nothing else marks one).

All credit for L2Solo goes to its authors (<https://github.com/pmbstyle/L2Solo>), under the same Apache 2.0 license.
