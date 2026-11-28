'use strict';
// Living Bots: a roster refused on its asker's ground is judged once more on the strongest
// ground a party of its level takes (PartyRequestPlanner.higherGround), and forms there when
// its members accept it; with no stronger ground it forms nowhere, as before.
const assert = require('node:assert/strict');
require('../src/Global');
invoke('GameServer/DataCache').init();
const Population = invoke('GameServer/Bot/Population/PopulationService');
const Coordinator = invoke('GameServer/Bot/Population/ColdSimulationCoordinator');
const Config = invoke('GameServer/Bot/Population/PopulationConfig');
const Database = invoke('Database');
const Life = invoke('GameServer/Bot/Population/BotLifeState');
const Parties = invoke('GameServer/Bot/Population/BackgroundPartyState');
const Profiles = invoke('GameServer/Bot/Population/SpotProfiles');
const Metrics = invoke('GameServer/Bot/Population/PopulationMetrics');
const Persona = invoke('GameServer/Bot/Population/PersonaPartyPolicy');
const Request = require('../src/GameServer/Bot/Population/PartyRequestPlanner');
const Calculation = require('../src/GameServer/Bot/Population/PartyGoalCalculation');
const restore = [];
function stub(target, name, value) {
    const old = target[name]; restore.push(() => { target[name] = old; }); target[name] = value;
}
const timestamp = Date.now();
const asker = (characterId) => ({ characterId, name: `Stronger${characterId}`, level: 30, phase: 'cold', activity: 'hunting',
    updatedAt: timestamp, spotId: 'low', party: { partyId: null, role: 'dps', leaderId: null }, inventory: {}, adena: 10000,
    stats: { classId: 0, role: 'dps', partyRequest: { status: 'open', priority: 'preferred', reason: 'party_progress',
        requestedAt: timestamp - 1000, spotId: 'low', objectiveKey: 'spot:low' } },
    vitals: { hp: 100, maxHp: 100, mp: 100, maxMp: 100 }, timing: {}, simulation: { revision: 2 } });
const spots = { low: { id: 'low', name: 'Low', center: { locX: 1, locY: 1, locZ: 1 } },
    high: { id: 'high', name: 'High', center: { locX: 2, locY: 2, locZ: 2 } } };

(async () => {
    let members = [asker(951), asker(952)];
    stub(Config, 'enabled', true); stub(Config, 'backgroundPartyEnabled', true);
    stub(Config, 'partyMinSize', 2); stub(Config, 'partyMaxSize', 5); stub(Config, 'maxPlayingPopulation', 40);
    stub(Population, 'playerActivityProfile', () => ({ protected: true }));
    stub(Population, 'realPlayerSessions', () => []);
    stub(Database, 'isReady', () => false); stub(Database, 'stats', () => ({ pending: 0 }));
    stub(Metrics, 'currentEventLoopLag', () => 0);
    stub(Coordinator, 'snapshot', () => ({ ready: true, snapshotsLoaded: true, queue: {} }));
    stub(Life, 'cachedState', id => members.find(member => member.characterId === Number(id)));
    stub(Parties, 'admitted', () => []); stub(Parties, 'counts', () => ({ active: 0 }));
    stub(Profiles, 'findById', id => spots[id] || null);
    stub(Persona, 'backgroundIntent', () => ({ accept: true }));
    const saved = [];
    stub(Database, 'commitBackgroundPartyMembership', async ({ party }) => { saved.push(party); return { ok: true, partyRow: party, lifeRows: [] }; });
    stub(Life, 'assignParty', async member => member);
    stub(Life, 'deferUnformablePartyRequests', async () => 0);
    // The worker's forming verdict: the roster pays on the stronger ground only.
    const asked = [];
    stub(Coordinator, 'requestPartyGoals', async (party, selected) => {
        // A formed party's own goal review: its objective stands.
        if (!party.stats?.forming) return { ok: true, sources: Calculation.sources(selected),
            joint: { objective: party.stats?.objective, memberGoals: [] } };
        const at = party.stats.forming.requested?.spotId;
        asked.push(at);
        return { ok: true, sources: Calculation.sources(selected),
            joint: { formingAccepted: at === 'high' ? selected.map(member => member.characterId) : [] } };
    });
    stub(Request, 'higherGround', () => 'high');
    Population.partyFormationRunning = false;
    const formed = await Population.formBackgroundParties(members);
    assert.equal(formed.length, 1, `a party forms (verdicts asked at ${asked.join(',')})`);
    assert.deepEqual(asked, ['low', 'high'], 'refused on its asker ground, judged again on stronger ground');
    assert.equal(saved[0].spotId, 'high', 'it hunts the stronger ground');
    const stats = JSON.parse(saved[0].statsJson);
    assert.equal(stats.objective.spotId, 'high', 'that ground is its objective');
    assert.equal(stats.objective.reason, 'party_progress', 'the asker objective otherwise stands');

    // No stronger ground: refused, nothing formed.
    members = [asker(961), asker(962)];
    asked.length = 0; saved.length = 0;
    Request.higherGround = () => null;
    Population.partyFormationRunning = false;
    assert.deepEqual(await Population.formBackgroundParties(members), [], 'no stronger ground: no party');
    assert.deepEqual(asked, ['low']);
    // Switched off: not judged again.
    members = [asker(971), asker(972)];
    asked.length = 0;
    Request.higherGround = () => 'high';
    Config.partyStrongerGround = false;
    Population.partyFormationRunning = false;
    assert.deepEqual(await Population.formBackgroundParties(members), []);
    assert.deepEqual(asked, ['low'], 'switched off: one verdict');
    Config.partyStrongerGround = true;
    console.log('Living party stronger ground checks passed');
})().catch(error => { console.error(error); process.exitCode = 1; })
    .finally(() => { while (restore.length) restore.pop()(); });
