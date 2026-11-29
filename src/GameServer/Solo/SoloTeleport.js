'use strict';

// Solo Helper Teleport tab (fork-only, branch mine/solo-buffer): every place a C4 city
// gatekeeper sends you to, from Alt+B. A Towns page (the towns and a few places with no
// hunting of their own), a Catacombs page (every necropolis and catacomb, at its Ziggurat
// gatekeeper, no levels), then the hunting grounds by recommended level: Lv 1-20, 20-30,
// 30-40, 40-50, 50-60 and 60+, with Cruma Tower and Antharas' Lair added (EXTRAS: no C4 city
// gatekeeper goes there). The tab opens on your level's page.
//
// The places are the C4 gatekeeper destinations (World/C4GatekeeperTeleports, the city
// gatekeepers of TravelRoutes.GATEKEEPER_TOWNS), one per spot on the map. A hunting ground's
// levels are those of the hunting spots around its landing (data/Bots/hunt/spots.json, built
// from the C4 spawns): the 20th to 80th percentile of their mobs' average level by mob count,
// its page by the middle one. L2J Mobius C4 has a board gatekeeper with its 10 towns only;
// L2J Lisvus has none.
//
// Free by default; teleportFree = false charges the C4 fee (the cheapest city gatekeeper's).
// As at a gatekeeper: no teleport while dead, in combat, casting, with karma, in a private
// store, trade or duel, or while fighting in the Last Hero event.

const Html = require('../World/Generics/HtmlKit');
const Style = require('./BoardStyle');
const { config } = require('./SoloConfig');
const Gatekeepers = require('../World/C4GatekeeperTeleports');
const TownRespawn = require('../World/TownRespawn');
const { GATEKEEPER_TOWNS } = require('../Bot/Travel/TravelRoutes');

const W = Style.WIDTH;
// The Return skill (1050), the C4 spell that sends you to town.
const ICON = 'icon.skill1050';
// A destination this close to a town centre is that town.
const TOWN_RADIUS = 3000;
// The hunting spots that give a landing its levels: within NEAR on its floor (FLOOR), else
// (a dungeon entrance, its mobs inside) the 3 nearest within FAR.
const NEAR = 6000;
const FLOOR = 1000;
const FAR = 12000;
// One-line rows per column: the board window does not scroll (seen in game, 2026-11-29).
const ROWS = 13;
const PAGES = Object.freeze([
    { id: 'towns', label: 'Towns' },
    // Every necropolis and catacomb, no levels (owner, 2026-11-29).
    { id: 'dungeons', label: 'Catacombs' },
    { id: '1', label: 'Lv 1-20', min: 0, max: 19 },
    { id: '20', label: 'Lv 20-30', min: 20, max: 29 },
    { id: '30', label: 'Lv 30-40', min: 30, max: 39 },
    { id: '40', label: 'Lv 40-50', min: 40, max: 49 },
    { id: '50', label: 'Lv 50-60', min: 50, max: 59 },
    { id: '60', label: 'Lv 60+', min: 60, max: Infinity }
]);
// Destinations a city gatekeeper lists that are no hunting ground: on the Towns page.
const PLACES = new Set(['Giran Harbor', 'Ivory Tower', "Hardin's Private Academy", 'Coliseum',
    'Rune Castle Town Guild', 'Rune Castle Town Temple']);
// Hunting grounds no C4 city gatekeeper goes to, added on the owner's wish (2026-11-29). Each
// lands on its own entrance: Cruma Tower on its C4 ground point by Gatekeeper Mozella
// (C4CrumaTowerTeleports "Return to the ground"), Antharas' Lair on its mouth off Dragon Valley
// (WorldAreaCatalog's map anchor, walkable ground). Their levels are their area's, every floor
// (the hunt spots of that area: ids end in ":<area>"); their fee, the nearest gatekeeper destination's.
// The Seven Signs dungeons, on the Catacombs page: each lands in its entrance hall in front of
// its Ziggurat gatekeeper (C4SevenSignsDungeonTeleports, Lisvus: the "back to the entrance"
// point), who takes you in. The city gatekeepers' necropolis and catacomb rows give way to these.
const DUNGEON = /Necropolis|Catacomb/i;
const EXTRAS = Object.freeze([
    { id: 'x-cruma', label: 'Cruma Tower', area: 'cruma_tower', at: () => invoke('GameServer/World/C4CrumaTowerTeleports').DESTINATIONS.get(22) },
    { id: 'x-antharas', label: "Antharas' Lair", area: 'antharas_lair',
        at: () => invoke('GameServer/World/WorldAreaCatalog').AREAS.find((area) => area.id === 'antharas_lair')?.mapAnchor }
]);

const T = (command) => `_bbssolo tp ${command}`;
let cache = null;

// "Southern Pathway of the Enchanted Valley" -> "Enchanted Valley, South": one line in its column.
function shortName(label) {
    const side = { Northern: 'North', Southern: 'South', Western: 'West', Eastern: 'East' };
    return String(label)
        .replace(/^(Northern|Southern|Western|Eastern) (?:Pathway|Entrance|Territory) (?:of|to) (?:the )?(.+)$/, (_m, s, rest) => `${rest}, ${side[s]}`)
        .replace(/^(.+), (Northern|Southern|Western|Eastern) Region$/, (_m, rest, s) => `${rest}, ${side[s]}`)
        .replace(/^Entrance to (?:the )?/, '')
        .replace(/^The Front of /, '')
        .replace(/ Castle Town (Guild|Temple)$/, ' $1');
}

function huntSpots() {
    try {
        const table = require('../../../data/Bots/hunt/spots.json');
        const fields = table.spotFields.map((name) => String(name).split(' ')[0]);
        const at = (row, name) => row[fields.indexOf(name)];
        return Object.values(table.spots).map((row) => ({ id: String(at(row, 'id')), avg: Number(at(row, 'avgLevel')),
            density: Number(at(row, 'density')) || 1, center: at(row, 'center') }))
            .filter((spot) => Array.isArray(spot.center) && Number.isFinite(spot.avg));
    } catch (error) {
        invoke('FailureLog')?.note?.('solo.teleport_spots', error);
        return [];
    }
}

// The mob levels of some spots: { low, mid, high } (20th, 50th, 80th percentile by mob count) or null.
function levelsOf(near) {
    if (!near.length) return null;
    near = [...near].sort((a, b) => a.avg - b.avg);
    const total = near.reduce((sum, spot) => sum + spot.density, 0);
    const at = (share) => {
        let seen = 0;
        for (const spot of near) { seen += spot.density; if (seen >= share * total) return Math.round(spot.avg); }
        return Math.round(near.at(-1).avg);
    };
    return { low: at(0.2), mid: at(0.5), high: at(0.8) };
}

// The mob levels around a landing.
function levelsAt(spots, loc) {
    const flat = (spot) => Math.hypot(spot.center[0] - loc.locX, spot.center[1] - loc.locY);
    const near = spots.filter((spot) => flat(spot) <= NEAR && Math.abs(spot.center[2] - loc.locZ) <= FLOOR);
    return levelsOf(near.length ? near : spots.filter((spot) => flat(spot) <= FAR).sort((a, b) => flat(a) - flat(b)).slice(0, 3));
}

const pageOf = (levels) => PAGES.find((entry) => entry.min !== undefined && levels.mid >= entry.min && levels.mid <= entry.max).id;

// Every place, once: { id, name, loc, price, kind: town | place | hunt, levels, page }.
function catalog() {
    if (cache) return cache;
    const spots = huntSpots();
    const towns = Object.values(TownRespawn.towns);
    const byPlace = new Map();
    for (const npcId of Object.keys(GATEKEEPER_TOWNS)) {
        for (const [destinationId, label] of Gatekeepers.lists[npcId] || []) {
            const to = Gatekeepers.destination(Number(npcId), destinationId);
            if (!to || ![to.locX, to.locY, to.locZ].every(Number.isFinite)) continue;
            const key = `${to.locX}:${to.locY}:${to.locZ}`;
            const seen = byPlace.get(key);
            if (seen) { seen.price = Math.min(seen.price, Number(to.price) || 0); continue; }
            byPlace.set(key, { id: `${npcId}-${destinationId}`, label, loc: { locX: to.locX, locY: to.locY, locZ: to.locZ },
                price: Number(to.price) || 0 });
        }
    }
    const places = [...byPlace.values()].filter((place) => !DUNGEON.test(place.label)).map((place) => {
        const town = towns.find((entry) => Math.hypot(entry.locX - place.loc.locX, entry.locY - place.loc.locY) <= TOWN_RADIUS);
        const levels = town || PLACES.has(place.label) ? null : levelsAt(spots, place.loc);
        const kind = town ? 'town' : levels ? 'hunt' : 'place';
        const page = kind === 'hunt' ? pageOf(levels) : 'towns';
        // A town by its short name (Giran, not "The Town of Giran").
        return { ...place, name: town ? town.name : shortName(place.label), kind, levels, page };
    });
    for (const extra of EXTRAS) {
        const loc = extra.at();
        const levels = levelsOf(spots.filter((spot) => spot.id.endsWith(`:${extra.area}`)));
        if (!loc || !levels || ![loc.locX, loc.locY, loc.locZ].every(Number.isFinite)) continue;
        const flat = (place) => Math.hypot(place.loc.locX - loc.locX, place.loc.locY - loc.locY);
        const nearest = [...byPlace.values()].sort((a, b) => flat(a) - flat(b))[0];
        places.push({ id: extra.id, label: extra.label, name: extra.label, loc: { locX: loc.locX, locY: loc.locY, locZ: loc.locZ },
            price: nearest?.price || 0, kind: 'hunt', custom: true, levels, page: pageOf(levels) });
    }
    const nearestFee = (loc) => [...byPlace.values()]
        .sort((a, b) => Math.hypot(a.loc.locX - loc.locX, a.loc.locY - loc.locY) - Math.hypot(b.loc.locX - loc.locX, b.loc.locY - loc.locY))[0]?.price || 0;
    invoke('GameServer/World/C4SevenSignsDungeonTeleports').DUNGEONS.forEach((dungeon, index) => {
        const [locX, locY, locZ] = dungeon.inside.destination;
        const loc = { locX, locY, locZ };
        places.push({ id: `d-${index}`, label: dungeon.name, name: dungeon.name, loc, price: nearestFee(loc), kind: 'dungeon',
            custom: true, levels: null, page: 'dungeons' });
    });
    // Two places of one name (the two Neutral Zones): the town whose gatekeeper sends you there
    // tells them apart, else a number.
    const shared = new Set(places.map((place) => place.name).filter((name, i, all) => all.indexOf(name) !== i));
    for (const place of places.filter((entry) => shared.has(entry.name))) {
        const from = TownRespawn.towns[GATEKEEPER_TOWNS[place.id.split('-')[0]]]?.name;
        if (from) place.name = `${place.name} (${from.replace(/ Village$/, '')})`;
    }
    const counts = new Map();
    for (const place of places) {
        const n = (counts.get(place.name) || 0) + 1;
        counts.set(place.name, n);
        if (n > 1) place.name = `${place.name} ${n}`;
    }
    const order = (a, b) => (a.levels?.mid ?? 0) - (b.levels?.mid ?? 0) || a.name.localeCompare(b.name);
    places.sort(order);
    cache = { places, byId: new Map(places.map((place) => [place.id, place])) };
    return cache;
}

// The page your level hunts on.
function pageFor(level) {
    return PAGES.find((page) => page.min !== undefined && level >= page.min && level <= page.max)?.id || '1';
}

let heroEvent;
function lastHero() {
    if (heroEvent !== undefined) return heroEvent;
    try { heroEvent = invoke('GameServer/Events/LastHero/LastHero'); } catch (error) {
        if (error?.code !== 'MODULE_NOT_FOUND') utils.infoWarn('SoloTeleport', 'Last Hero lock off: %s', error.message);
        heroEvent = null;
    }
    return heroEvent;
}

function inDuel(actor) {
    try { return !!invoke('GameServer/World/ArenaDuelService').duelForActor(actor); } catch { return false; }
}

// Why the character cannot teleport now, or ''.
function refusal(session, actor) {
    if (actor.isDead?.()) return 'You cannot teleport while dead.';
    if (actor.state?.fetchCombats?.()) return 'Not in combat: wait a few seconds after the fight.';
    if (actor.state?.fetchCasts?.()) return 'Not while casting.';
    if (invoke('GameServer/Karma').closesTowns(actor.fetchKarma?.())) return 'Not with karma: the gatekeepers turn you away.';
    if (Number(actor.fetchPrivateStoreType?.() || 0) > 0) return 'Close your private store first.';
    if (session.activeTrade) return 'Finish your trade first.';
    if (inDuel(actor)) return 'Not during a duel.';
    if (lastHero()?.buffsLocked?.(actor)) return 'Not during Last Hero.';
    return '';
}

function teleport(session, place) {
    const actor = session.actor;
    const reason = refusal(session, actor);
    if (reason) return { page: place.page, message: reason, error: true };
    const go = () => invoke(path.actor).teleportTo(session, actor, { ...place.loc });
    if (config().teleportFree || place.price <= 0) {
        go();
        return { page: place.page, message: `Teleported to ${place.name}.` };
    }
    const adena = actor.backpack?.fetchItemFromSelfId?.(57);
    if (!adena || adena.fetchAmount() < place.price) {
        return { page: place.page, message: `${place.name} costs ${place.price.toLocaleString('en-US')} Adena.`, error: true };
    }
    actor.backpack.deleteItem(session, adena.fetchId(), place.price, go);
    return { page: place.page, message: `Teleported to ${place.name} for ${place.price.toLocaleString('en-US')} Adena.` };
}

// Board action "_bbssolo tp <action> [arg]": page <id> | go <place id>. Resolves the tab's state.
async function act(session, action = '', arg = '') {
    if (action === 'page') return { page: PAGES.some((page) => page.id === arg) ? arg : undefined };
    if (action !== 'go') return {};
    const place = catalog().byId.get(String(arg));
    if (!place) return { message: 'That place is not on the list.', error: true };
    try {
        return teleport(session, place);
    } catch (error) {
        invoke('FailureLog')?.note?.('solo.teleport', error);
        return { page: place.page, message: 'The teleport failed. Try again.', error: true };
    }
}

// ---------- board ----------

function statusRow(actor, state) {
    const town = TownRespawn.getClosestTown(actor.fetchLocX(), actor.fetchLocY(), actor.fetchLocZ());
    const color = state.error ? Html.COLOR.danger : Html.COLOR.ok;
    return `<table width=${W}><tr><td width=6></td><td width=38 height=36><img src="${ICON}" width=32 height=32></td>`
        + `<td width=270 align=left>${Html.font('Teleport', Html.COLOR.title)}<br1>${Html.font(`Lv ${actor.fetchLevel?.() || 1}, near ${town.name}`, Style.SOFT)}</td>`
        + `<td width=290 align=right>${state.message ? Html.font(state.message, color) : ''}</td><td width=6></td></tr></table>`;
}

// Two rows of four page buttons: the client draws a button 83 wide whatever its cell, so eight
// in one row (664) would not fit the window.
const PER_ROW = 4;

function pageTabs(activeId) {
    const width = Math.floor(W / PER_ROW);
    const button = (page) => {
        const fore = page.id === activeId ? Html.TEXTURE.defaultButtonDown : Html.TEXTURE.defaultButton;
        return `<td width=${width} align=center><button value="${page.label}" action="bypass ${T(`page ${page.id}`)}" width=${Style.BUTTON_WIDTH} height=21 `
            + `back="${Html.TEXTURE.defaultButtonDown}" fore="${fore}"></td>`;
    };
    const rows = [];
    for (let i = 0; i < PAGES.length; i += PER_ROW) rows.push(`<tr>${PAGES.slice(i, i + PER_ROW).map(button).join('')}</tr>`);
    return `<table width=${W}>${rows.join('')}</table>`;
}

const kilo = (price) => (price >= 1000 ? `${Math.round(price / 100) / 10}k` : String(price));

// One line per place in two columns: its name to click, its levels (and its fee when paid).
function placeList(places) {
    const paid = !config().teleportFree;
    const half = Math.floor(W / 2);
    const nameWidth = paid ? 190 : 230;
    const cell = (place) => {
        if (!place) return `<td width=6></td><td width=${nameWidth}></td><td width=${half - 6 - nameWidth}></td>`;
        const levels = place.levels ? `Lv ${place.levels.low === place.levels.high ? place.levels.low : `${place.levels.low}-${place.levels.high}`}` : '';
        const fee = paid && place.price > 0 ? `  ${kilo(place.price)}` : '';
        return `<td width=6></td><td width=${nameWidth} align=left height=20><a action="bypass ${T(`go ${place.id}`)}">${Html.esc(place.name)}</a></td>`
            + `<td width=${half - 6 - nameWidth} align=left>${Html.font(`${levels}${fee}`, Style.SOFT)}</td>`;
    };
    const rows = Math.ceil(places.length / 2);
    const lines = [];
    for (let i = 0; i < rows; i++) lines.push(`<tr>${cell(places[i])}${cell(places[i + rows])}</tr>`);
    return `<table width=${W}>${lines.join('')}</table>`;
}

function pageBody(pageId) {
    const { places } = catalog();
    if (pageId === 'towns') {
        return Style.heading('Towns') + placeList(places.filter((place) => place.kind === 'town').sort((a, b) => a.name.localeCompare(b.name)))
            + Style.heading('Places') + placeList(places.filter((place) => place.kind === 'place').sort((a, b) => a.name.localeCompare(b.name)));
    }
    if (pageId === 'dungeons') {
        // In the C4 order (Sacrifice to the Disciples, the Heretics to the Forbidden Path), easiest first.
        const dungeons = places.filter((place) => place.kind === 'dungeon').sort((a, b) => Number(a.id.slice(2)) - Number(b.id.slice(2)));
        return Style.heading('Necropolises') + placeList(dungeons.filter((place) => /Necropolis/.test(place.name)))
            + Style.heading('Catacombs') + placeList(dungeons.filter((place) => /Catacomb/.test(place.name)));
    }
    const page = PAGES.find((entry) => entry.id === pageId);
    const list = places.filter((place) => place.page === pageId);
    return Style.heading(`Hunting grounds for ${page.label}`)
        + (list.length ? placeList(list) : `<table width=${W}><tr><td width=6></td><td width=604 align=left height=20>${Html.font('No gatekeeper goes there.', Style.SOFT)}</td></tr></table>`);
}

// The Teleport tab body; SoloHelper adds the window chrome and tabs.
function boardBody(session, state = {}) {
    const actor = session.actor;
    const pageId = PAGES.some((page) => page.id === state.page) ? state.page : pageFor(Number(actor.fetchLevel?.() || 1));
    return statusRow(actor, state) + pageTabs(pageId) + pageBody(pageId);
}

// Local chat ".teleport" / ".tp": opens the tab. True when handled.
function command(text) {
    return /^\.(teleport|tp)$/i.test(String(text || '').trim());
}

function reset() {
    cache = null;
}

module.exports = { PAGES, PLACES, ROWS, catalog, pageFor, shortName, refusal, act, boardBody, command, reset };
