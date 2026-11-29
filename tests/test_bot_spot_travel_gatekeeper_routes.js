'use strict';
// Living Bots: a live bot travels to its spot as a C4 player does (owner, 2026-11-29: killed
// party bots at Langk Lizardman Dwelling were back beside him seconds after their town
// restart, teleported onto the spot). The town gatekeeper sends it to one of its own
// destinations (the nearest to the spot by time, GatekeeperLanding) or a town on the way,
// and it runs the rest; a Scroll of Escape lands in town, never on the spot.
const assert = require('assert');

require('../src/Global');

const BotSpotTravel = invoke('GameServer/Bot/AI/BotSpotTravel');
const GatekeeperLanding = invoke('GameServer/Bot/Travel/GatekeeperLanding');
const Gatekeepers = require('../src/GameServer/World/C4GatekeeperTeleports');
const TownRespawn = require('../src/GameServer/World/TownRespawn');
const TownNpcApproach = invoke('GameServer/Bot/AI/TownNpcApproach');
const SpotService = invoke('GameServer/Bot/AI/SpotService');
const BotEventJournal = invoke('GameServer/Bot/AI/BotEventJournal');
const DataCache = invoke('GameServer/DataCache');
const Response = invoke('GameServer/Network/Response');
const Metrics = invoke('GameServer/Bot/Population/PopulationMetrics');
const Status = invoke('GameServer/Bot/Population/PopulationStatus');

const GLUDIN_GK = { npcSelfId: 7320, locX: -80752, locY: 149776, locZ: -3044 };
const langk = Gatekeepers.destination(7320, 92);
const spot = { id: 'langk_test', name: 'Langk Lizardman Dwelling', center: { locX: langk.locX + 1500, locY: langk.locY + 800, locZ: langk.locZ } };
const near = (a, b, d = 1) => Math.hypot(a.locX - b.locX, a.locY - b.locY) <= d;

// ---------- the plan, on real C4 data ----------
{
    const plan = GatekeeperLanding.plan(GLUDIN_GK, spot.center);
    assert.strictEqual(plan.walk, false, 'Gludin to Langk: by the gatekeeper');
    assert.strictEqual(plan.final, true, 'one hop, then on foot');
    assert(near(plan.landing, langk), 'to the Langk Lizardman Dwelling destination, not onto the spot');
    assert(!near(plan.landing, spot.center, 1000), 'the landing is not the spot');

    const giran = TownRespawn.towns.giran_town;
    const far = GatekeeperLanding.plan({ npcSelfId: 7080, locX: giran.locX, locY: giran.locY, locZ: giran.locZ }, spot.center);
    assert.strictEqual(far.final, false, 'Giran to Langk: a town on the way first');
    assert(Gatekeepers.lists[7080].some(([id]) => near(Gatekeepers.destination(7080, id), far.landing)),
        'the first hop is one of the Giran gatekeeper\'s own destinations');

    const out = { locX: GLUDIN_GK.locX + 3000, locY: GLUDIN_GK.locY, locZ: GLUDIN_GK.locZ };
    assert.strictEqual(GatekeeperLanding.plan(GLUDIN_GK, out).walk, true, 'a spot just outside town is run to');
}

const originalSetTimeout = global.setTimeout;
const originalFindById = SpotService.findById;
const originalAssignSpot = SpotService.assignSpot;
const originalRecord = BotEventJournal.record;
const originalNpcs = DataCache.npcs;
const originalNpcSpawns = DataCache.npcSpawns;
const originalCharInfo = Response.charInfo;
const originalRelation = Response.relationChanged;

function botAt(loc) {
    let casts = false;
    return {
        loc,
        moves: [],
        backpack: { fetchItemFromSelfId: () => ({ fetchId: () => 1, fetchAmount: () => 5 }), deleteItem() {} },
        fetchId: () => 2000600,
        fetchLocX: () => loc.locX, fetchLocY: () => loc.locY, fetchLocZ: () => loc.locZ,
        fetchHp: () => 100, fetchMaxHp: () => 100, fetchMp: () => 100, fetchMaxMp: () => 100,
        fetchName: () => 'Runner',
        fetchKarma: () => 0,
        isDead: () => false,
        clearDestId() {},
        automation: { abortAll() {} },
        moveTo(data) { this.moves.push(data); },
        state: { fetchHits: () => false, fetchCasts: () => casts, setCasts(value) { casts = value; } }
    };
}
const sessionOf = (actor) => ({ actor, plan: 'hunting', dataSendToMeAndOthers() {}, dataSendToOthers() {} });
const moveTo = (bot, to) => Object.assign(bot.loc, { locX: to.locX, locY: to.locY, locZ: to.locZ });

try {
    const timers = [];
    global.setTimeout = (fn, delay) => { timers.push({ fn, delay }); return 0; };
    Response.charInfo = () => Buffer.from('char-info');
    Response.relationChanged = () => Buffer.from('relation');
    SpotService.findById = (id) => (id === spot.id ? spot : null);
    SpotService.assignSpot = (session, assigned) => { session.currentSpot = assigned; return assigned; };
    BotEventJournal.record = () => Promise.resolve();
    DataCache.npcs = [{ selfId: 7320, template: { kind: 'Teleporter', name: 'Richlin', title: 'Gatekeeper' } }];
    DataCache.npcSpawns = [{ spawns: [{ selfId: 7320, name: 'Richlin', coords: [{ locX: GLUDIN_GK.locX, locY: GLUDIN_GK.locY, locZ: GLUDIN_GK.locZ, head: 20480 }] }] }];

    // ---------- in Gludin: the gatekeeper to Langk, then the run ----------
    const bot = botAt({ locX: GLUDIN_GK.locX + 400, locY: GLUDIN_GK.locY + 200, locZ: GLUDIN_GK.locZ });
    const session = sessionOf(bot);
    assert.strictEqual(BotSpotTravel.start(session, bot, spot), true, 'a bot in Gludin sets out');
    const trip = session.spotRelocation;
    assert.strictEqual(trip?.method, 'town_gatekeeper', 'by its gatekeeper');
    assert(near(trip.landing, langk), 'bound for the gatekeeper\'s Langk destination');
    const points = TownNpcApproach.pointsFor(trip.gatekeeper);
    moveTo(bot, points.staging);
    BotSpotTravel.tick(session, bot);
    moveTo(bot, session.townNpcApproach.destination);
    BotSpotTravel.tick(session, bot);
    session.spotRelocation.interactionReadyAt = Date.now() - 1;
    BotSpotTravel.tick(session, bot);
    assert.strictEqual(session.spotRelocation?.arrivalPending, true, 'it talks to the gatekeeper and is sent');
    assert.strictEqual(session.currentSpot, undefined, 'no spot yet: it is not there');
    moveTo(bot, langk);
    timers.at(-1).fn();
    assert.strictEqual(session.spotRelocation?.method, 'spot_run', 'from the landing it runs');
    assert(near(bot.moves.at(-1).to, spot.center), 'to the spot');
    assert(session.spotRelocation.timeoutMs > 60000, 'its time grows with the way');
    moveTo(bot, { locX: spot.center.locX - 100, locY: spot.center.locY, locZ: spot.center.locZ });
    const arrivals = Metrics.counters.spotRunArrivals;
    BotSpotTravel.tick(session, bot);
    assert.strictEqual(Metrics.counters.spotRunArrivals, arrivals + 1, 'the arrival is counted (spotRuns=)');
    assert.strictEqual(session.spotRelocation, undefined, 'the run ends at the spot');
    assert.strictEqual(session.currentSpot?.id, spot.id, 'and the spot is its now');
    assert.strictEqual(session.lastSpotRelocation?.method, 'spot_run');

    // ---------- a spot just outside town: run from town, no gatekeeper ----------
    const out = { id: 'langk_test', name: 'Outside', center: { locX: GLUDIN_GK.locX + 3000, locY: GLUDIN_GK.locY, locZ: GLUDIN_GK.locZ } };
    SpotService.findById = (id) => (id === out.id ? out : null);
    const walker = botAt({ locX: GLUDIN_GK.locX + 400, locY: GLUDIN_GK.locY + 200, locZ: GLUDIN_GK.locZ });
    const walkerSession = sessionOf(walker);
    assert.strictEqual(BotSpotTravel.start(walkerSession, walker, out), true);
    assert.strictEqual(walkerSession.spotRelocation?.method, 'spot_run', 'a near spot is run to from town');
    assert.strictEqual(walker.state.fetchCasts(), false, 'no scroll');
    SpotService.findById = (id) => (id === spot.id ? spot : null);

    // ---------- in the field near the spot: a run ----------
    const fielder = botAt({ locX: langk.locX - 3000, locY: langk.locY, locZ: langk.locZ });
    const fieldSession = sessionOf(fielder);
    assert.strictEqual(BotSpotTravel.start(fieldSession, fielder, spot), true);
    assert.strictEqual(fieldSession.spotRelocation?.method, 'spot_run', 'a spot within walking distance is run to');
    assert.strictEqual(fielder.state.fetchCasts(), false, 'no Scroll of Escape');
    // A run that cannot finish in its time takes the old transfer, so no bot stands on the road for good.
    fieldSession.spotRelocation.startedAt = Date.now() - fieldSession.spotRelocation.timeoutMs - 1;
    fieldSession.spotRelocation.lastCommandAt = 0;
    const fallbacks = Metrics.counters.spotRunFallbacks;
    BotSpotTravel.tick(fieldSession, fielder);
    assert.strictEqual(fieldSession.spotRelocation?.arrivalPending, true, 'out of time: transferred');
    assert.strictEqual(fieldSession.currentSpot?.id, spot.id);
    assert.strictEqual(Metrics.counters.spotRunFallbacks, fallbacks + 1, 'and counted');
    assert(/ spotRuns=\d+\/\d+ /.test(Status.goalText({}, {})), 'the summary line shows the runs and their fallbacks');

    // ---------- in the field far away: the scroll lands in town ----------
    const dion = TownRespawn.towns.dion_town;
    const farBot = botAt({ locX: dion.locX + 9000, locY: dion.locY + 9000, locZ: dion.locZ });
    const farSession = sessionOf(farBot);
    const base = timers.length;
    assert.strictEqual(BotSpotTravel.start(farSession, farBot, spot), true);
    assert.strictEqual(farBot.state.fetchCasts(), true, 'a far spot: Scroll of Escape');
    assert.strictEqual(timers[base].delay, BotSpotTravel.SOE_CAST_MS);
    timers[base].fn();
    assert.strictEqual(farSession.spotRelocation?.arrivalPending, true, 'the scroll completes');
    assert.strictEqual(farSession.currentSpot, undefined, 'in town, not on the spot');
    // In Gludin (the stub world's one gatekeeper), the trip goes on from its gatekeeper.
    moveTo(farBot, { locX: GLUDIN_GK.locX + 400, locY: GLUDIN_GK.locY + 200, locZ: GLUDIN_GK.locZ });
    timers.at(-1).fn();
    assert.strictEqual(farSession.spotRelocation?.method, 'town_gatekeeper', 'and goes on by the town gatekeeper');
    assert(near(farSession.spotRelocation.landing, langk), 'to the Langk destination');

    console.log('PASS bot spot travel by gatekeeper routes: real destinations, then on foot; the scroll lands in town');
} finally {
    global.setTimeout = originalSetTimeout;
    SpotService.findById = originalFindById;
    SpotService.assignSpot = originalAssignSpot;
    BotEventJournal.record = originalRecord;
    DataCache.npcs = originalNpcs;
    DataCache.npcSpawns = originalNpcSpawns;
    Response.charInfo = originalCharInfo;
    Response.relationChanged = originalRelation;
}
