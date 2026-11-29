'use strict';

// The relics of a Hordes run: what you pick at each level up (1 of 3). Each has 5 levels.
// Most are C4 cubics: the cubic (`cubic`, its id in CubicControl) floats over you for the run
// and fires its own C4 skill (`skill`) from there, drawn by the client as a cubic's attack while
// you run (owner, 2026-11-29: a monster casting a player skill on itself showed nothing). Their
// damage is a share of the target's max HP, so they matter at any level (a boss takes the share
// of a normal monster's HP of its level, not its own). `icon`: the cubic's summon skill, for the
// pick window. Passive relics change you or the run.
//
//   kind: 'ring'   every monster within `radius` of you
//         'nearest' the nearest monster within `range`, `targets` of them
//         'chain'  the nearest, then the next nearest to it, `targets` in all
//         'pack'   the monster with the most others around it, and those within `radius` of it
//   share: per level, the share of max HP one hit takes; every: per level, seconds between hits

const RELICS = Object.freeze([
    { id: 'aqua', name: 'Aqua Cubic', cubic: 7, skill: 4165, icon: 1280, kind: 'ring', radius: 230,
        share: [0.20, 0.26, 0.32, 0.40, 0.50], every: [2.4, 2.2, 2.0, 1.8, 1.5], text: 'Icy air on everything around you.' },
    { id: 'storm', name: 'Storm Cubic', cubic: 1, skill: 4049, icon: 10, kind: 'nearest', range: 700, targets: [1, 1, 2, 2, 3],
        share: [0.55, 0.65, 0.75, 0.85, 1.00], every: [2.0, 1.8, 1.6, 1.4, 1.2], text: 'Lightning on the nearest monster.' },
    { id: 'spark', name: 'Spark Cubic', cubic: 8, skill: 4166, icon: 1281, kind: 'chain', range: 650, targets: [3, 4, 5, 6, 8],
        share: [0.30, 0.34, 0.38, 0.44, 0.50], every: [2.6, 2.4, 2.2, 2.0, 1.8], text: 'A shock that jumps from monster to monster.' },
    { id: 'binding', name: 'Binding Cubic', cubic: 6, skill: 4164, icon: 1279, kind: 'pack', range: 900, radius: 260,
        share: [0.45, 0.52, 0.60, 0.70, 0.85], every: [4.0, 3.6, 3.2, 2.8, 2.4], text: 'Strikes the thickest pack.' },
    { id: 'viper', name: 'Viper Cubic', cubic: 4, skill: 4052, icon: 278, kind: 'nearest', range: 900, targets: [2, 3, 3, 4, 5],
        share: [0.35, 0.40, 0.45, 0.52, 0.60], every: [3.0, 2.7, 2.4, 2.1, 1.8], text: 'Poison on the closest few.' },
    { id: 'vampire', name: 'Vampiric Cubic', cubic: 2, skill: 4050, icon: 22, passive: true,
        heal: [0.03, 0.05, 0.07, 0.09, 0.12], text: 'Each kill heals you a share of your max HP.' },
    { id: 'life', name: 'Life Cubic', cubic: 3, skill: 4051, icon: 67, passive: true,
        regen: [0.02, 0.03, 0.04, 0.05, 0.07], text: 'Heals you a share of your max HP every 3 seconds.' },
    { id: 'swift', name: 'Wind Walk', skill: 1204, icon: 1204, passive: true, buff: [[1204, 1], [1204, 2], [1204, 2], [1204, 2], [1204, 2]],
        haste: [null, null, [1086, 1], [1086, 2], [1086, 2]], text: 'Run faster; from level 3 attack faster too.' },
    { id: 'magnet', name: 'Magnet', icon: 1177, passive: true,
        pickup: [260, 360, 480, 620, 800], text: 'Seal Stones fly to you from further away.' },
    { id: 'might', name: 'Empower', icon: 1059, passive: true,
        power: [1.20, 1.40, 1.60, 1.85, 2.10], text: 'Every cubic hits harder.' }
]);

const BY_ID = new Map(RELICS.map((relic) => [relic.id, relic]));
const MAX_LEVEL = 5;
// The Seal Stone pickup radius without Magnet.
const PICKUP = 180;

// The three a level up offers: what you hold that can still grow and what you don't hold,
// never the same twice, at random (`random` for tests); `only` narrows the pool.
function offer(owned, random = Math.random, only = () => true) {
    const pool = RELICS.filter((relic) => (owned[relic.id] || 0) < MAX_LEVEL && only(relic));
    const picks = [];
    while (picks.length < 3 && pool.length) picks.push(pool.splice(Math.floor(random() * pool.length), 1)[0].id);
    return picks;
}

const level = (owned, id) => Number(owned?.[id] || 0);
const at = (list, lv) => list[Math.max(1, Math.min(MAX_LEVEL, lv)) - 1];

module.exports = { RELICS, BY_ID, MAX_LEVEL, PICKUP, offer, level, at };
