'use strict';
// Living Bots: the weapon a bot wears now keeps a seat while next-grade pieces fill the others.
// A level-33 archer holding 5kk, a full D kit and the weakest D bow (Long Bow) weighs the
// strongest D bow on sale (Light Crossbow) beside the C pieces it prepares for level 40.
const assert = require('node:assert/strict');
require('./helpers/databaseIsolation');
require('../src/Global');
const Data = invoke('GameServer/DataCache'); Data.init();
const Gear = invoke('GameServer/Bot/AI/BotGear');
const Progression = invoke('GameServer/Bot/AI/PersonalGearProgression');
const Economy = invoke('GameServer/Bot/Economy/EconomyContext');
const Profile = invoke('GameServer/Bot/Population/ColdCombatProfile');
const { BoardIndex } = require('../src/GameServer/AfkTrade/BoardIndex');
const timestamp = 1791669000000;
const LONG_BOW = 275, LIGHT_CROSSBOW = 280;

function kit(classId, level) {
    const inventory = {};
    for (const row of Gear.planFor({ classId, level }).items) {
        const previous = inventory[row.selfId];
        const equippedSlots = [...previous?.equippedSlots || [], row.slot];
        inventory[row.selfId] = { ...row, amount: equippedSlots.length, equippedSlots,
            equippedCount: equippedSlots.length, equipped: true };
    }
    return inventory;
}
function archer(adena) {
    const classId = 7, level = 33, inventory = kit(classId, 20);
    for (const [id, row] of Object.entries(inventory)) if (row.equippedSlots.includes(14)) delete inventory[id];
    inventory[LONG_BOW] = { selfId: LONG_BOW, slot: 14, amount: 1, equippedSlots: [14], equippedCount: 1, equipped: true };
    const state = { characterId: 990451, level, adena, phase: 'cold', activity: 'hunting',
        currentRegion: 'Giran', loc: { locX: 83396, locY: 147904, locZ: -3400 },
        inventory, stats: { classId, exp: Data.experience[level - 1] } };
    state.stats.coldCombat = Profile.legacySnapshot(state, Profile.skillRecordsFromTree(classId, level), timestamp);
    return state;
}
function review(state, board) {
    Economy.reset(); Profile.forgetBuild(state.characterId);
    return Economy.forState(state, { spots: [], board, timestamp, npcOffersFor: () => [],
        routeRows: Array.from({ length: require('../src/GameServer/Bot/Economy/EconomicTrip').towns.length },
            () => [true, 0, 0]) });
}
// A Giran store: the strongest D bow, a C bow and C jewellery cheap enough that five
// next-grade families score above the bow (every seat of the cap would go to level-40 gear).
const board = new BoardIndex();
const lines = [[LIGHT_CROSSBOW, 869000], [283, 1966000],
    [853, 15000], [852, 15000], [884, 12000], [883, 12000], [915, 20000], [917, 25000]];
board.put({ id: 451, ownerId: 990452, storeType: 1, kind: 'shop', town: 'Giran',
    lines: lines.map(([selfId, price], at) => ({ lineId: at + 1, selfId, count: 2, enchant: 0, price })) });

const rich = archer(5400000);
assert.equal(Progression.assess(rich).required, false, 'a full D kit closes the D milestone');
assert(Progression.preparing(rich), 'the archer prepares for C');
const ctx = review(rich, board);
const { admitted } = ctx.projection.admission;
const seats = admitted.map(row => [row.key, row.family]);
assert(admitted.filter(row => row.family.endsWith(':next')).length >= 4, `next-grade pieces fill the cap: ${JSON.stringify(seats)}`);
const bow = admitted.find(row => row.family === 'weapon');
assert.equal(bow?.key, `power:${LIGHT_CROSSBOW}:14`, `the strongest D bow keeps a seat past the cap: ${JSON.stringify(seats)}`);
assert(admitted.filter(row => !row.family.endsWith(':next')).every(row => row.family === 'weapon'), 'the extra seat is the weapon\'s alone');
assert(ctx.projection.roots.includes(bow.key), 'the D bow is a root of the network');

// Nobody sells the Light Crossbow (the top D bow, still the cheapest per score at its price
// estimate): the weapon slot also weighs the strongest D bow a seller offers now.
const STRENGTHENED_LONG_BOW = 279;
const unsold = new BoardIndex();
unsold.put({ id: 452, ownerId: 990453, storeType: 1, kind: 'shop', town: 'Giran',
    lines: [[STRENGTHENED_LONG_BOW, 1400000], ...lines.slice(1)]
        .map(([selfId, price], at) => ({ lineId: at + 1, selfId, count: 2, enchant: 0, price })) });
const onSale = review(archer(5400000), unsold).projection, sold = onSale.admission.admitted;
assert.equal(sold.find(row => row.family === 'weapon')?.key, `power:${STRENGTHENED_LONG_BOW}:14`,
    `the strongest D bow on sale takes the weapon seat: ${JSON.stringify(sold.map(row => [row.key, row.family]))}`);
assert(onSale.roots.includes(`power:${STRENGTHENED_LONG_BOW}:14`), 'and stays a root of the network');
console.log('PASS weapon seat: a preparing archer weighs the strongest D bow on sale beside its C pieces');
