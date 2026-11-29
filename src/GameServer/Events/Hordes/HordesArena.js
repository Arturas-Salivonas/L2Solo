'use strict';

// The Coliseum floor (near Aden), where a Hordes run is fought: the C4 arena zone of L2J Lisvus
// (datapack/data/zones/arenaZones.xml, zone 11012 "Coliseum", Z -3500..-3300), flat at Z -3408
// in the server's geodata, walled all round, so the waves come at you from every side and no
// bot walks in. The polygon and the 136 floor points are the Last Hero event's
// (branch feat/last-hero, LastHeroArena.js), kept here so this event stands on its own.

const FLOOR_Z = -3408;
const MIN_Z = -3500;
const MAX_Z = -3300;

const POLYGON = Object.freeze([
    [147784, 45100], [151220, 45100], [151220, 46200], [150960, 46500],
    [150960, 46940], [151220, 47240], [151220, 48200], [147784, 48200],
    [147784, 47240], [148040, 46940], [148040, 46500], [147784, 46200]
].map((point) => Object.freeze(point)));

const CENTER = Object.freeze({ locX: 149500, locY: 46650, locZ: FLOOR_Z });

// 136 points on a 210 grid where geodata finds the floor (Last Hero's spawn grid).
const ROWS = [
    [45400, [150520]],
    [45610, [148420, 148630, 148840, 149050, 149260, 149470, 149680, 149890, 150100, 150310, 150520]],
    [45820, [148210, 148420, 148630, 148840, 149050, 149260, 149470, 149680, 149890, 150100, 150310, 150520, 150730]],
    [46030, [148000, 148210, 148420, 148630, 148840, 149050, 149260, 149470, 149680, 149890, 150100, 150310, 150520, 150730, 150940]],
    [46240, [148210, 148420, 148630, 148840, 149050, 149260, 149470, 149680, 149890, 150100, 150310, 150520, 150730]],
    [46450, [148630, 148840, 149050, 149260, 149470, 149680, 149890, 150100, 150310, 150520]],
    [46660, [148630, 148840, 149050, 149260, 149470, 149680, 149890, 150100, 150310, 150520]],
    [46870, [148630, 148840, 149050, 149260, 149470, 149680, 149890, 150100, 150310, 150520]],
    [47080, [148630, 148840, 149050, 149260, 149470, 149680, 149890, 150100, 150310, 150520]],
    [47290, [148000, 148210, 148420, 148630, 148840, 149050, 149260, 149470, 149680, 149890, 150100, 150310, 150520, 150730, 150940]],
    [47500, [148210, 148420, 148630, 148840, 149050, 149260, 149470, 149680, 149890, 150100, 150310, 150520, 150730, 150940]],
    [47710, [148210, 148420, 148630, 148840, 149050, 149260, 149470, 149680, 149890, 150100, 150310, 150520, 150730]],
    [47920, [148210]]
];
const POINTS = Object.freeze(ROWS.flatMap(([locY, xs]) => xs.map((locX) => Object.freeze({ locX, locY, locZ: FLOOR_Z }))));

function isInside(locX, locY, locZ) {
    const x = Number(locX), y = Number(locY), z = Number(locZ);
    if (![x, y, z].every(Number.isFinite) || z < MIN_Z || z > MAX_Z) return false;
    let inside = false;
    for (let i = 0, j = POLYGON.length - 1; i < POLYGON.length; j = i++) {
        const [xi, yi] = POLYGON[i], [xj, yj] = POLYGON[j];
        if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
}

// Floor points between `min` and `max` from `loc` (a ring around the player), else the farthest ones.
function ring(loc, min, max) {
    const far = (point) => Math.hypot(point.locX - loc.locX, point.locY - loc.locY);
    const inRing = POINTS.filter((point) => far(point) >= min && far(point) <= max);
    return inRing.length ? inRing : [...POINTS].sort((a, b) => far(b) - far(a)).slice(0, 12);
}

module.exports = { FLOOR_Z, POLYGON, CENTER, POINTS, isInside, ring };
