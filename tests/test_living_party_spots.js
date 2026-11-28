'use strict';
const assert = require('assert');

require('../src/Global');

// Living Bots: a party re-decides a held spot its leader stands more than PARTY_UNFIT_GAP levels
// above (Situations.unfitSpot), before the deep-blue gap.

const Situations = require('../src/GameServer/Bot/Situations');
const SpotTable = invoke('GameServer/Bot/AI/SpotValueTable');

const saved = { spotLevel: SpotTable.spotLevel, outleveled: SpotTable.outleveled };
try {
    const levels = { low: 9, low2: 10, fit: 14, unknown: null };
    SpotTable.spotLevel = (id) => levels[id] ?? null;
    SpotTable.outleveled = (id, level) => (levels[id] != null && level - levels[id] > 9 ? 1 : 0);

    assert.strictEqual(Situations.unfitSpot('low', 18), 1, 'a level-18 leader on a level-9 spot');
    assert.strictEqual(Situations.unfitSpot('fit', 18), 0, 'a spot within the band');
    assert.strictEqual(Situations.unfitSpot('unknown', 18), 0, 'a spot the table lacks');
    assert.strictEqual(Situations.unfitSpot(null, 18), 0);
    assert.strictEqual(Situations.outleveledSpot('low', 18), 0, 'not yet past the deep-blue gap: the old rule never woke it');

    const party = { partyId: 'p1', leaderId: 1, memberIds: [1, 2, 3], stats: {} };
    const roster = Situations.partySpotAnswer(party, { spotId: 'fit' }, 1000, { leaderLevel: 18 }).roster;
    // A held answer taken on a level-9 spot by a level-18 leader (or one saved before this rule).
    const held = { spotId: 'low', roster, deaths: 0, outleveled: 0 };
    assert.ok(Situations.detectParty(party, held, { leaderLevel: 18 }).includes('spot_outleveled'), 'the party re-decides');
    const answered = Situations.partySpotAnswer(party, { spotId: 'low' }, 2000, { leaderLevel: 18 });
    assert.strictEqual(answered.unfit, 1, 'an answer that keeps the spot (a committed goal) records it');
    assert.deepStrictEqual(Situations.detectParty(party, answered, { leaderLevel: 18 }), [], 'and is not woken again');
    const fit = Situations.partySpotAnswer(party, { spotId: 'fit' }, 3000, { leaderLevel: 18 });
    assert.deepStrictEqual(Situations.detectParty(party, fit, { leaderLevel: 18 }), [], 'a fitting spot stays');
    assert.ok(Situations.detectParty(party, fit, { leaderLevel: 23 }).includes('spot_outleveled'), 'until the leader outgrows it');
    // A party that settled on easy ground under the old rule (its answer has no unfitRule, and
    // it was already unfit then) is woken once; an answer under the new rule is not woken again.
    const old = { ...Situations.partySpotAnswer(party, { spotId: 'low' }, 4000, { leaderLevel: 18 }) };
    delete old.unfitRule;
    assert.strictEqual(old.unfit, 1, 'the old answer was unfit when taken');
    assert.ok(Situations.detectParty(party, old, { leaderLevel: 18 }).includes('spot_outleveled'), 'an old easy-ground answer is woken');
    const renewed = Situations.partySpotAnswer(party, { spotId: 'low' }, 5000, { leaderLevel: 18 });
    assert.deepStrictEqual(Situations.detectParty(party, renewed, { leaderLevel: 18 }), [], 'once: the renewed answer is not');
    // The party's search answer must stand for the party (BotRoute partyGate): the leveling search
    // keeps a current spot whose monsters only overlap the party's band, so its unfit answer is
    // excluded and the search asked again; a fitting one is taken, else the first answer stands.
    const Route = require('../src/GameServer/Bot/Population/BotRoute');
    const Profiles = invoke('GameServer/Bot/Population/SpotProfiles');
    const Spots = invoke('GameServer/Bot/AI/SpotService');
    const realFind = Profiles.findForState, realSuitable = Spots.isSuitable, realStanding = Spots.standingSpot;
    try {
        Spots.isSuitable = () => true;
        Spots.standingSpot = () => null;
        const catalogue = [{ id: 'low' }, { id: 'fit' }, { id: 'low2' }];
        const answers = order => { const asked = []; Profiles.findForState = (state, options) => {
            asked.push([...(options.excludedSpotIds || [])].sort().join(','));
            return catalogue.find(spot => spot.id === order.find(id => !(options.excludedSpotIds || new Set()).has(id))) || null;
        }; return asked; };
        const leader = { characterId: 1, level: 18, phase: 'cold', activity: 'grouped', stats: {} };
        const members = [leader, { characterId: 2, level: 18, phase: 'cold', activity: 'grouped', stats: {} }];
        const frame = () => ({ partyRoute: true, excludedSpotIds: new Set(), role: 'dps', options: {}, solo: () => ({}) });
        const party = { partyId: 'p2', leaderId: 1, memberIds: [1, 2], spotId: 'low', stats: {} };
        let asked = answers(['low', 'low2', 'fit']);
        assert.strictEqual(Route.choose(leader, null, party, members, { spots: catalogue, timestamp: 1000, frame: frame() }).spotId, 'fit',
            'past two unfit answers the party takes fitting ground');
        assert.deepStrictEqual(asked, ['', 'low', 'low,low2'], 'each unfit answer excluded in turn');
        asked = answers(['low', 'low2']);
        assert.strictEqual(Route.choose(leader, null, party, members, { spots: catalogue, timestamp: 1000, frame: frame() }).spotId, 'low',
            'no fitting ground anywhere: the first answer stands');
        answers(['fit']);
        assert.strictEqual(Route.choose(leader, null, party, members, { spots: catalogue, timestamp: 1000, frame: frame() }).spotId, 'fit',
            'a fitting first answer is taken as it is');
    } finally { Profiles.findForState = realFind; Spots.isSuitable = realSuitable; Spots.standingSpot = realStanding; }
} finally {
    SpotTable.spotLevel = saved.spotLevel; SpotTable.outleveled = saved.outleveled;
}

console.log('Living party spot checks passed');
