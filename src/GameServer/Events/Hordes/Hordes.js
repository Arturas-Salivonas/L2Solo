'use strict';

// Hordes of Aden (fork-only, branch feat/hordes): a survivors-style run for the real player.
//
// ".hordes" in chat opens it. Start: you go to the Coliseum (HordesArena), monsters of about
// your level come at you in growing waves from every side, a tougher elite every 75 seconds and
// a boss at minute 5; survive 10 minutes (HordesConfig). Kills drop Seal Stones that fly to you:
// green 1 XP, blue 3, red 10 (elites and the boss). Each run level (not your character's) offers
// 3 relics to pick 1 (HordesRelics): attack relics fire on their own from you, passive ones
// change you or the run. Death or the clock ends the run: you are back where you started, with
// the buffs you came with and no EXP lost.
//
// It touches nothing else: run monsters give no XP, SP, drops or quest credit; Seal Stones never
// reach a bag (the server collects them); your own buffs, title and place come back; bots can't
// start a run. One run at a time (one Coliseum). Off: [Hordes] enabled = false. Gone: delete this
// folder and World/Generics/NpcBypasses/Hordes.js (the ".hordes" line in Speak.js loads it only
// when present).

const { config } = require('./HordesConfig');
const Arena = require('./HordesArena');
const Relics = require('./HordesRelics');

const TICK_MS = 250;
const GRACE_MS = 3000;              // after the teleport, before the first wave
const MAX_ALIVE = 60;
const ELITE_EVERY_MS = 75000;
const ELITE_HP = 4;
const BOSS_HP = 25;
const ORB_LIFE_MS = 90000;
const OUTSIDE_MS = 3000;            // off the Coliseum floor this long ends the run
const NO_QUEST = -1;                // questSpawn.questId no quest has: no quest counts a run kill
const ORBS = Object.freeze({ green: { selfId: 6361, xp: 1 }, blue: { selfId: 6360, xp: 3 }, red: { selfId: 6362, xp: 10 } });
// Monsters that never move or are no fight (chests, trees, statues), and the grand bosses' lair
// guards: never in a wave. A titled template is never one either (45 of the 58 are "Quest Monster").
const STILL = /chest|tree|statue|totem|pillar|gate|door|cube|crystal|egg|nest|altar|tomb|coffin|stone of/i;
const LAIR = /zaken|antharas|valakas|baium|orfen|queen ant|core\b|frintezza/i;

let run = null;
let best = null;
let pool = null;

const World = () => invoke('GameServer/World/World');
const Response = () => invoke('GameServer/Network/Response');
const Generics = () => invoke(path.actor);
const now = () => Date.now();
const loc = (creature) => ({ locX: creature.fetchLocX(), locY: creature.fetchLocY(), locZ: creature.fetchLocZ() });
const flat = (a, b) => Math.hypot(a.locX - b.locX, a.locY - b.locY);
const isDead = (npc) => !!(npc?.isDead?.() || npc?.state?.fetchDead?.());

function optional(name) {
    try { return invoke(name); } catch (error) {
        if (error?.code !== 'MODULE_NOT_FOUND') invoke('FailureLog')?.note?.('hordes.optional', error);
        return null;
    }
}

function say(session, text) {
    try { session.dataSendToMe?.(Response().systemMessage.text(text)); } catch { /* the session is gone */ }
}

// ---------- the monsters ----------

// Field monsters (ones the world spawns) that move and fight, by level.
function monsterPool() {
    if (pool) return pool;
    const Data = invoke('GameServer/DataCache');
    const spawned = new Set();
    for (const region of Data.npcSpawns || []) for (const row of region.spawns || [region]) spawned.add(Number(row.selfId));
    const seen = new Set();
    // A raid boss's own minions (data/Npcs/Minions/c4_raid_bosses.json) stay with their boss.
    const minions = new Set();
    try { for (const row of require('../../../../data/Npcs/Minions/c4_raid_bosses.json')) minions.add(Number(row.minionId)); } catch { /* none listed */ }
    pool = (Data.npcs || []).filter((row) => {
        if (seen.has(row.selfId)) return false;
        seen.add(row.selfId);
        const t = row.template || {};
        return t.kind === 'Monster' && !t.raidBoss && !row.raidBoss && Number(t.level) >= 1 && !String(t.title || '').trim()
            && Number(row.speed?.run) >= 80 && Number(row.vitals?.maxHp) > 0
            && spawned.has(Number(row.selfId)) && !STILL.test(String(t.name || '')) && !LAIR.test(String(t.name || ''))
            && !minions.has(Number(row.selfId));
    }).map((row) => ({ selfId: Number(row.selfId), level: Number(row.template.level) }));
    return pool;
}

function pickMonster(level, random = Math.random) {
    const all = monsterPool();
    for (let gap = 1; gap <= 20; gap++) {
        const near = all.filter((m) => Math.abs(m.level - level) <= gap);
        if (near.length) return near[Math.floor(random() * near.length)];
    }
    return all[Math.floor(random() * all.length)] || null;
}

function spawn(state, level, { elite = false, boss = false } = {}) {
    const template = pickMonster(level);
    if (!template) return null;
    const points = Arena.ring(loc(state.actor), 650, 1400);
    const at = points[Math.floor(Math.random() * points.length)];
    const npc = World().spawnQuestNpc({ selfId: template.selfId, locX: at.locX, locY: at.locY, locZ: at.locZ,
        head: Math.floor(Math.random() * 65536), ownerId: Number(state.actor.fetchId()), questId: NO_QUEST });
    if (!npc) return null;
    // A run monster gives nothing outside the run: eventSpawn stops its death at the corpse
    // (NpcDied: no XP, SP, quest or clan credit; RemoveNpc: no drops). No XP or SP in its model either.
    npc.eventSpawn = true;
    npc.model.exp = 0;
    npc.model.sp = 0;
    npc.hordesRun = state.id;
    const baseHp = Number(npc.fetchMaxHp()) || 1;
    if (elite || boss) {
        // The base under the template's own HP multiplier (a passive "weak/strong type"): scaled, it keeps it.
        npc.setMaxHp(Math.round(Number(npc.model.maxHp) * (boss ? BOSS_HP : ELITE_HP)));
        npc.setHp(npc.fetchMaxHp());
    }
    state.mobs.set(npc.fetchId(), { npc, baseHp, elite, boss });
    npc.setStateRun?.(true);
    npc.addDamageHate(state.session, state.actor, 0, 100);
    return npc;
}

const minuteOf = (state) => Math.max(0, (now() - state.fightFrom) / 60000);
const levelFor = (state, extra = 0) => Math.max(1, Math.min(85, Number(state.actor.fetchLevel()) - 3 + Math.floor(minuteOf(state) * 0.7) + extra));

function waves(state) {
    const minute = minuteOf(state);
    const alive = [...state.mobs.values()].filter((mob) => !isDead(mob.npc)).length;
    const target = Math.min(MAX_ALIVE, 8 + Math.floor(5 * minute));
    for (let i = 0; i < Math.min(3 + Math.floor(minute), target - alive); i++) spawn(state, levelFor(state));
    if (now() >= state.nextElite) {
        state.nextElite = now() + ELITE_EVERY_MS;
        if (spawn(state, levelFor(state, 3), { elite: true })) say(state.session, 'An elite joins the horde.');
    }
    if (!state.bossDone && minute >= config().bossAt) {
        state.bossDone = true;
        if (spawn(state, levelFor(state, 5), { boss: true })) say(state.session, 'The boss of the horde enters the Coliseum!');
    }
}

// Every 3 s each run monster is set on you again (a chase given up, a new hate list).
function keepChasing(state) {
    for (const mob of state.mobs.values()) {
        if (isDead(mob.npc)) continue;
        try { mob.npc.addDamageHate(state.session, state.actor, 0, 100); } catch { /* despawned */ }
    }
}

// ---------- relics ----------

const power = (state) => (state.relics.might ? Relics.at(Relics.BY_ID.get('might').power, state.relics.might) : 1);

// A cubic skill cast from you at the target: the client draws it flying from your cubic, and
// your character does not stop to cast (as CubicControl's own cubic attacks).
function visual(state, skillId, target) {
    const skill = { fetchSelfId: () => skillId, fetchLevel: () => 1, fetchCalculatedHitTime: () => 0, fetchReuseTime: () => 0 };
    try {
        state.session.dataSendToMe(Response().skillStarted(state.actor, target.fetchId(), skill));
        state.session.dataSendToMe(Response().magicSkillLaunched(state.actor, skill, [target]));
    } catch { /* a creature gone mid-draw */ }
}

// The relic's cubic floats over you for the run (actor.cubics, drawn by UserInfo/CharInfo).
// Only the cubic itself: no CubicControl timers, it fires when the run says. A cubic you
// already have stays yours.
function showCubic(state, relic) {
    if (!relic.cubic) return;
    const actor = state.actor;
    if (!(actor.cubics instanceof Map)) actor.cubics = new Map();
    if (actor.cubics.has(relic.cubic)) return;
    actor.cubics.set(relic.cubic, { id: relic.cubic, level: 1, power: 0, activationChance: 0, hordes: true });
    state.cubics.add(relic.cubic);
    try { state.session.dataSendToMe(Response().userInfo(actor)); } catch { /* the session is gone */ }
}

function hideCubics(state) {
    for (const id of state.cubics) if (state.actor.cubics?.get?.(id)?.hordes) state.actor.cubics.delete(id);
    state.cubics.clear();
}

// A hit is a share of the target's normal max HP (an elite's or the boss's base, not its boosted HP).
function hit(state, relic, level, mob) {
    if (isDead(mob.npc)) return;
    visual(state, relic.skill, mob.npc);
    const damage = Math.max(1, Math.round(Relics.at(relic.share, level) * power(state) * mob.baseHp));
    invoke(path.npc).receivedHit(state.session, state.actor, mob.npc, damage, { wakeSleep: true });
}

function fire(state, relic, level) {
    const here = loc(state.actor);
    const alive = [...state.mobs.values()].filter((mob) => !isDead(mob.npc));
    const byDistance = (from) => (a, b) => flat(loc(a.npc), from) - flat(loc(b.npc), from);
    if (relic.kind === 'ring') {
        for (const mob of alive) if (flat(loc(mob.npc), here) <= relic.radius) hit(state, relic, level, mob);
    } else if (relic.kind === 'nearest') {
        const near = alive.filter((mob) => flat(loc(mob.npc), here) <= relic.range).sort(byDistance(here));
        for (const mob of near.slice(0, Relics.at(relic.targets, level))) hit(state, relic, level, mob);
    } else if (relic.kind === 'chain') {
        let at = here;
        const left = alive.filter((mob) => flat(loc(mob.npc), here) <= relic.range);
        for (let i = 0; i < Relics.at(relic.targets, level) && left.length; i++) {
            left.sort(byDistance(at));
            if (i > 0 && flat(loc(left[0].npc), at) > 450) break;
            const next = left.shift();
            hit(state, relic, level, next);
            at = loc(next.npc);
        }
    } else if (relic.kind === 'pack') {
        const near = alive.filter((mob) => flat(loc(mob.npc), here) <= relic.range);
        let center = null, most = 0;
        for (const mob of near) {
            const count = near.filter((other) => flat(loc(other.npc), loc(mob.npc)) <= relic.radius).length;
            if (count > most) { most = count; center = mob; }
        }
        if (center) for (const mob of near) if (flat(loc(mob.npc), loc(center.npc)) <= relic.radius) hit(state, relic, level, mob);
    }
}

function relics(state) {
    for (const [id, level] of Object.entries(state.relics)) {
        const relic = Relics.BY_ID.get(id);
        if (!relic || relic.passive || now() < Number(state.nextFire[id] || 0)) continue;
        state.nextFire[id] = now() + Relics.at(relic.every, level) * 1000;
        fire(state, relic, level);
    }
}

function heal(state, share) {
    const actor = state.actor;
    if (actor.isDead?.()) return;
    const max = Number(actor.fetchMaxHp()) || 0;
    actor.setHp(Math.min(max, Number(actor.fetchHp()) + Math.round(max * share)));
    actor.statusUpdateVitals?.(actor);
}

// Wind Walk's run buff (Haste from level 3): real C4 buffs, taken off again when the run ends.
function applyBuff(state, entry) {
    if (!entry) return;
    const [selfId, level] = entry;
    const Admin = invoke('GameServer/World/Generics/NpcBypasses/AdminFullBuff');
    const EffectStore = invoke('GameServer/Effects/EffectStore');
    const skill = Admin.skillData(selfId, level);
    if (!skill) return;
    const expiresAt = now() + 60 * 60000;
    const effect = EffectStore.apply(state.actor, Admin.effectFromSkill(skill, expiresAt));
    if (!effect) return;
    state.actor.activeBuffs ||= {};
    state.actor.activeBuffs[effect.key] = expiresAt;
    invoke('GameServer/Effects/EffectTicker').scheduleExpiry?.(state.session, state.actor, effect);
    state.buffKeys.add(effect.key);
    Admin.refreshActor(state.session, state.actor);
}

function take(state, id) {
    const relic = Relics.BY_ID.get(id);
    if (!relic) return;
    const level = Math.min(Relics.MAX_LEVEL, Relics.level(state.relics, id) + 1);
    state.relics[id] = level;
    if (!relic.passive) state.nextFire[id] = 0;
    showCubic(state, relic);
    if (id === 'swift') {
        applyBuff(state, Relics.at(relic.buff, level));
        applyBuff(state, Relics.at(relic.haste, level));
    }
    say(state.session, `${relic.name} ${level}.`);
}

// ---------- Seal Stones ----------

function dropOrb(state, at, kind) {
    const orb = ORBS[kind];
    const offset = () => Math.round((Math.random() - 0.5) * 80);
    try {
        World().spawnItem(state.session, orb.selfId, 1, { locX: at.locX + offset(), locY: at.locY + offset(), locZ: at.locZ },
            (item) => state.orbs.push({ item, xp: orb.xp, at: now() }));
    } catch (error) {
        invoke('FailureLog')?.note?.('hordes.orb', error);
    }
}

// Off the ground and off the client, as a pickup does, but into no bag.
function removeOrb(state, orb) {
    const W = World();
    const index = W.items.spawns.indexOf(orb.item);
    if (index < 0) return;
    require('../../World/GroundItems').take(W.items, index);
    const id = orb.item.fetchId();
    try { state.session.dataSendToMe?.(Response().deleteOb(id)); } catch { /* the session is gone */ }
    require('../../World/GroundItemVisibility').deleteKnownItem(W, id);
}

function magnet(state) {
    const here = loc(state.actor);
    const radius = state.relics.magnet ? Relics.at(Relics.BY_ID.get('magnet').pickup, state.relics.magnet) : Relics.PICKUP;
    const keep = [];
    for (const orb of state.orbs) {
        const at = loc(orb.item);
        if (flat(at, here) <= radius) {
            removeOrb(state, orb);
            state.xp += orb.xp;
        } else if (now() - orb.at > ORB_LIFE_MS) removeOrb(state, orb);
        else keep.push(orb);
    }
    state.orbs = keep;
}

const needFor = (level) => 5 + 3 * (level - 1);

function levelUps(state) {
    while (state.xp >= needFor(state.level)) {
        state.xp -= needFor(state.level);
        state.level += 1;
        state.pending += 1;
    }
    if (state.pending > 0 && !state.offer) offerPick(state);
}

function kills(state) {
    for (const [id, mob] of state.mobs) {
        if (!isDead(mob.npc)) continue;
        state.mobs.delete(id);
        state.kills += 1;
        const at = loc(mob.npc);
        if (mob.boss) for (let i = 0; i < 6; i++) dropOrb(state, at, 'red');
        else dropOrb(state, at, mob.elite ? 'red' : Math.random() < 0.25 ? 'blue' : 'green');
        if (state.relics.vampire) {
            visual(state, Relics.BY_ID.get('vampire').skill, mob.npc);
            heal(state, Relics.at(Relics.BY_ID.get('vampire').heal, state.relics.vampire));
        }
        if (mob.boss) say(state.session, 'The boss falls!');
    }
}

// ---------- the pick dialog ----------

const icon = (skillId) => `icon.skill${String(skillId).padStart(4, '0')}`;

// The first pick is a weapon: three attack relics. Then any three that can still grow.
function offerPick(state, { first = false } = {}) {
    state.offer = first ? Relics.offer({}, Math.random, (relic) => !relic.passive) : Relics.offer(state.relics);
    if (!state.offer.length) { state.offer = null; state.pending = 0; return; }
    showPick(state);
    say(state.session, first ? 'Pick your weapon (.hordes brings the window back).' : `Run level ${state.level}! Pick a relic (.hordes brings the window back).`);
}

function showPick(state) {
    const rows = state.offer.map((id) => {
        const relic = Relics.BY_ID.get(id);
        const next = Relics.level(state.relics, id) + 1;
        const action = `bypass -h hordes pick ${id}`;
        return `<tr><td width=36 height=38><button action="${action}" width=32 height=32 back="${icon(relic.icon)}" fore="${icon(relic.icon)}"></td>`
            + `<td width=234><a action="${action}">${relic.name}</a> <font color="LEVEL">${next === 1 ? 'new' : `level ${next}`}</font><br1>`
            + `<font color="B5B5B5">${relic.text}</font></td></tr>`;
    }).join('');
    const title = state.level === 1 && !Object.keys(state.relics).length ? 'Pick your weapon' : `Level ${state.level}: pick one`;
    const html = `<html><body><font color="LEVEL">Hordes of Aden</font><br1>${title}<br1>`
        + '<font color="B5B5B5">The horde does not wait while you choose.</font><br>'
        + `<table width=270>${rows}</table></body></html>`;
    try { state.session.dataSendToMe(Response().npcHtml(state.actor.fetchId(), html)); } catch { /* the session is gone */ }
}

function pick(session, id) {
    const state = run;
    if (!state || state.session !== session || !state.offer?.includes(id)) return;
    take(state, id);
    state.offer = null;
    if (state.pending > 0) state.pending -= 1;
    if (state.pending > 0) offerPick(state);
}

// ---------- the run ----------

function clock(ms) {
    const s = Math.max(0, Math.floor(ms / 1000));
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function hud(state) {
    const title = `${clock(now() - state.fightFrom)} L${state.level} K${state.kills}`.slice(0, 16);
    if (title === state.shownTitle) return;
    state.shownTitle = title;
    state.actor.setTitle(title);
    try { state.session.dataSendToMe(Response().userInfo(state.actor)); } catch { /* the session is gone */ }
}

function refusal(session, actor) {
    if (!config().enabled) return 'Hordes of Aden is off on this server.';
    if (World().isBotSession?.(session)) return 'Only a player can start a run.';
    if (run) return run.actor === actor ? 'You are in a run already.' : 'The Coliseum is taken.';
    if (actor.isDead?.()) return 'Not while dead.';
    if (actor.state?.fetchCombats?.()) return 'Not in combat: wait a few seconds after the fight.';
    if (invoke('GameServer/Karma').closesTowns(actor.fetchKarma?.())) return 'Not with karma.';
    if (Number(actor.fetchPrivateStoreType?.() || 0) > 0) return 'Close your private store first.';
    if (session.activeTrade) return 'Finish your trade first.';
    // The Last Hero event (branch feat/last-hero), when installed, fights on the same floor.
    const lastHero = optional('GameServer/Events/LastHero/LastHero');
    if (lastHero?.involves?.(actor) || lastHero?._state?.()?.run?.mode === 'live') return 'Not while Last Hero is on.';
    return '';
}

function start(session) {
    const actor = session?.actor;
    if (!actor) return 'No character.';
    const reason = refusal(session, actor);
    if (reason) return reason;
    const EffectStore = invoke('GameServer/Effects/EffectStore');
    const state = {
        id: now(), session, actor, origin: loc(actor), title: actor.fetchTitle?.() || '',
        effects: EffectStore.list(actor).map((effect) => ({ ...effect })),
        fightFrom: now() + GRACE_MS, nextElite: now() + GRACE_MS + ELITE_EVERY_MS, bossDone: false,
        mobs: new Map(), orbs: [], relics: {}, nextFire: {}, buffKeys: new Set(), cubics: new Set(),
        xp: 0, level: 1, pending: 0, offer: null, kills: 0,
        outsideSince: 0, lastSecond: 0, lastChase: 0, lastRegen: 0, shownTitle: ''
    };
    run = state;
    actor.fillupVitals?.();
    actor.statusUpdateVitals?.(actor);
    Generics().teleportTo(session, actor, { ...Arena.CENTER });
    state.timer = setInterval(() => {
        try { tick(state); } catch (error) {
            invoke('FailureLog')?.note?.('hordes.tick', error);
            finish(state, 'error');
        }
    }, TICK_MS);
    state.timer.unref?.();
    say(session, `Hordes of Aden: survive ${config().minutes} minutes. Seal Stones fly to you; each run level, a relic.`);
    return 'The horde is coming.';
}

function tick(state) {
    if (run !== state) return;
    const { session, actor } = state;
    if (session.actor !== actor || !session.socket && !session.testSocket) return finish(state, 'gone');
    if (actor.isDead?.()) return finish(state, 'dead');
    if (now() < state.fightFrom) return;
    // The weapon pick opens once you stand in the Coliseum (a teleport's loading screen closes dialogs).
    if (!state.armed) {
        state.armed = true;
        offerPick(state, { first: true });
    }
    if (!Arena.isInside(actor.fetchLocX(), actor.fetchLocY(), actor.fetchLocZ())) {
        state.outsideSince ||= now();
        if (now() - state.outsideSince > OUTSIDE_MS) return finish(state, 'left');
    } else state.outsideSince = 0;
    if (now() - state.fightFrom >= config().minutes * 60000) return finish(state, 'won');

    kills(state);
    magnet(state);
    levelUps(state);
    relics(state);
    if (now() - state.lastSecond >= 1000) {
        state.lastSecond = now();
        waves(state);
        hud(state);
    }
    if (now() - state.lastChase >= 3000) {
        state.lastChase = now();
        keepChasing(state);
    }
    if (state.relics.life && now() - state.lastRegen >= 3000) {
        state.lastRegen = now();
        visual(state, Relics.BY_ID.get('life').skill, actor);
        heal(state, Relics.at(Relics.BY_ID.get('life').regen, state.relics.life));
    }
}

// The buffs you came with, back with the time they had left (death wipes them; a run buff
// may have replaced one).
function restoreEffects(state) {
    const { session, actor } = state;
    const EffectStore = invoke('GameServer/Effects/EffectStore');
    const EffectTicker = invoke('GameServer/Effects/EffectTicker');
    for (const key of state.buffKeys) {
        try {
            EffectStore.remove(actor, key);
            EffectTicker.clear?.(actor, key);
            if (actor.activeBuffs) delete actor.activeBuffs[key];
        } catch { /* already gone */ }
    }
    const present = new Set(EffectStore.list(actor).map((effect) => effect.key));
    for (const effect of state.effects) {
        const expiresAt = Number(effect.expiresAt || 0);
        if (present.has(effect.key) || (expiresAt > 0 && expiresAt <= now())) continue;
        try {
            const restored = EffectStore.apply(actor, { ...effect, ...(expiresAt > 0 ? { durationMs: expiresAt - now() } : {}) });
            if (restored) EffectTicker.scheduleExpiry(session, actor, restored);
        } catch (error) {
            invoke('FailureLog')?.note?.('hordes.restore_effect', error);
        }
    }
    try { invoke('GameServer/World/Generics/NpcBypasses/AdminFullBuff').refreshActor(session, actor); } catch { /* the session is gone */ }
}

const RESULTS = Object.freeze({ won: 'You survived the horde!', dead: 'The horde got you.', left: 'You left the Coliseum.',
    quit: 'You gave up the run.', gone: 'The run ended.', error: 'The run broke off.' });

function finish(state, reason) {
    if (run !== state) return;
    run = null;
    clearInterval(state.timer);
    const W = World();
    for (const mob of state.mobs.values()) {
        try { if (!isDead(mob.npc)) W.despawnQuestNpc(mob.npc, state.session); } catch (error) {
            invoke('FailureLog')?.note?.('hordes.despawn', error);
        }
    }
    state.mobs.clear();
    for (const orb of state.orbs) removeOrb(state, orb);
    state.orbs = [];
    const result = { reason, time: Math.max(0, Math.min(now(), state.fightFrom + config().minutes * 60000) - state.fightFrom),
        kills: state.kills, level: state.level, relics: { ...state.relics } };
    if (!best || result.time > best.time || (result.time === best.time && result.kills > best.kills)) best = result;
    const { session, actor } = state;
    hideCubics(state);
    if (session.actor === actor && reason !== 'gone') {
        const G = Generics();
        // A death in the run costs no EXP: the revive gives it all back.
        if (actor.isDead?.()) G.revive(session, actor, { delayMs: 0, restoreExpPercent: 100 });
        restoreEffects(state);
        actor.setTitle(state.title);
        actor.fillupVitals?.();
        actor.statusUpdateVitals?.(actor);
        try { session.dataSendToMe(Response().userInfo(actor)); } catch { /* the session is gone */ }
        G.teleportTo(session, actor, state.origin);
        showSummary(session, result);
    } else if (actor) actor.setTitle(state.title);
}

function relicLine(relicsHeld) {
    const names = Object.entries(relicsHeld).map(([id, level]) => `${Relics.BY_ID.get(id)?.name || id} ${level}`);
    return names.length ? names.join(', ') : 'none';
}

function showSummary(session, result) {
    const html = `<html><body><font color="LEVEL">Hordes of Aden</font><br1>${RESULTS[result.reason] || RESULTS.gone}<br>`
        + `Survived: <font color="00FF00">${clock(result.time)}</font><br1>Kills: ${result.kills}<br1>Run level: ${result.level}<br1>`
        + `<font color="B5B5B5">Relics: ${relicLine(result.relics)}</font><br><a action="bypass -h hordes start">Go again</a></body></html>`;
    try { session.dataSendToMe(Response().npcHtml(session.actor.fetchId(), html)); } catch { /* the session is gone */ }
}

function showMenu(session, message = '') {
    const state = run?.session === session ? run : null;
    if (state?.offer) return showPick(state);
    const body = state
        ? `Time: ${clock(now() - state.fightFrom)} of ${config().minutes}:00<br1>Kills: ${state.kills}<br1>Run level: ${state.level}<br1>`
            + `<font color="B5B5B5">Relics: ${relicLine(state.relics)}</font><br><a action="bypass -h hordes quit">Give up the run</a>`
        : `Survive ${config().minutes} minutes in the Coliseum against a growing horde. A boss at minute ${config().bossAt}.<br1>`
            + 'Seal Stones fly to you; each run level, a relic. No EXP lost, nothing gained or lost outside the run.<br>'
            + (best ? `<font color="B5B5B5">Best: ${clock(best.time)}, ${best.kills} kills</font><br>` : '')
            + '<a action="bypass -h hordes start">Start a run</a>';
    const html = `<html><body><font color="LEVEL">Hordes of Aden</font><br1>${message ? `<font color="FFCC00">${message}</font><br1>` : ''}${body}</body></html>`;
    session.dataSendToMe(Response().npcHtml(session.actor.fetchId(), html));
}

// Bypass "hordes <action> [arg]" (NpcBypasses/Hordes.js).
function bypass(session, args = []) {
    if (!session?.actor) return;
    const [action = '', arg = ''] = args.map((value) => String(value || '').toLowerCase());
    if (action === 'start') {
        const message = start(session);
        if (!run || run.session !== session) showMenu(session, message);
        return;
    }
    if (action === 'pick') return pick(session, arg);
    if (action === 'quit' && run?.session === session) return finish(run, 'quit');
    showMenu(session);
}

// Local chat ".hordes" (Request/Speak.js dispatchLocalCommand). True when handled.
function command(session, text) {
    if (String(text || '').trim().toLowerCase() !== '.hordes' || !session?.actor) return false;
    if (!config().enabled) { say(session, 'Hordes of Aden is off on this server.'); return true; }
    showMenu(session);
    return true;
}

module.exports = {
    command, bypass, start, finish: (reason = 'quit') => run && finish(run, reason),
    _state: () => run, _best: () => best, _reset() { if (run) finish(run, 'gone'); run = null; best = null; pool = null; },
    _tick: () => run && tick(run), monsterPool, pickMonster, needFor
};
