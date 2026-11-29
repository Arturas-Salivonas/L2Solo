'use strict';
// Living Bots: a party step's ground. Two parties formed with their leaders resting in Dark Elven
// Village sat for two days: the step read its spot from the leader alone (none in town), the
// resolver waited a minute and again, resolving nobody, and the assembly rule never let the
// absent leader go. The step now falls back to the party row's spot, and a party with no
// ground at all dissolves instead of waiting.
const assert = require('node:assert/strict');
require('./helpers/databaseIsolation');
require('../src/Global');
invoke('GameServer/DataCache').init();
const { partyGround } = require('../src/GameServer/Bot/Population/ColdSimulationKernel');
const Resolver = require('../src/GameServer/Bot/Population/BackgroundPartyResolver');
const Assembly = require('../src/GameServer/Bot/Population/PartyHuntingAssembly');
const SpotService = invoke('GameServer/Bot/AI/SpotService');
// The party's field as a one-spot catalog (the grid cell 3_1; the worker reads the full spot table).
const spots = [{ id: '3_1', name: 'Young Brown Keltir fields', center: { locX: 19255, locY: 6379, locZ: -3456 },
    minLevel: 3, maxLevel: 6, avgLevel: 4 }];
const spotOf = state => SpotService.standingSpot(state, spots);

// BanKAI (leader, lv9) resting in Dark Elven Village; HydrObLAst (lv5) hunting the party's field.
const leader = { characterId: 2000566, level: 9, phase: 'cold', activity: 'resting', spotId: null,
    loc: { locX: 12700, locY: 16600, locZ: -4585 }, party: { partyId: 'bgp_town', leaderId: 2000566 },
    vitals: { hp: 128, maxHp: 237, mp: 60, maxMp: 100 }, stats: { leaderId: 2000566, backgroundPartyId: 'bgp_town' } };
const member = { characterId: 2000863, level: 5, phase: 'cold', activity: 'hunting', spotId: '3_1',
    loc: { locX: 19255, locY: 6379, locZ: -3456 }, party: { partyId: 'bgp_town', leaderId: 2000566 },
    vitals: { hp: 152, maxHp: 152, mp: 60, maxMp: 60 }, stats: { leaderId: 2000566, backgroundPartyId: 'bgp_town' } };
const party = { partyId: 'bgp_town', leaderId: 2000566, memberIds: [2000566, 2000863], spotId: '3_1', status: 'active',
    stats: { objective: { status: 'open', priority: 'preferred', spotId: '3_1', reason: 'party_progress' } } };

assert.equal(spotOf(leader), null, 'a leader resting in town stands on no spot');
const ground = partyGround(spotOf, party, leader);
assert.equal(ground?.id, '3_1', 'the party step hunts its row\'s ground');
assert.equal(partyGround(spotOf, party, member)?.id, '3_1', 'a leader on its ground: that ground');
assert.equal(partyGround(spotOf, { ...party, spotId: null }, leader), null, 'no spot anywhere: none');

// On that ground the assembly rule answers: the leader is neither there nor on its way.
const wait = Assembly.wait([leader, member], ground, Date.now());
assert.deepEqual([wait.at, wait.absent], [null, [2000566]], 'the absent leader is the one nothing brings');

// No ground at all: the party dissolves and every member is resolved (released), not a wait.
const timestamp = Date.now();
const none = Resolver.resolve({ party, members: [leader, member], spot: null, timestamp, rng: () => 0.5 });
assert.equal(none.partyPatch?.status, 'dissolved', `a party with no ground dissolves (${none.debug?.reason})`);
assert.equal(none.partyPatch.stats.partyBreakReason, 'party_spot_missing');
assert.deepEqual(none.memberResults.map(row => row.state.characterId), [2000566, 2000863], 'both members are released');
assert.equal(Resolver.resolve({ party: null, members: [], spot: null, timestamp }).debug.reason, 'missing_party_members_or_spot',
    'no party: the old answer');
// Stalled: a playing bot (a party member too) nothing resolved for half an hour is counted; a
// merchant, a crafter and a hot body are not.
const Life = invoke('GameServer/Bot/Population/BotLifeState');
const since = timestamp - Life.STALL_MS;
const row = (extra = {}) => ({ characterId: 1, accountName: 'bot_pop_1', phase: 'cold', activity: 'hunting',
    timing: { lastResolvedAt: since - 60000, nextResolveAt: timestamp + 60000 }, ...extra });
assert(Life.stalledSince(row(), since) > 0, 'its due ahead, nothing resolved it for over half an hour: stalled');
assert(Life.stalledSince(row({ party: { partyId: 'bgp_town' } }), since) > 0, 'a party member too');
assert.equal(Life.stalledSince(row({ timing: { lastResolvedAt: timestamp - 1000 } }), since), 0, 'resolved a second ago');
assert.equal(Life.stalledSince(row({ activity: 'merchant' }), since), 0, 'a merchant waits on its buyers');
assert.equal(Life.stalledSince(row({ accountName: 'bot_craft_1', activity: 'crafting' }), since), 0, 'a craft service');
assert.equal(Life.stalledSince(row({ phase: 'hot' }), since), 0, 'a hot body is stepped by its own AI');
assert.equal(Life.stalledSince(row({ timing: { lastResolvedAt: since - 60000, lastHotAt: timestamp - 1000 } }), since), 0,
    'just back from a hot body');
console.log('PASS party ground: the row\'s spot when the leader stands on none; no ground dissolves the party; stalled bots are counted');
