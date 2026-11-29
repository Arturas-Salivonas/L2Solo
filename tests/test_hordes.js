'use strict';
// Hordes of Aden (src/GameServer/Events/Hordes): a run's waves, relics, Seal Stones, level-up
// picks, boss, death with no EXP lost, and the cleanup that leaves nothing behind; only a player
// starts one, [Hordes] enabled = false turns it off, run monsters end at their corpse (eventSpawn: NpcDied, RemoveNpc).
// The engine's spawn, damage, teleport and revive are stubbed: this checks the event's own rules.
const assert = require('node:assert/strict');
require('../src/Global');
global.options.default.Hordes = {};

const Hordes = invoke('GameServer/Events/Hordes/Hordes');
const Relics = invoke('GameServer/Events/Hordes/HordesRelics');
const Arena = invoke('GameServer/Events/Hordes/HordesArena');
const World = invoke('GameServer/World/World');
const Response = invoke('GameServer/Network/Response');
const Data = invoke('GameServer/DataCache');
const Generics = invoke(path.actor);
const NpcGenerics = invoke(path.npc);
const Admin = invoke('GameServer/World/Generics/NpcBypasses/AdminFullBuff');
Data.init();

const saved = [];
const replace = (object, key, value) => { const old = object[key]; saved.push(() => { object[key] = old; }); object[key] = value; };
let clock = 1_000_000;
replace(Date, 'now', () => clock);
replace(global, 'setInterval', () => ({ unref() {} }));
replace(global, 'clearInterval', () => {});
for (const name of ['userInfo', 'magicSkillLaunched']) replace(Response, name, () => Buffer.from([0]));
const casts = [];
replace(Response, 'skillStarted', (caster, targetId, skill) => { casts.push({ caster, targetId, skillId: skill.fetchSelfId() }); return Buffer.from([0]); });
replace(Admin, 'refreshActor', () => {});

// ---------- engine stubs ----------
const spawned = [], despawned = [], teleports = [], revives = [], hits = [];
let nextId = 700000;
replace(World, 'spawnQuestNpc', (options) => {
    // A template HP multiplier of 0.5 under a 2000 base, as the real ones carry: 1000 effective.
    let hp = 1000, dead = false;
    const npc = { options, model: { exp: 5, sp: 5, maxHp: 2000 }, fetchId: () => npc.id, id: ++nextId,
        fetchLocX: () => options.locX, fetchLocY: () => options.locY, fetchLocZ: () => options.locZ,
        fetchMaxHp: () => Math.round(npc.model.maxHp * 0.5), setMaxHp(v) { npc.model.maxHp = v; }, setHp(v) { hp = v; }, fetchHp: () => hp,
        isDead: () => dead, kill() { dead = true; }, hate: 0, addDamageHate() { this.hate += 1; }, setStateRun() {} };
    npc.damage = (amount) => { hp -= amount; if (hp <= 0) dead = true; };
    spawned.push(npc);
    return npc;
});
replace(World, 'despawnQuestNpc', (npc) => { despawned.push(npc); return true; });
replace(World, 'isBotSession', (session) => String(session.accountId || '').startsWith('bot_'));
const ground = { spawns: [], nextId: 5000000 };
replace(World, 'items', ground);
replace(World, 'spawnItem', (session, selfId, amount, coords, onSpawn) => {
    const item = { id: ground.nextId++, selfId, fetchId() { return this.id; }, fetchSelfId: () => selfId,
        fetchLocX: () => coords.locX, fetchLocY: () => coords.locY, fetchLocZ: () => coords.locZ };
    ground.spawns.push(item);
    onSpawn(item);
});
replace(NpcGenerics, 'receivedHit', (session, actor, npc, damage) => { hits.push(damage); npc.damage(damage); });
replace(Generics, 'teleportTo', (session, actor, to) => { teleports.push({ ...to }); actor.at = { ...to }; return true; });
replace(Generics, 'revive', (session, actor, options) => { revives.push(options); actor.dead = false; });

function player({ level = 40, bot = false } = {}) {
    const actor = {
        effects: {}, activeBuffs: {}, at: { locX: 83400, locY: 147943, locZ: -3404 }, dead: false, title: 'Mine', hp: 500,
        fetchId: () => 268480050, fetchName: () => 'Runner', fetchLevel: () => level,
        fetchLocX() { return this.at.locX; }, fetchLocY() { return this.at.locY; }, fetchLocZ() { return this.at.locZ; },
        fetchTitle() { return this.title; }, setTitle(value) { this.title = value; },
        fetchHp() { return this.hp; }, fetchMaxHp: () => 1000, setHp(value) { this.hp = value; },
        isDead() { return this.dead; }, fetchKarma: () => 0, fetchPrivateStoreType: () => 0,
        fillupVitals() { this.hp = 1000; }, statusUpdateVitals() {},
        state: { fetchCombats: () => false, fetchCasts: () => false }
    };
    const session = { actor, accountId: bot ? 'bot_7' : 'player', testSocket: true, sent: [], dataSendToMe(packet) { this.sent.push(packet); } };
    actor.session = session;
    return session;
}
const lastHtml = (session) => session.sent.filter((packet) => packet[0] === 0x0f).map((packet) => packet.subarray(5).toString('utf16le')).at(-1) || '';
const ticks = (seconds) => { for (let i = 0; i < seconds * 4; i++) { clock += 250; Hordes._tick(); } };

try {
    // ---------- the monster pool ----------
    const pool = Hordes.monsterPool();
    const rowOf = (id) => Data.npcs.find((row) => row.selfId === id);
    assert(pool.every((m) => !String(rowOf(m.selfId)?.template?.title || '').trim()), 'no titled template (Quest Monster) in a wave');
    assert(pool.every((m) => !/zaken|antharas|valakas|baium/i.test(rowOf(m.selfId)?.template?.name || '')), 'no grand boss lair guard');
    assert(pool.length > 300, `field monsters that move (${pool.length})`);
    assert(pool.every((m) => m.level >= 1), 'with levels');
    assert(Math.abs(Hordes.pickMonster(40).level - 40) <= 1, 'a monster of about the asked level');
    assert.equal(Relics.offer({}, Math.random, (relic) => !relic.passive).length, 3, 'three relics on offer');

    // ---------- refusals ----------
    assert.equal(Hordes.start(player({ bot: true })), 'Only a player can start a run.');
    global.options.default.Hordes = { enabled: 'false' };
    assert.equal(Hordes.start(player()), 'Hordes of Aden is off on this server.');
    global.options.default.Hordes = {};

    // ---------- a run ----------
    const session = player();
    const origin = { ...session.actor.at };
    assert.equal(Hordes.start(session), 'The horde is coming.');
    assert.deepEqual(teleports.at(-1), { ...Arena.CENTER }, 'to the Coliseum');
    assert.equal(Hordes.start(player()), 'The Coliseum is taken.', 'one run at a time');
    assert.equal(Hordes._state().offer, null, 'no pick while the teleport loads');
    ticks(2);
    assert.equal(spawned.length, 0, 'nothing in the grace after the teleport');
    ticks(1.25);
    const first = Hordes._state().offer;
    assert.equal(first?.length, 3, 'then a first pick of three');
    assert(first.every((id) => !Relics.BY_ID.get(id).passive), 'all of them weapons');
    assert.match(lastHtml(session), /Pick your weapon/);
    Hordes.bypass(session, ['pick', first[0]]);
    const weapon = Object.keys(Hordes._state().relics)[0];
    assert.equal(weapon, first[0], 'the weapon picked');
    const cubicId = Relics.BY_ID.get(weapon).cubic;
    assert(session.actor.cubics?.has(cubicId), 'its cubic floats over you');
    session.actor.cubics.set(99, { id: 99, own: true });
    assert(spawned.length > 0, 'the first wave');
    const mob = spawned[0];
    assert.equal(mob.options.questId, -1, 'no quest counts a run kill');
    assert.deepEqual([mob.model.exp, mob.model.sp, mob.eventSpawn], [0, 0, true], 'an event spawn: no XP, SP, drops or credit');
    assert(mob.hate > 0, 'it comes for you');
    assert(spawned.every((npc) => Arena.isInside(npc.fetchLocX(), npc.fetchLocY(), npc.fetchLocZ())), 'inside the Coliseum');

    // A monster next to you: the weapon hits it, it dies, its Seal Stone flies to you.
    const near = spawned[0];
    near.options.locX = Arena.CENTER.locX + 60; near.options.locY = Arena.CENTER.locY;
    const before = hits.length;
    Hordes._state().nextFire[weapon] = 0;
    ticks(0.25);
    assert(hits.length > before, `${weapon} fires on its own`);
    const cast = casts.at(-1);
    assert(cast.caster === session.actor && cast.skillId === Relics.BY_ID.get(weapon).skill,
        'drawn as its cubic skill cast from you (the client shows the cubic firing)');
    near.kill();
    ticks(0.25);
    assert.equal(Hordes._state().kills, 1, 'a kill counted');
    ticks(0.5);
    assert.equal(ground.spawns.length, 0, 'its Seal Stone flew to you (no bag, off the ground)');
    assert(Hordes._state().xp > 0 || Hordes._state().level > 1, 'run XP');

    // Enough Seal Stones for a level: a pick of three.
    Hordes._state().xp += 50;
    ticks(0.25);
    assert(Hordes._state().level > 1 && Hordes._state().offer?.length === 3, 'a level up offers three');
    const choice = Hordes._state().offer[0];
    Hordes.bypass(session, ['pick', choice]);
    assert(Hordes._state().relics[choice] >= 1, 'the pick is taken');

    // The waves grow, an elite and the boss come.
    ticks(60 * 5);
    const state = Hordes._state();
    assert(state.bossDone, 'the boss came at minute 5');
    assert(spawned.some((npc) => npc.fetchMaxHp() === 25000), 'the boss: 25 times the HP');
    assert(spawned.some((npc) => npc.fetchMaxHp() === 4000), 'an elite: 4 times');
    assert(state.mobs.size <= 60, 'never more than 60 alive');
    assert.match(session.actor.title, /^\d\d:\d\d L\d+ K\d+$/, 'your title is the run clock');

    // ---------- death ends it: no EXP lost, nothing left behind ----------
    const alive = [...state.mobs.values()].length;
    session.actor.dead = true;
    ticks(0.25);
    assert.equal(Hordes._state(), null, 'the run is over');
    assert.equal(revives.at(-1)?.restoreExpPercent, 100, 'revived with all EXP back');
    assert.deepEqual(teleports.at(-1), origin, 'back where you started');
    assert.equal(session.actor.title, 'Mine', 'your title back');
    assert.deepEqual([...session.actor.cubics.keys()], [99], 'the run cubics gone, a cubic of your own kept');
    assert(despawned.length >= alive, 'every live run monster removed');
    assert.equal(ground.spawns.length, 0, 'no Seal Stone left on the ground');
    assert.match(lastHtml(session), /The horde got you/);
    assert(Hordes._best().time >= 5 * 60000, 'the best run is kept');

    // ---------- ".hordes" through the real chat path (Speak.consume) ----------
    const fresh = player();
    let spoken = false;
    fresh.dataSendToMeAndOthers = () => { spoken = true; };
    invoke('GameServer/Network/Request/Speak').consume(fresh, { kind: 0, text: '.hordes' });
    assert.match(lastHtml(fresh), /Start a run/, '.hordes opens the event');
    assert.equal(spoken, false, 'and is not said aloud');

    // ---------- RemoveNpc: an event spawn drops nothing, any other monster still does ----------
    const RemoveNpc = invoke('GameServer/World/Generics/RemoveNpc');
    replace(invoke('GameServer/World/Generics/NpcDecay'), 'schedule', () => {});
    replace(invoke('GameServer/World/Generics/SpawnNpcs'), 'clearQuestSpawn', () => {});
    replace(invoke('GameServer/Npc/SpoilSweep'), 'corpseTime', () => 0);
    let dropped = 0;
    const fakeWorld = { npc: { spawns: [] }, npcRewards() { dropped += 1; } };
    const corpse = (eventSpawn) => ({ eventSpawn, fetchId: () => 1, spawnDefinition: null });
    RemoveNpc.call(fakeWorld, null, corpse(true));
    assert.equal(dropped, 0, 'eventSpawn: no drop roll');
    RemoveNpc.call(fakeWorld, null, corpse(undefined));
    assert.equal(dropped, 1, 'any other monster still drops');

    // ---------- NpcDied: an event spawn ends at its corpse, before any reward ----------
    const NpcDied = invoke('GameServer/Actor/Generics/NpcDied');
    let removed = 0;
    replace(World, 'removeNpc', () => { removed += 1; });
    const killer = { automation: { abortAll() {} }, isDead() { throw new Error('the reward path ran'); } };
    const eventMob = { eventSpawn: true, fetchIsPet: () => false, fetchIsSummon: () => false };
    NpcDied({ dataSendToMe() {} }, killer, eventMob);
    assert.equal(removed, 1, 'its corpse is handled as any');
    assert.throws(() => NpcDied({ dataSendToMe() {} }, killer, { ...eventMob, eventSpawn: undefined }), /reward path ran/,
        'any other monster goes on to its rewards');
    console.log('PASS hordes: waves, relics, Seal Stones, picks, boss, death with no EXP lost, cleanup, only players, off switch');
} finally {
    Hordes._reset();
    saved.reverse().forEach((restore) => restore());
}
