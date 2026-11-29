'use strict';
// Solo Helper Teleport tab (SoloTeleport.js): every C4 city gatekeeper destination from Alt+B,
// towns on one page, hunting grounds by recommended level on the others; each page fits the
// board window (it does not scroll); a teleport follows the gatekeeper's rules.
const assert = require('assert');

require('../src/Global');
// The checks run on the defaults: a player's own config/local.ini must not move them.
global.options.default.SoloHelper = {};

const SoloTeleport = invoke('GameServer/Solo/SoloTeleport');
const SoloHelper = invoke('GameServer/Solo/SoloHelper');
const ShowBoard = invoke('GameServer/Solo/ShowBoardPacket');
const Gatekeepers = invoke('GameServer/World/C4GatekeeperTeleports');
const Generics = invoke(path.actor);

const teleports = [];
const originalTeleport = Generics.teleportTo;
Generics.teleportTo = (session, actor, to) => { teleports.push(to); };

function player(options = {}) {
    let adena = options.adena ?? 0;
    const actor = {
        fetchId: () => 268480009,
        fetchName: () => 'Traveller',
        fetchLevel: () => options.level ?? 34,
        fetchLocX: () => 83400, fetchLocY: () => 147943, fetchLocZ: () => -3404,
        fetchKarma: () => options.karma ?? 0,
        fetchPrivateStoreType: () => options.store ?? 0,
        isDead: () => options.dead === true,
        state: { fetchCombats: () => options.combat === true, fetchCasts: () => false },
        backpack: {
            fetchItemFromSelfId: (id) => (id === 57 && adena > 0 ? { fetchId: () => 1, fetchAmount: () => adena } : null),
            deleteItem(_session, _id, amount, done) { adena -= amount; done(); }
        }
    };
    return { actor, adena: () => adena, sent: [], dataSendToMe(packet) { this.sent.push(packet); } };
}
const withOptions = async (options, run) => {
    global.options.default.SoloHelper = options;
    try { return await run(); } finally { global.options.default.SoloHelper = {}; }
};

(async () => {
    try {
        // ---------- the places ----------
        const { places, byId } = SoloTeleport.catalog();
        const named = (name) => places.find((place) => place.name === name);
        assert(places.length >= 60, `the C4 city gatekeepers' destinations (${places.length})`);
        for (const place of places) {
            assert(place.name.length <= 30, `${place.name}: one line in its column`);
            if (place.custom) continue;
            const [npc, id] = place.id.split('-').map(Number);
            const to = Gatekeepers.destination(npc, id);
            assert(to && to.locX === place.loc.locX && to.locY === place.loc.locY, `${place.name} is a real gatekeeper destination`);
        }
        // Cruma Tower and Antharas' Lair (no C4 city gatekeeper goes there), on their own entrances.
        const cruma = named('Cruma Tower');
        assert.deepStrictEqual(cruma.loc, invoke('GameServer/World/C4CrumaTowerTeleports').DESTINATIONS.get(22), 'Cruma: its C4 ground point by Mozella');
        assert.strictEqual(cruma.page, '40', 'Cruma Tower: Lv 40-50 (its floors, not the marsh outside)');
        const antharas = named("Antharas' Lair");
        assert(antharas && Math.hypot(antharas.loc.locX - 131355, antharas.loc.locY - 114451) < 10, "Antharas' Lair: its mouth off Dragon Valley");
        assert.strictEqual(antharas.page, '60', "Antharas' Lair: Lv 60+");
        // Every necropolis and catacomb on the Catacombs page, in its entrance hall, with no levels.
        const Dungeons = invoke('GameServer/World/C4SevenSignsDungeonTeleports').DUNGEONS;
        const dungeons = places.filter((place) => place.page === 'dungeons');
        assert.strictEqual(dungeons.length, Dungeons.length, `all ${Dungeons.length} Seven Signs dungeons`);
        for (const dungeon of Dungeons) {
            const place = named(dungeon.name);
            assert(place && place.page === 'dungeons' && place.levels === null, `${dungeon.name}: on the Catacombs page, no levels`);
            assert.deepStrictEqual([place.loc.locX, place.loc.locY, place.loc.locZ], dungeon.inside.destination, `${dungeon.name}: in front of its Ziggurat`);
        }
        assert(!places.some((place) => place.page !== 'dungeons' && /Necropolis|Catacomb/.test(place.name)), 'no dungeon on a level page');
        assert.strictEqual(new Set(places.map((place) => place.name)).size, places.length, 'no two places share a name');
        const towns = places.filter((place) => place.kind === 'town').map((place) => place.name);
        for (const town of ['Talking Island', 'Gludin', 'Giran', 'Aden', 'Rune', 'Goddard', 'Dark Elven Village']) {
            assert(towns.includes(town), `${town} is on the Towns page`);
        }
        assert.strictEqual(named('Ivory Tower').kind, 'place', 'the Ivory Tower is a place, not a hunting ground');
        assert.strictEqual(named('Langk Lizardman Dwelling').page, '20', 'Langk: Lv 20-30');
        assert.strictEqual(named('Plains of the Lizardmen').page, '30', 'Plains of the Lizardmen: Lv 30-40');
        assert.strictEqual(named('Dragon Valley').page, '50', 'Dragon Valley: Lv 50-60');
        assert.strictEqual(named('Varka Silenos Stronghold').page, '60', 'Varka: Lv 60+');
        assert(named('Enchanted Valley, South') && named('Rune Guild'), 'long names are shortened');
        assert(named('Neutral Zone (Dark Elven)') && named('Neutral Zone (Elven)'), 'two Neutral Zones, told apart by their gatekeeper\'s town');
        for (const place of places.filter((entry) => entry.kind === 'hunt')) {
            assert(place.levels.low <= place.levels.mid && place.levels.mid <= place.levels.high, `${place.name}: its levels in order`);
        }
        // Every page fits the window: two columns of at most ROWS lines (Towns: towns and places).
        for (const page of SoloTeleport.PAGES) {
            const half = (list) => Math.ceil(list.length / 2);
            const rows = page.id === 'towns' ? half(places.filter((p) => p.kind === 'town')) + half(places.filter((p) => p.kind === 'place'))
                : page.id === 'dungeons' ? half(dungeons.filter((p) => /Necropolis/.test(p.name))) + half(dungeons.filter((p) => /Catacomb/.test(p.name)))
                : half(places.filter((p) => p.page === page.id));
            assert(rows <= SoloTeleport.ROWS, `${page.label}: ${rows} rows fit the window`);
        }
        assert.deepStrictEqual([1, 19, 20, 34, 49, 61, 80].map(SoloTeleport.pageFor), ['1', '1', '20', '30', '40', '60', '60']);

        // ---------- the board ----------
        const session = player({ level: 34 });
        const page = await SoloHelper.handleBoard(session, ['tp']);
        assert(page.includes('Hunting grounds for Lv 30-40'), 'it opens on your level');
        assert(page.includes(`bypass _bbssolo tp go ${named('Plains of the Lizardmen').id}"`), 'its hunting grounds to click');
        for (const entry of SoloTeleport.PAGES) assert(page.includes(`bypass _bbssolo tp page ${entry.id}"`), `a ${entry.label} button`);
        assert(page.includes('bypass _bbssolo tp"'), 'a Teleport tab');
        assert(page.includes('Lv 34, near'), 'your level and where you are');
        for (const entry of SoloTeleport.PAGES) {
            const html = await SoloHelper.handleBoard(session, ['tp', 'page', entry.id]);
            assert(html.length < ShowBoard.MAX_LENGTH, `${entry.label} fits the packet (${html.length})`);
            assert((html.match(/<tr>/g) || []).length <= 25, `${entry.label} stays under the client row limit`);
            assert(!html.includes('bgcolor'), 'no grey panels');
        }
        const townsPage = await SoloHelper.handleBoard(session, ['tp', 'page', 'towns']);
        assert(townsPage.includes('>Towns<') && townsPage.includes('>Places<'), 'the Towns page: towns, then places');
        const dungeonPage = await SoloHelper.handleBoard(session, ['tp', 'page', 'dungeons']);
        assert(dungeonPage.includes('>Necropolises<') && dungeonPage.indexOf('Necropolis of Sacrifice') < dungeonPage.indexOf('Necropolis of the Disciples'),
            'the Catacombs page: the necropolises in their C4 order');
        assert(!/Lv \d/.test(dungeonPage.slice(dungeonPage.indexOf('>Necropolises<'))), 'no levels on the Catacombs page');
        // Eight page buttons, four to a row: a row of 83-wide buttons fits the window.
        assert.strictEqual((page.match(/bypass _bbssolo tp page /g) || []).length, 8, 'eight page buttons');
        // Six tabs (Last Hero installed) still fit beside the title: no cell under the 83 a button is drawn at.
        const cells = [...page.slice(0, page.indexOf('</tr>')).matchAll(/<td width=(\d+)/g)].map((m) => Number(m[1]));
        assert(cells.reduce((sum, width) => sum + width, 0) <= 610, 'the tab row fits the window');

        // ---------- a teleport ----------
        const langk = named('Langk Lizardman Dwelling');
        const done = await SoloHelper.handleBoard(session, ['tp', 'go', langk.id]);
        assert.deepStrictEqual(teleports.at(-1), langk.loc, 'to the gatekeeper\'s Langk destination');
        assert(done.includes('Teleported to Langk Lizardman Dwelling.'), 'and says so');
        assert(done.includes('Hunting grounds for Lv 20-30'), 'on that place\'s page');
        const count = teleports.length;
        for (const [options, words] of [[{ dead: true }, 'while dead'], [{ combat: true }, 'Not in combat'], [{ karma: 500 }, 'karma'],
            [{ store: 1 }, 'private store']]) {
            const state = await SoloTeleport.act(player(options), 'go', langk.id);
            assert(state.error && state.message.includes(words), `refused: ${words}`);
        }
        assert.strictEqual(teleports.length, count, 'a refused teleport goes nowhere');
        assert((await SoloTeleport.act(player(), 'go', '1-1')).error, 'an unknown place is refused');

        // The C4 fee when teleportFree = false.
        await withOptions({ teleportFree: 'false' }, async () => {
            const poor = player({ adena: 10 });
            assert((await SoloTeleport.act(poor, 'go', langk.id)).message.includes('costs'), 'not enough Adena');
            const rich = player({ adena: 100000 });
            const paid = await SoloTeleport.act(rich, 'go', langk.id);
            assert(paid.message.includes('for'), 'paid');
            assert.strictEqual(rich.adena(), 100000 - langk.price, 'the cheapest C4 fee');
            const list = await SoloHelper.handleBoard(rich, ['tp', 'page', '20']);
            assert(list.includes('k</font>'), 'the fee shows beside the levels');
        });
        await withOptions({ teleport: 'false' }, async () => {
            const html = await SoloHelper.handleBoard(player(), ['buff']);
            assert(!html.includes('bypass _bbssolo tp"'), 'teleport = false hides the tab');
        });

        assert.strictEqual(SoloHelper.command(player(), '.teleport'), true, '.teleport opens it');
        assert.strictEqual(SoloHelper.command(player(), '.tp'), true, '.tp too');
        console.log('PASS Solo Helper teleport: C4 destinations by level, pages fit the window, gatekeeper rules');
    } finally {
        Generics.teleportTo = originalTeleport;
    }
})().catch((error) => { console.error(error); process.exitCode = 1; });
