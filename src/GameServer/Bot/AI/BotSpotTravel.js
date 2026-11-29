const ServerResponse = invoke('GameServer/Network/Response');
const SpotService = invoke('GameServer/Bot/AI/SpotService');
const BotEventJournal = invoke('GameServer/Bot/AI/BotEventJournal');
const BotTownTravel = invoke('GameServer/Bot/AI/BotTownTravel');
const TownGatekeeperCatalog = invoke('GameServer/Bot/AI/TownGatekeeperCatalog');
const TownNpcApproach = invoke('GameServer/Bot/AI/TownNpcApproach');
const TownNpcBodies = invoke('GameServer/Bot/AI/TownNpcBodies');
const CompanionNavigationRecovery = invoke('GameServer/Bot/AI/CompanionNavigationRecovery');
const TownTransitPolicy = invoke('GameServer/Bot/AI/TownTransitPolicy');
const Trace = invoke('GameServer/Bot/DecisionTrace');
const Metrics = invoke('GameServer/Bot/Population/PopulationMetrics');
// Lazy (Living Bots): a waypoint trip (preserveSpot) never reads them.
const GatekeeperLanding = { plan: (...args) => invoke('GameServer/Bot/Travel/GatekeeperLanding').plan(...args) };
const Diagnostics = { count: (...args) => invoke('GameServer/Bot/Economy/EconomyDiagnostics').count(...args) };

const SOE_SKILL_ID = 2013;
const SOE_CAST_MS = 20000;
const TELEPORT_SETTLE_MS = 1200;
const GATEKEEPER_INTERACTION_RADIUS = 300;
const MOVE_RETRY_MS = 1000;
// Living Bots, the run from a gatekeeper's landing (or from town) to the spot: it ends on the
// spot's ground or this close to its destination; its time is 1 min plus 2.5 times the run at
// the cold speed (fights on the way); a run that cannot go on (no route, out of time) takes the
// old transfer to the spot, counted (hot_spot_trip run_fallback).
const RUN_ARRIVAL = 400;
const RUN_BASE_MS = 60000;
const RUN_SLACK = 2.5;
// The most gatekeeper hops one trip takes (the longest C4 route is 4): past it the bot runs on.
const MAX_HOPS = 6;
const fallbackSpotsLogged = new Set();

function hasFiniteCoordinate(value) {
    return value !== null
        && value !== undefined
        && String(value).trim() !== ''
        && Number.isFinite(Number(value));
}

function active(session) {
    return !!session?.spotRelocation;
}

function partyReturnInCombat(session) {
    const destination = session?.backgroundPartyReturn;
    if (!destination || destination.partyId !== session.hotBackgroundPartyId
        || destination.spotId !== session.spotRelocation?.spotId) return false;
    const party = invoke('GameServer/Bot/Population/BackgroundPartyState').find(session.hotBackgroundPartyId);
    if (require('../../Clan/ClanRaidExpedition').helper(party, session)) {
        // A helper's return is independent of siblings still fighting. Native
        // travel also checks this actor's PvP, swings and recent incoming hits.
        return !!invoke('GameServer/Bot/AI/PartyAwareness').npcThreateningActor(session);
    }
    // Damage invalidates the victim's projection; autonomous siblings have
    // their own cached views. Cast completion needs the current party threat.
    invoke('GameServer/Bot/AI/PartyAwareness').invalidateThreatProjection(session);
    return invoke('GameServer/Bot/AI/PartyRevivalService').partyCombatInProgress(session);
}

function cancel(session, bot, reason = 'cancelled') {
    if (!session?.spotRelocation) return false;
    if (session.spotRelocation.arrivalPending) return false;
    const relocation = session.spotRelocation;
    if (!['gatekeeper_route_unreachable', 'gatekeeper_route_timeout'].includes(reason)) delete session.townTravelRecovery;
    session.spotRelocation = undefined;
    bot?.state?.setCasts?.(false);
    TownNpcApproach.reset(session);
    CompanionNavigationRecovery.clear(session);
    session.lastSpotRelocation = {
        spotId: relocation.spotId,
        method: relocation.method,
        reason,
        at: Date.now()
    };
    return true;
}

function botLocation(bot) {
    return { locX: bot.fetchLocX(), locY: bot.fetchLocY(), locZ: bot.fetchLocZ() };
}

function recordArrival(bot, spot, method, summary, recoveryReason = null) {
    BotEventJournal.record({
        botId: bot.fetchId(),
        eventType: 'travel_complete',
        summary,
        weight: 2,
        dedupeKey: `spot-travel:${bot.fetchId()}:${spot.id}`,
        coalesceWindowMs: 30000,
        meta: { spotId: spot.id, method, ...(recoveryReason ? { recoveryReason } : {}) }
    });
}

// Living Bots: the gatekeeper's real destination (relocation.landing, GatekeeperLanding), not
// the spot. Final: the bot runs from there; else it landed in a town on the way and plans its
// next hop from that town's gatekeeper. Nothing is assigned until the run ends on the spot.
function completeLanding(session, bot, spot, relocation) {
    delete session.townTravelRecovery;
    invoke('GameServer/Actor/Generics/TeleportTo')(session, bot, relocation.landing);
    session.townRoutePlan = null;
    TownNpcApproach.reset(session);
    CompanionNavigationRecovery.clear(session);
    session.spotRelocation = { ...relocation, arrivalPending: true };
    Diagnostics.count('hot_spot_trip', 'gatekeeper', relocation.landingFinal ? 'landing' : 'hop');
    setTimeout(() => {
        if (session.spotRelocation?.token !== relocation.token) return;
        session.spotRelocation = undefined;
        if (bot.isDead?.()) return;
        const carry = { preserveSpot: relocation.preserveSpot, deferredOccupation: relocation.deferredOccupation, hops: relocation.hops };
        if (relocation.landingFinal) startRun(session, bot, spot, relocation.destination, carry);
        else continueFromTown(session, bot, spot, relocation.targetLoc || null, carry);
    }, TELEPORT_SETTLE_MS);
}

// A trip landed in a town on its way (a gatekeeper hop, a Scroll of Escape): on from the
// gatekeeper nearest the bot, else (none, a cooldown, too many hops) on foot from here.
function continueFromTown(session, bot, spot, targetLoc, carry = {}) {
    const hops = Number(carry.hops || 0);
    const started = hops < MAX_HOPS && startViaTownGatekeeper(session, bot, spot, targetLoc, { hops });
    if (!started) return startRun(session, bot, spot, targetLoc || spot.center, carry);
    if (session.spotRelocation && carry.deferredOccupation) session.spotRelocation.deferredOccupation = carry.deferredOccupation;
    return true;
}

// Living Bots: on foot to the spot (or beside the party), as a player runs from a teleport point.
function startRun(session, bot, spot, destination, options = {}) {
    if (!session || !bot || !spot || !destination) return false;
    const to = { locX: Number(destination.locX), locY: Number(destination.locY), locZ: Number(destination.locZ) };
    if (![to.locX, to.locY, to.locZ].every(Number.isFinite)) return false;
    const from = botLocation(bot);
    const runMs = Math.hypot(to.locX - from.locX, to.locY - from.locY) / 120 * 1000;
    session.spotRelocation = {
        token: Symbol('spot-run'),
        spotId: spot.id,
        destination: to,
        method: 'spot_run',
        mode: 'walk',
        startedAt: Date.now(),
        lastCommandAt: 0,
        timeoutMs: Math.round(RUN_BASE_MS + RUN_SLACK * runMs),
        preserveSpot: options.preserveSpot === true,
        ...(options.deferredOccupation ? { deferredOccupation: options.deferredOccupation } : {})
    };
    Diagnostics.count('hot_spot_trip', 'run', 'start');
    CompanionNavigationRecovery.clear(session);
    tickRun(session, bot, session.spotRelocation);
    return true;
}

function runArrived(spot, relocation, here) {
    const target = SpotService.findById(spot?.id ?? relocation.spotId) || spot;
    if (target?.center && SpotService.arrivedAt(target, here)) return true;
    return Math.hypot(here.locX - relocation.destination.locX, here.locY - relocation.destination.locY) <= RUN_ARRIVAL
        && Math.abs(here.locZ - relocation.destination.locZ) <= 500;
}

function finishRun(session, bot, relocation) {
    const spot = SpotService.findById(relocation.spotId) || { id: relocation.spotId, name: 'a hunting ground', center: relocation.destination };
    if (relocation.preserveSpot !== true) {
        SpotService.assignSpot(session, spot);
        session.initialSpawnCoord = { ...spot.center };
    }
    session.spotRelocation = undefined;
    session.townRoutePlan = null;
    session.lastSpotRelocation = { spotId: spot.id, method: 'spot_run', at: Date.now() };
    Diagnostics.count('hot_spot_trip', 'run', 'arrived');
    Metrics.recordSpotRunArrival?.();
    recordArrival(bot, spot, 'spot_run', `${bot.fetchName?.() || 'Bot'} ran to ${spot.name || 'a hunting ground'}.`);
}

// A run that cannot go on: the old transfer to the spot, so no bot is left standing on the road.
function runFallback(session, bot, relocation, reason) {
    Diagnostics.count('hot_spot_trip', 'run_fallback', reason);
    Metrics.recordSpotRunFallback?.();
    // One line per spot a run failed to reach; the rest are counted (spotRuns= on the summary line).
    const spotKey = String(relocation.spotId);
    if (!fallbackSpotsLogged.has(spotKey) && fallbackSpotsLogged.size < 200) {
        fallbackSpotsLogged.add(spotKey);
        utils.infoWarn('BotTravel', '%s could not run to spot %s (%s): sent there the old way; later ones are counted (spotRuns=)',
            bot.fetchName?.() || 'Bot', spotKey, reason);
    }
    if (Trace.on()) Trace.record({ kind: 'note', bot: Number(bot.fetchId?.()), name: 'spot_run_fallback', reason,
        spot: String(relocation.spotId) });
    const spot = SpotService.findById(relocation.spotId) || { id: relocation.spotId, name: 'a hunting ground', center: relocation.destination };
    completeTeleport(session, bot, spot, { ...relocation, token: Symbol('spot-run-fallback') }, 'spot_run_fallback');
}

// The run's tick. False while the bot fights (hasCombatThreat: its fight comes first, the run waits).
// Movement goes through CompanionNavigationRecovery: a busy path queue waits, a failed route is
// retried with a bigger search, three failures end the run (run_fallback route_unavailable).
function tickRun(session, bot, relocation) {
    if (bot.isDead?.()) {
        cancel(session, bot, 'death');
        return false;
    }
    const here = botLocation(bot);
    if (runArrived(SpotService.findById(relocation.spotId), relocation, here)) {
        finishRun(session, bot, relocation);
        return false;
    }
    if (BotTownTravel.hasCombatThreat(session, bot)) return false;
    if (Date.now() - Number(relocation.startedAt) > Number(relocation.timeoutMs)) {
        runFallback(session, bot, relocation, 'timeout');
        return true;
    }
    if (Date.now() - Number(relocation.lastCommandAt || 0) < MOVE_RETRY_MS) return true;
    relocation.lastCommandAt = Date.now();
    const navigation = CompanionNavigationRecovery.move(session, bot, relocation.destination, 'spot_run',
        { targetActor: null, arrivalRadius: RUN_ARRIVAL / 2 });
    if (navigation.status === 'exhausted') runFallback(session, bot, relocation, 'route_unavailable');
    return true;
}

function completeTeleport(session, bot, spot, relocation, method) {
    if (relocation.landing && method === 'town_gatekeeper') return completeLanding(session, bot, spot, relocation);
    delete session.townTravelRecovery;
    const TeleportTo = invoke('GameServer/Actor/Generics/TeleportTo');
    TeleportTo(session, bot, relocation.destination);
    const arrivedSpot = SpotService.findById(spot.id) || spot;
    // Quest/NPC destinations are transport waypoints, not hunting profiles.
    // Assigning one as a spot throws after teleport dispatch and leaves the
    // gatekeeper trip active, sending the courier back toward the old town.
    if (relocation.preserveSpot !== true) {
        SpotService.assignSpot(session, arrivedSpot);
        session.initialSpawnCoord = { ...arrivedSpot.center };
    }
    session.townRoutePlan = null;
    TownNpcApproach.reset(session);
    CompanionNavigationRecovery.clear(session);
    session.spotRelocation = { ...relocation, arrivalPending: true };
    setTimeout(() => {
        if (session.spotRelocation?.token !== relocation.token) return;
        session.spotRelocation = undefined;
        session.lastSpotRelocation = {
            spotId: arrivedSpot.id,
            method,
            ...(relocation.recoveryReason ? { recoveryReason: relocation.recoveryReason } : {}),
            at: Date.now()
        };
    }, TELEPORT_SETTLE_MS);
    recordArrival(
        bot,
        arrivedSpot,
        method,
        method === 'clan_hall'
            ? `${bot.fetchName?.() || 'Bot'} teleported from the clan hall to ${arrivedSpot.name || 'a hunting ground'}.`
            : method === 'town_gatekeeper'
            ? `${bot.fetchName?.() || 'Bot'} left ${relocation.gatekeeper?.town || 'town'} through ${relocation.gatekeeper?.name || 'the gatekeeper'} and reached ${arrivedSpot.name || 'a hunting ground'}.`
            : `${bot.fetchName?.() || 'Bot'} reached ${arrivedSpot.name || 'a hunting ground'} via SoE and gatekeeper.`,
        relocation.recoveryReason
    );
}

function startFromClanHall(session, bot, spot, destination) {
    const hall = require('../../ClanHall/Runtime').forActor(bot);
    const services = require('../../ClanHall/Services');
    if (!hall || !services.near(bot, services.manager(hall)) || session.spotRelocation
        || bot.isDead?.() || BotTownTravel.hasCombatThreat(session, bot)
        || !spot || !destination
        || !['locX', 'locY', 'locZ'].every(key => hasFiniteCoordinate(destination[key]))) return false;
    completeTeleport(session, bot, spot, {
        token: Symbol('clan-hall-departure'), spotId: spot.id, destination: { ...destination }, method: 'clan_hall'
    }, 'clan_hall');
    return true;
}

function start(session, bot, spot, targetLoc = null) {
    if (!session || !bot || !spot) return false;
    if (session.spotRelocation) return session.spotRelocation.spotId === spot.id;
    if (Number(session.townTravelRetryAt || 0) > Date.now()) return false;
    const destination = targetLoc || spot.center;
    if (!destination || !['locX', 'locY', 'locZ'].every((key) => hasFiniteCoordinate(destination[key]))) return false;
    const townName = TownTransitPolicy.townAt(bot);
    if (townName) {
        const started = startViaTownGatekeeper(session, bot, spot, targetLoc, { townName });
        if (!started) {
            // A settlement with no catalogued gatekeeper must not trap its
            // residents forever either. Each cooldown is a fresh recovery cycle.
            const escape = !bot.isDead?.() && !BotTownTravel.hasCombatThreat(session, bot)
                && TownTransitPolicy.escapeAfterFailure(session, bot, `${townName}:missing_gatekeeper`, Symbol('missing-gatekeeper'));
            TownTransitPolicy.defer(session, bot, 'town_gatekeeper_unavailable');
            if (escape) return startEmergencyScroll(session, bot, spot, destination);
        }
        return started;
    }

    // Living Bots: outside town a bot runs to a spot within walking distance, and reads its
    // Scroll of Escape for a far one: the scroll lands in town, as in C4 (not on the spot), and
    // the trip goes on from that town's gatekeeper (startScroll, chain).
    const here = botLocation(bot);
    if (SpotService.distance2d(here, destination) <= SpotService.MAX_WALK_SPOT_DISTANCE) {
        Diagnostics.count('hot_spot_trip', 'field', 'run');
        return startRun(session, bot, spot, destination);
    }
    const town = invoke('GameServer/Bot/BotAI').getClosestTown(here.locX, here.locY, here.locZ);
    if (!town || ![town.x, town.y, town.z].every(Number.isFinite)) return startScroll(session, bot, spot, targetLoc);
    Diagnostics.count('hot_spot_trip', 'field', 'scroll_to_town');
    return startScroll(session, bot, spot, targetLoc, null, town, false, true);
}

function startViaEscape(session, bot, spot, targetLoc = null) {
    if (!session || !bot || !spot) return false;
    if (session.spotRelocation) return session.spotRelocation.spotId === spot.id;
    if (bot.isDead?.() || BotTownTravel.hasCombatThreat(session, bot) || bot.state.fetchCasts?.()) return false;
    const townName = TownTransitPolicy.townAt(bot);
    if (townName) return startViaTownGatekeeper(session, bot, spot, targetLoc, { townName, preserveSpot: true });
    const town = invoke('GameServer/Bot/BotAI').getClosestTown(bot.fetchLocX(), bot.fetchLocY(), bot.fetchLocZ());
    return startScroll(session, bot, spot, targetLoc, null, town);
}

// chain (Living Bots): after the scroll lands in transitTown, the trip to the spot goes on from
// there (start, its gatekeeper or a run).
function startScroll(session, bot, spot, targetLoc = null, recoveryReason = null, transitTown = null, preserveSpot = !!transitTown, chain = false) {
    const token = Symbol('spot-relocation');
    const destination = { ...(targetLoc || spot.center) };
    if (!['locX', 'locY', 'locZ'].every((key) => hasFiniteCoordinate(destination[key]))) return false;
    destination.locX = Number(destination.locX);
    destination.locY = Number(destination.locY);
    destination.locZ = Number(destination.locZ);
    bot.automation?.abortAll?.(bot);
    session.spotRelocation = {
        token,
        spotId: spot.id,
        destination,
        startedAt: Date.now(),
        completesAt: Date.now() + SOE_CAST_MS,
        method: 'soe_gatekeeper',
        preserveSpot,
        ...(recoveryReason ? { recoveryReason } : {}),
        ...((recoveryReason || transitTown) ? { castOrigin: botLocation(bot) } : {})
    };
    bot.state.setCasts(true);
    const skill = {
        fetchSelfId: () => SOE_SKILL_ID,
        fetchCalculatedHitTime: () => SOE_CAST_MS,
        fetchReuseTime: () => 0
    };
    session.dataSendToMeAndOthers?.(ServerResponse.skillStarted(bot, bot.fetchId(), skill), bot);

    setTimeout(() => {
        const relocation = session.spotRelocation;
        if (!relocation || relocation.token !== token) return;
        if (bot.isDead?.()) {
            cancel(session, bot, 'death');
            return;
        }
        if (!bot.state.fetchCasts?.()) {
            cancel(session, bot, 'cast_interrupted');
            return;
        }
        if (BotTownTravel.hasCombatThreat(session, bot) || partyReturnInCombat(session)) {
            cancel(session, bot, 'combat_interrupt');
            return;
        }
        if (relocation.castOrigin && (Math.hypot(bot.fetchLocX() - relocation.castOrigin.locX,
            bot.fetchLocY() - relocation.castOrigin.locY) > 16 || Math.abs(bot.fetchLocZ() - relocation.castOrigin.locZ) > 32)) {
            cancel(session, bot, 'cast_moved');
            return;
        }

        bot.state.setCasts(false);
        if (transitTown) {
            invoke('GameServer/Actor/Generics/TeleportTo')(session, bot, {
                locX: transitTown.x, locY: transitTown.y, locZ: transitTown.z
            });
            session.spotRelocation = { ...relocation, arrivalPending: true };
            session.townRoutePlan = null;
            TownNpcApproach.reset(session);
            CompanionNavigationRecovery.clear(session);
            setTimeout(() => {
                if (session.spotRelocation?.token !== token) return;
                session.spotRelocation = undefined;
                if (chain && !bot.isDead?.()) {
                    continueFromTown(session, bot, spot, targetLoc, { deferredOccupation: relocation.deferredOccupation });
                }
            }, TELEPORT_SETTLE_MS);
            return;
        }
        completeTeleport(session, bot, spot, relocation, 'soe_gatekeeper');
    }, SOE_CAST_MS);
    return true;
}

// One recovery per way out of a town (its gatekeeper): a bot that cannot reach it is stuck
// in the town whichever spot it is bound for, so a new spot keeps the failures counted.
function recoveryKey(relocation) {
    return `${relocation.gatekeeper.town}:${relocation.gatekeeper.npcSelfId}`;
}

function startEmergencyScroll(session, bot, spot, destination, preserveSpot = false) {
    session.townEmergencyEscapeAt = Date.now();
    delete session.townTravelRecovery;
    const started = startScroll(session, bot, spot, destination, 'town_stuck_after_recovery', null, preserveSpot);
    if (started) Metrics.recordTownStuckEscape();
    return started;
}

function recoverOrDefer(session, bot, reason = 'gatekeeper_route_timeout') {
    const relocation = session?.spotRelocation;
    if (!relocation || relocation.method !== 'town_gatekeeper' || relocation.arrivalPending) return false;
    const approach = TownNpcApproach.planOpen(session, bot, relocation.gatekeeper, 'town_gatekeeper', { bodiesNear: TownNpcBodies.seenBy(bot) });
    if (approach?.ready && !bot.isDead?.() && !BotTownTravel.hasCombatThreat(session, bot)) {
        relocation.startedAt = Date.now();
        return tick(session, bot);
    }
    const diagnostic = session.lastPathfinding;
    // A timeout while queued is not evidence of impassable geometry. A
    // completed usable path without physical progress can be a stuck executor.
    const confirmed = !session.pendingPathRequest && !diagnostic?.error && (reason === 'gatekeeper_route_unreachable'
        || (diagnostic?.routeUsable === true && !diagnostic.error
            && diagnostic.at >= relocation.startedAt && !session.pendingPathRequest));
    if (!confirmed) TownTransitPolicy.observeRecovery(session, bot, recoveryKey(relocation), true);
    const safe = !bot.isDead?.() && !BotTownTravel.hasCombatThreat(session, bot);
    const escape = safe && confirmed && TownTransitPolicy.escapeAfterFailure(
        session, bot, recoveryKey(relocation), relocation.token);
    cancel(session, bot, reason);
    TownTransitPolicy.defer(session, bot, reason);
    Metrics.recordTownDepartureRouteFailure();
    // The way to the gatekeeper is the town's, not the spot's: a failure marks no spot
    // (another spot leaves by the same gatekeeper). It is retried after the cooldown, and
    // a confirmed failure repeated while the body stays put ends in the Scroll of Escape.
    if (Trace.on()) Trace.record({ kind: 'note', bot: Number(bot.fetchId?.()), name: 'town_departure_failed', reason,
        town: String(relocation.gatekeeper.town), spot: String(relocation.spotId), outcome: escape ? 'escape' : 'retry' });
    if (!escape) return false;
    const spot = SpotService.findById(relocation.spotId) || { id: relocation.spotId, center: relocation.destination };
    return startEmergencyScroll(session, bot, spot, relocation.destination, relocation.preserveSpot);
}

function startViaTownGatekeeper(session, bot, spot, targetLoc = null, options = {}) {
    if (!session || !bot || !spot) return false;
    if (session.spotRelocation) return session.spotRelocation.spotId === spot.id;
    if (Number(session.townTravelRetryAt || 0) > Date.now()) return false;

    const destination = { ...(targetLoc || spot.center) };
    if (!['locX', 'locY', 'locZ'].every((key) => hasFiniteCoordinate(destination[key]))) return false;
    const from = botLocation(bot);
    const gatekeeper = options.townName
        ? TownGatekeeperCatalog.targetForTown(options.townName, { from })
        : TownGatekeeperCatalog.targetNear(from);
    if (!gatekeeper) return false;

    // Living Bots: a hunting trip takes the gatekeeper's real destination nearest the spot by
    // time, or runs from town (GatekeeperLanding); a waypoint trip (preserveSpot) is as before.
    const landing = options.preserveSpot === true ? null : GatekeeperLanding.plan(gatekeeper, destination);
    if (landing?.walk) {
        TownNpcApproach.reset(session);
        CompanionNavigationRecovery.clear(session);
        Diagnostics.count('hot_spot_trip', 'town', 'run');
        return startRun(session, bot, spot, destination);
    }
    if (!landing && options.preserveSpot !== true) Diagnostics.count('hot_spot_trip', 'gatekeeper', 'no_network');

    TownNpcApproach.reset(session);
    CompanionNavigationRecovery.clear(session);
    session.spotRelocation = {
        token: Symbol('town-gatekeeper-relocation'),
        spotId: spot.id,
        destination: {
            locX: Number(destination.locX),
            locY: Number(destination.locY),
            locZ: Number(destination.locZ)
        },
        gatekeeper,
        startedAt: Date.now(),
        lastCommandAt: 0,
        method: 'town_gatekeeper',
        preserveSpot: options.preserveSpot === true,
        ...(landing ? { landing: landing.landing, landingFinal: landing.final, targetLoc: targetLoc ? { ...targetLoc } : null,
            hops: Number(options.hops || 0) + 1 } : {})
    };
    tick(session, bot);
    return true;
}

function tick(session, bot) {
    const relocation = session?.spotRelocation;
    if (relocation?.method === 'spot_run') return relocation.arrivalPending ? true : tickRun(session, bot, relocation);
    if (!relocation || relocation.method !== 'town_gatekeeper') return false;
    if (relocation.arrivalPending) return true;
    if (bot.isDead?.()) {
        cancel(session, bot, 'death');
        return false;
    }
    if (BotTownTravel.hasCombatThreat(session, bot)) {
        cancel(session, bot, 'combat_interrupt');
        return false;
    }

    TownTransitPolicy.observeRecovery(session, bot, recoveryKey(relocation));

    const approach = TownNpcApproach.planOpen(session, bot, relocation.gatekeeper, 'town_gatekeeper', { bodiesNear: TownNpcBodies.seenBy(bot) });
    const interacted = TownTransitPolicy.interact(relocation, bot, approach?.ready === true);
    if (approach?.ready && !interacted) return true;
    if (interacted) {
        const spot = SpotService.findById(relocation.spotId) || {
            id: relocation.spotId,
            name: 'a hunting ground',
            center: relocation.destination
        };
        completeTeleport(session, bot, spot, relocation, 'town_gatekeeper');
        return true;
    }

    if (Date.now() - Number(relocation.lastCommandAt || 0) < MOVE_RETRY_MS) return true;
    relocation.lastCommandAt = Date.now();
    const navigation = CompanionNavigationRecovery.move(
        session,
        bot,
        approach?.destination || relocation.gatekeeper,
        'town_gatekeeper_departure',
        {
            targetActor: null,
            arrivalRadius: approach?.arrivalRadius || GATEKEEPER_INTERACTION_RADIUS
        }
    );
    if (navigation.reason === 'budget_deferred') TownTransitPolicy.observeRecovery(session, bot, recoveryKey(relocation), true);
    if (navigation.status === 'exhausted') {
        return recoverOrDefer(session, bot, 'gatekeeper_route_unreachable');
    }
    return true;
}

module.exports = {
    GATEKEEPER_INTERACTION_RADIUS,
    SOE_CAST_MS,
    TELEPORT_SETTLE_MS,
    active,
    partyReturnInCombat,
    cancel,
    recoverOrDefer,
    start,
    startViaEscape,
    startViaTownGatekeeper,
    startFromClanHall,
    tick
};
