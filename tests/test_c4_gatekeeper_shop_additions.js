'use strict';
// C4 gatekeeper and shop fix (data/Npcs/c4_gatekeeper_additions.json, c4_shop_additions.json):
// the gatekeepers that stood with no list now teleport, every added destination resolves, the
// shops that sold nothing sell, and no row breaks the shop rules (D+ shots stay with crafters,
// no boat tickets, no item L2Solo has no template for).
const assert = require('node:assert/strict');
require('./helpers/databaseIsolation');
require('../src/Global');
const Data = invoke('GameServer/DataCache'); Data.init();
const Index = require('../src/GameServer/Item/ItemTemplateIndex');
const Gatekeepers = require('../src/GameServer/World/C4GatekeeperTeleports');
const Shops = require('../src/GameServer/World/Generics/NpcShopBuyLists');
const gateAdditions = require('../data/Npcs/c4_gatekeeper_additions.json');
const shopAdditions = require('../data/Npcs/c4_shop_additions.json');

// Angelina (Giran Harbor), Minerva (Hardin's Academy), the Ivory Tower floors, Tiramisa (ruins exit).
for (const npc of [7878, 7836, 7716, 7719, 7722, 7727, 7429]) {
    assert(Gatekeepers.lists[npc]?.length > 0, `gatekeeper ${npc} has a list`);
    assert(Gatekeepers.html(npc), `gatekeeper ${npc} shows its teleport page`);
    assert(Gatekeepers.menu(npc, false), `gatekeeper ${npc} shows its menu`);
}
const harbor = Gatekeepers.lists[7878].map(([, label]) => label);
assert.deepEqual(harbor, ['The Town of Giran', 'The Town of Dion', 'Heine'], 'Giran Harbor: the C4 list');
assert.equal(Gatekeepers.destination(7006, 1003), null, 'Roxxy keeps its interior Elven Ruins route, not the surface entrance');
const exit = Gatekeepers.destination(7429, Gatekeepers.lists[7429][0][0]);
assert(Math.hypot(exit.locX + 113490, exit.locY - 235526) < 1500, 'Tiramisa takes you out beside Siff, on Talking Island');
for (const [npc, rows] of Object.entries(gateAdditions.lists)) for (const [id] of rows) {
    const to = Gatekeepers.destination(Number(npc), id);
    assert(to && [to.locX, to.locY, to.locZ].every(Number.isFinite), `gatekeeper ${npc} destination ${id} resolves`);
}
// The old lists keep their own rows, first and unchanged.
assert.equal(Gatekeepers.lists[7006][0][1], 'The Village of Gludin');

const SHOTS = new Set([1463, 1464, 1465, 1466, 1467, 2510, 2511, 2512, 2513, 2514, 3948, 3949, 3950, 3951, 3952]);
for (const [npc, rows] of Object.entries(shopAdditions)) {
    assert(Number(npc) < 12000, `${npc}: town shops only, no castle staff`);
    const sold = new Set(Shops.fetchForNpc(Number(npc)).map(row => Number(row.selfId)));
    for (const [selfId, price] of rows) {
        const item = Index.find(Data.items, selfId);
        assert(item, `${npc}: item ${selfId} has a template`);
        assert(!SHOTS.has(selfId), `${npc}: no D+ shots (${selfId})`);
        assert(!/boat ticket/i.test(item.template.name), `${npc}: no boat tickets`);
        assert(price > 0, `${npc}: ${item.template.name} has a price`);
        assert(sold.has(selfId), `${npc} sells ${item.template.name}`);
    }
}
// The shops that sold nothing: the Ivory Tower's four and Tyra in the Dark Elven Village.
for (const npc of [7163, 7164, 7165, 7166, 7420]) assert(Shops.fetchForNpc(npc).length > 10, `shop ${npc} sells`);
assert(Shops.npcIds().includes(7166), 'Wesley is a seller the bots see');
console.log('PASS C4 gatekeeper and shop additions: lists for the empty gatekeepers, every destination resolves, the empty shops sell');
