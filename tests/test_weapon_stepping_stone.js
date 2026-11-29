'use strict';
// Living Bots: a stepping-stone weapon. A level-45 archer owes a C weapon and wears a Long Bow
// (D, the weakest). With the cheapest C bow far off in hours of its income, it buys a clearly
// better D bow it can pay now (Gastraphetes, about 1.5x the Long Bow) and saves on for C; with
// C close, or only a slightly better D on sale, it saves for C. A no-grade bow still owes its
// first D weapon (the floor), untouched.
const assert = require('node:assert/strict');
require('./helpers/databaseIsolation');
require('../src/Global');
const Data = invoke('GameServer/DataCache'); Data.init();
const Gear = invoke('GameServer/Bot/AI/BotGear');
const Economy = invoke('GameServer/Bot/Economy/EconomyContext');
const Profile = invoke('GameServer/Bot/Population/ColdCombatProfile');
const Progression = invoke('GameServer/Bot/AI/PersonalGearProgression');
const Index = require('../src/GameServer/Item/ItemTemplateIndex');
const { BoardIndex } = require('../src/GameServer/AfkTrade/BoardIndex');
const { npcPlanningCatalogRows } = require('../src/GameServer/Bot/Population/ColdSimulationCoordinator');
const timestamp = 1791669000000;
const LONG_BOW = 275, COMPOSITION_BOW = 273, ELVEN_BOW = 276, GASTRAPHETES = 278;
const rankOf = id => Index.find(Data.items, Number(id))?.etc?.rank || 'none';

function kit(classId, level) {
    const inventory = {};
    for (const row of Gear.planFor({ classId, level }).items) {
        const previous = inventory[row.selfId];
        const equippedSlots = [...previous?.equippedSlots || [], row.slot];
        inventory[row.selfId] = { ...row, amount: equippedSlots.length, equippedSlots, equippedCount: equippedSlots.length, equipped: true };
    }
    return inventory;
}
// A level-45 Hawkeye in a D armour kit with the given bow, in Giran.
function archer(weaponId, adena) {
    const classId = 9, level = 45, inventory = kit(classId, 20);
    for (const [id, row] of Object.entries(inventory)) if (row.equippedSlots.includes(14) || row.equippedSlots.includes(7)) delete inventory[id];
    inventory[weaponId] = { selfId: weaponId, slot: 14, amount: 1, equippedSlots: [14], equippedCount: 1, equipped: true };
    inventory[1463] = { selfId: 1463, amount: 3000 }; inventory[1061] = { selfId: 1061, amount: 50 };
    const state = { characterId: 990645, level, adena, phase: 'cold', activity: 'hunting', currentRegion: 'Giran',
        loc: { locX: 83396, locY: 147904, locZ: -3400 }, inventory, stats: { classId, exp: Data.experience[level - 1] } };
    state.stats.coldCombat = Profile.legacySnapshot(state, Profile.skillRecordsFromTree(classId, level), timestamp);
    return state;
}
const spots = invoke('GameServer/Bot/Population/SpotProfiles').ensure();
invoke('GameServer/Bot/Economy/MarketCounters').useSpots(() => spots);
invoke('GameServer/Bot/Economy/BotMarketPricing').useNpcOfferSnapshot(npcPlanningCatalogRows());
const routeRows = Array.from({ length: require('../src/GameServer/Bot/Economy/EconomicTrip').towns.length }, () => [true, 0, 0]);
function store(lines) {
    const board = new BoardIndex();
    board.put({ id: 645, ownerId: 990646, storeType: 1, kind: 'shop', town: 'Giran',
        lines: lines.map(([selfId, price], at) => ({ lineId: at + 1, selfId, count: 2, enchant: 0, price })) });
    return board;
}
function review(state, board) {
    Economy.reset(); Profile.forgetBuild(state.characterId);
    Economy.configure({ board: () => board, spots: () => spots, memory: () => null });
    const network = Economy.forState(state, { board, spots, memory: null, timestamp, routeRows }).network;
    const weapon = network.queue.find(wish => wish.object?.slot === 14);
    return { network, weapon: weapon?.object?.itemId, funded: !!weapon?.funded, step: network.activity };
}
// C bows from 2.4M; the D bows a seller offers now.
const C_BOWS = [[281, 2400000], [283, 4300000]];
const full = store([[ELVEN_BOW, 700000], [GASTRAPHETES, 1000000], [279, 1450000], [280, 1850000], ...C_BOWS]);

const poor = archer(LONG_BOW, 1300000);
assert.equal(Progression.gapFor(14, Progression.assess(poor))?.rank, 2, 'a level-45 bot with a D bow owes a C one');
const stone = review(poor, full);
assert.equal(stone.weapon, GASTRAPHETES, `1.3M, the cheapest C bow 2.4M away: the Gastraphetes is its weapon wish (${stone.weapon})`);
assert(stone.funded, 'the wallet pays it now');
assert.equal(stone.step?.activity, 'shopping', `and the bot goes to buy it (${stone.step?.key})`);
assert.equal(Number(stone.step.itemId), GASTRAPHETES);

const close = review(archer(LONG_BOW, 2700000), full);
assert.equal(rankOf(close.weapon), 'c', `2.7M pays a C bow: no D stepping stone (${close.weapon})`);

// On a Gastraphetes, the one D bow a quarter stronger (Light Crossbow, 1.85M) costs more than
// half the C bow: it saves for C. (NPC weapon shops sell the plainer D bows.)
const dear = review(archer(GASTRAPHETES, 1900000), full);
assert.equal(rankOf(dear.weapon), 'c', `no stepping stone worth half the C bow: it saves for C (${dear.weapon})`);

const floor = review(archer(COMPOSITION_BOW, 900000), full);
assert.equal(Progression.gapFor(14, Progression.assess(archer(COMPOSITION_BOW, 900000)))?.rank, 1, 'a no-grade bow owes its first D');
assert.equal(rankOf(floor.weapon), 'd', `a no-grade bow still buys its first D bow (${floor.weapon})`);
console.log('PASS weapon stepping stone: a far C weapon lets a better D weapon in, a close C or a dear stone does not; the D floor stands');
