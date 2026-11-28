'use strict';
// Living Bots: a party member with a funded piece of its grade above what it wears goes to town
// for it (GearUpgradeTrip, PartyStay): a level-21 mage on a no-grade wand holding 5kk buys its D
// staff; one already on a D weapon, or eyeing next-grade gear, or short of the price, stays.
const assert = require('assert');
require('../src/Global');
const Data = invoke('GameServer/DataCache'); Data.init();
const Planner = invoke('GameServer/Bot/AI/GearAcquisitionPlanner');
const Trip = require('../src/GameServer/Bot/AI/GearUpgradeTrip');
const Stay = require('../src/GameServer/Bot/Population/PartyStay');

const byName = name => Data.items.find(item => item.template?.name === name);
const wand = byName("Apprentice's Wand"), staff = byName('Bone Staff'), mystic = byName('Mystic Staff'), akat = byName('Akat Long Bow');
assert(wand && staff && mystic && akat, 'fixture items exist');
const worn = item => ({ [item.selfId]: { selfId: item.selfId, amount: 1, equipped: true, equippedCount: 1, equippedSlots: [Number(item.etc.slot)] } });
const mage = (focusItem, wornItem = wand, level = 21) => ({ characterId: 77, level, inventory: worn(wornItem),
    stats: { wishFocus: [`power:${focusItem.selfId}:${focusItem.etc.slot}`, 1, 400000] } });

const real = Planner.fundedMarketPlanForTarget;
let funded = true;
try {
    Planner.fundedMarketPlanForTarget = () => (funded ? { market: { price: 466000 } } : null);
    assert.strictEqual(Trip.reason(mage(staff)), 'gear_grade_upgrade', 'a D staff over a no-grade wand, paid: a trip');
    assert.strictEqual(Trip.reason(mage(staff, mystic)), null, 'already on a D weapon: no trip for another');
    assert.strictEqual(Trip.reason(mage(akat, wand, 31)), null, 'gear of the next grade (C at 31) is no trip now');
    assert.strictEqual(Trip.reason(mage(staff, wand, 18)), null, 'below 20 a D piece is next-grade gear');
    assert.strictEqual(Trip.reason({ ...mage(staff), stats: { wishFocus: ['stock:shots', 1, 0] } }), null, 'a stock focus: no trip');
    funded = false;
    assert.strictEqual(Trip.reason(mage(staff)), null, 'not affordable or not sold: no trip');
    funded = true;
    invoke('GameServer/Bot/Population/PopulationConfig').gearUpgradeTrips = false;
    assert.strictEqual(Trip.reason(mage(staff)), null, 'switched off');
    invoke('GameServer/Bot/Population/PopulationConfig').gearUpgradeTrips = true;

    // The stay: an ordinary hunt's member takes a trip (its place kept); a clan duty's stays on the duty.
    const member = { characterId: 77, level: 21, vitals: { hp: 100 }, activity: 'grouped', stats: {} };
    const upgradeReason = () => Trip.REASON;
    assert.deepStrictEqual(Stay.decide(member, { upgradeReason }), { answer: 'trip', reason: Trip.REASON });
    assert.deepStrictEqual(Stay.decide(member, { upgradeReason, clanDuty: true }), { answer: 'stay', reason: 'stay' },
        'a clan duty is not left for a purchase');
    assert.deepStrictEqual(Stay.decide(member, {}), { answer: 'stay', reason: 'stay' }, 'no upgrade: it stays');
} finally { Planner.fundedMarketPlanForTarget = real; }
console.log('Gear upgrade trip checks passed');
