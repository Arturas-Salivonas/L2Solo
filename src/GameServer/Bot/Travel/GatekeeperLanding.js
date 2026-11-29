'use strict';

// Living Bots: where a live (hot) bot in town goes to reach a hunting spot, as a C4 player does.
// It talks to its town gatekeeper and takes one of that gatekeeper's own destinations
// (World/C4GatekeeperTeleports), or runs from town, then runs the rest. The choice is the cold
// trip's (ColdTrip.spotPlan): 5 s a gatekeeper hop, 120 units/s on foot, whichever is sooner. A
// destination another town's gatekeeper lists is reached through that town: the first hop
// lands there and the bot plans again from its gatekeeper.
//
// Before this, the gatekeeper put a live bot straight on its spot (or beside its party), and
// a bot killed in a fight was back beside its killer 30 s after its town restart.
//
// plan(gatekeeper, to) -> null (no gatekeeper network here: the caller keeps its old way)
//   | { walk: true }                                    run from town
//   | { landing, final, hops, runFrom }                 teleport to landing; final: run from there,
//                                                        else a town on the way (plan again there)
// Static data only (no World): safe anywhere.
const GatekeeperTeleports = require('../../World/C4GatekeeperTeleports');
const TownRespawn = require('../../World/TownRespawn');
const Routes = require('./TravelRoutes');
const { HOP_MS, runMs } = require('../Population/ColdTrip');

let points = null;

// Every destination a city gatekeeper lists, once per place, with the towns whose gatekeeper lists it.
function landings() {
    if (points) return points;
    const byPlace = new Map();
    for (const [npcId, townKey] of Object.entries(Routes.GATEKEEPER_TOWNS)) {
        for (const [destinationId] of GatekeeperTeleports.lists[npcId] || []) {
            const to = GatekeeperTeleports.destination(Number(npcId), destinationId);
            if (!to || ![to.locX, to.locY, to.locZ].every(Number.isFinite)) continue;
            const key = `${to.locX}:${to.locY}:${to.locZ}`;
            if (!byPlace.has(key)) byPlace.set(key, { loc: { locX: to.locX, locY: to.locY, locZ: to.locZ }, via: new Map() });
            if (!byPlace.get(key).via.has(townKey)) byPlace.get(key).via.set(townKey, { npcId: Number(npcId), destinationId });
        }
    }
    points = [...byPlace.values()];
    return points;
}

// The town a gatekeeper stands in (TownRespawn key): its city gatekeeper's, else the closest town's.
function townOf(gatekeeper) {
    const npc = Number(gatekeeper?.npcSelfId ?? gatekeeper?.npcId);
    if (Routes.GATEKEEPER_TOWNS[npc]) return Routes.GATEKEEPER_TOWNS[npc];
    const loc = gatekeeper || {};
    if (![loc.locX, loc.locY].every((v) => Number.isFinite(Number(v)))) return null;
    return Routes.townKey(TownRespawn.getClosestTown(Number(loc.locX), Number(loc.locY), Number(loc.locZ || 0)));
}

function plan(gatekeeper, to) {
    const from = townOf(gatekeeper);
    if (!from || !to || ![to.locX, to.locY].every((v) => Number.isFinite(Number(v)))) return null;
    const start = { locX: Number(gatekeeper.locX), locY: Number(gatekeeper.locY), locZ: Number(gatekeeper.locZ) };
    if (![start.locX, start.locY].every(Number.isFinite)) return null;
    let best = { walk: true, durationMs: runMs(start, to), hops: 0 };
    let reachable = false;
    for (const point of landings()) {
        for (const [via, hop] of point.via) {
            const route = Routes.route(from, via);
            if (!route) continue;
            reachable = true;
            const hops = route.hops + 1;
            const durationMs = hops * HOP_MS + runMs(point.loc, to);
            if (durationMs < best.durationMs || (durationMs === best.durationMs && hops < best.hops)) {
                // The first hop: this destination itself from here, else the first town on the route.
                const first = route.hops === 0 ? { ...point.loc, ...hop } : route.steps[0];
                best = {
                    walk: false,
                    durationMs,
                    hops,
                    final: route.hops === 0,
                    landing: { locX: first.locX, locY: first.locY, locZ: first.locZ },
                    destinationId: first.destinationId,
                    npcId: first.npcId,
                    runFrom: { ...point.loc }
                };
            }
        }
    }
    return reachable ? best : null;
}

function reset() {
    points = null;
}

module.exports = { plan, townOf, landings, reset };
