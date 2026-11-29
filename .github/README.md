# L2Solo - solo fork

A personal fork of **[pmbstyle/L2Solo](https://github.com/pmbstyle/L2Solo)**, the Lineage II C4 (Scions of Destiny) local server with a living bot world. This fork is played solo, and its changes make the bots more human and solo play smoother. Everything stays in Chronicle 4: nothing from C5 or Interlude.

- `solo` (this branch): upstream `develop` plus every change listed below
- `main` and `develop`: untouched mirrors of upstream
- `fix/...` and `feat/...`: one change each, written so it can go back upstream as a PR
- `mine/...`: personal changes for solo play

Every setting below is optional. They go in `config/local.ini`, which git ignores; create the file if you don't have it.

## Living bots in game

The goal: bots that feel like people. Each one has its own personality, remembers you, wants things, reacts to what happens around it and gets smarter over time. The title above every bot shows its level, a face for what it thinks of you, and what it needs or is doing, live. Every shot is from real play.

**Out hunting.** A stranger shows what it's doing. When you take a bot's mob, it tells you so.

![Bots hunting, one telling you to find your own mob](../solo/showcase/mood-hunting.png)

**It comes for you, and its face says so.**

![A bot that Attacks you, with an angry face](../solo/showcase/mood-attacks.png)

**A fight draws a watcher, while the others keep hunting.**

![A bot that Watches a fight, two Hunting](../solo/showcase/mood-watches.png)

**After the fight, each one says what it needs:** one wants a heal, one lies dead asking for a res, and the watcher is still watching.

![Heal me, Res pls and Watches](../solo/showcase/mood-heal-res.png)

**Taking a break, and heading out to its spot.**

![A wary bot Resting](../solo/showcase/mood-resting.png) ![A bot teleporting To spot](../solo/showcase/mood-to-spot.png)

**Pick a fight with a group, and they all come for you** (the one-word style, `moodTitleFaces = false`).

![Three bots that Fight you](../solo/showcase/mood-fights-you.png)

All the bot AI mods together, with one install block: [Living Bots](https://github.com/Arturas-Salivonas/L2Solo/blob/feat/living-bots/solo/guides/LIVING_BOTS.md).

## All modifications

**Want only some of them on your own L2Solo?** Each one installs on its own: [L2Solo mods: take only what you want](../solo/guides/MODS.md).

### 1. Solo Helper on Alt+B (`mine/solo-buffer`)
A full-width Community Board window for solo play. [Install guide for other servers](https://github.com/Arturas-Salivonas/L2Solo/blob/mine/solo-buffer/solo/guides/SOLO_HELPER.md).
- **Buffer tab:**
  - 85 C4 buffs at max level plus the 4 summoner servitor buffs (Blessing and Gift of Queen, Blessing and Gift of Seraphim), in 7 tabs with skill icons.
  - Presets: Tank, Fighter, Mage, Support and My set.
  - Every buff lasts 60 minutes and survives a relog or a server restart; a red Remove takes one off.
  - Full HP/MP/CP in one click, your servitor's HP and MP too.
- **Buff slots:** 20 as in C4, or up to 28 for you. Bots keep 20.
- **Teleport tab:** every place a C4 gatekeeper sends you to, from anywhere: the towns and places, 45 hunting grounds by recommended level (Lv 1-20, 20-30, 30-40, 40-50, 50-60, 60+) with their mobs' levels, Cruma Tower and Antharas' Lair among them, and a Catacombs page with every necropolis and catacomb. Opens on your level; free, or the C4 fee. `.tp` in chat opens it.
- **Adena tab:** quick buttons from +10k to +1kkk, any typed amount (`250k`, `5kk`, `1b`), or `.adena 5kk` in chat.
- **Class tab:** change class at level 20, 40 and 76 without the quests, from your race's C4 class tree (your path marked, cards for the next classes, a confirm step). `.class` in chat opens it.
- **Market Board** is one tab away. `.buffer` in chat opens the window too.
- **Settings** (`[SoloHelper]`): `enabled`, `altB`, `buffMinutes`, `window`, `adena`, `classChange`, `buffSlots`, `teleport`, `teleportFree`.

### 2. Living Bots: all the bot AI in one mod (`feat/living-bots`)
Bots that feel like people: [guide, screenshots and one install](https://github.com/Arturas-Salivonas/L2Solo/blob/feat/living-bots/solo/guides/LIVING_BOTS.md).
- **Mood titles:** every bot's title shows its level, a face for what it thinks of you and what it needs or does: `Lv20 :) Hunting`, `Lv31 >:( Attacks`, `Lv14 Res pls`, `Lv15 To spot`.
- **Moments:** bots near you say thanks for a heal, buff or res, "ding" on a level-up and "nice drop!" in local chat.
- **Allies jump in:** attack a bot and its clanmates, friends, a justice-minded bot (if you're a PK) or now and then a stranger may take its side; each checks it can win, at most 3 join. Bots that like you defend you, and a hurt bot calls for help.
- **Gossip, fear and bravado:** PK a bot and the town hears of it; bots grow wary of you, then afraid, and some back away while bold ones talk back. Help bots and strangers start out friendlier.
- **Revenge, PK bots, manhunts:** bots act on grudges once you come close; PvP-minded bots (level 20+) pick on lone, busy or hurt players; a bot you kill may come back for you.
- **Rivalries:** kill-steals and kills between bots become grudges: arguments when they meet, sometimes a fight.
- **Town attention:** gz when you level up, PKs called out by name, fights draw watchers.
- **Free loot, word of mouth:** bots pick up ownerless items, and trusted bots share their best spots.
- **Smarter hunting:** bots hunt monsters within 5 levels below them (parties up to 5 above too), leave grey ground for the spot they chose, look for a party when no spot fits them alone, and a bot that died at a spot twice warns its friends.
- **They look after each other:** a rich bot helps a struggling clanmate or friend with Adena, spare gear goes to a clanmate or friend who would wear it, and a party keeps its place while a member goes to town to sell.
- **Party when it pays:** a bot that does well alone stays solo; one that would do better in a party on stronger ground asks for one there and shouts its LFP in trade chat. Parties learn which class mix earns most at each spot and level and recruit by it, trying a new mix now and then. Lone wolves hunt alone until a clan brings them in.
- **Gear and money sense:** live and background bots score gear the same way (enchant, attack speed, crit), loot goes to the bot that would wear it, and a windfall wakes a bot's shopping plan.
- **World legacy:** a bot wipe saves what the world learned; the same bots come back and remember players by name.
- **Settings** (`[BotPopulation]`): `botMoodTitles`, `moodTitleFaces`, `botMoments`, `allyDefenseEnabled`, `allyDefenseRate`, `gossipEnabled`, `nerveEnabled`, `rivalriesEnabled`, `spotDangerEnabled`, `legacyFeelingsEnabled`, `pkBotsEnabled`, `pkRate`, `pkMinLevel`, `manhuntEnabled`, `manhuntRate`, `manhuntMinutes`, `freeLootEnabled`, `patronageEnabled`, `handMeDownsEnabled`, `partyShoppingTrips`, `lfpShoutsEnabled`, `partyMixLessons`, `partyMixExplore`, `townAttentionEnabled`, `wordOfMouthEnabled`, `worldLegacyEnabled`.

### 3. Last Hero: a 100-fighter free-for-all at the Coliseum (`feat/last-hero`)
An automatic PvP event. [Guide and install](https://github.com/Arturas-Salivonas/L2Solo/blob/feat/last-hero/solo/guides/LAST_HERO.md).
- **Every 2 hours** (or Start now): you and bot fighters, up to 100, land on random spots of the C4 Coliseum floor. No parties.
- **Buff draft:** all buffs off, everyone gets Wind Walk, Haste and Acumen, then you pick 3 of 10 random buffs in a dialog; every bot gets 3 at random.
- **Everyone for themselves** after 60 seconds. Bots are copies of real bots near your level (every class gets places), with their gear and skills.
- **The last one standing** wins 10kk Adena (you set the prize: Adena and items) and the C4 Hero aura. The winner's kills and the top 5 by kills are announced, and the crowd reacts in chat. No EXP loss, drops or karma; everyone goes back after.
- **Alt+B > Last Hero** (with the Solo Helper) or `.lasthero` in chat. Settings in `[LastHero]`.

### 4. Starter villages sell the C4 robe set (`fix/starter-village-robes`)
Jackson (Talking Island), Payne (Elven Village) and Ariel (Dark Elven Village) now sell the ten No-Grade robe pieces at C4 prices, as the Orc and Dwarven villages already did. Checked against two C4 server datapacks, Lisvus and L2J Mobius. [Guide](https://github.com/Arturas-Salivonas/L2Solo/blob/fix/starter-village-robes/solo/guides/STARTER_ROBES.md).

### 5. Closing the server window saves the world (`fix/console-close-drain`)
A bug fix. Closing the console window used to kill the server before it saved, losing recent progress. Now closing the window saves first, like Stop and Ctrl+C. [Guide](https://github.com/Arturas-Salivonas/L2Solo/blob/fix/console-close-drain/solo/guides/CONSOLE_CLOSE.md).

### 6. Buffs survive a server restart (`fix/shutdown-saves-player-status`)
A bug fix. A server stop never saved the players still online, so after a restart you logged in with no buffs and your HP and MP from your last logout. Now the stop saves every online player first, and a saved buff keeps the time it had left: as in C4, the clock doesn't run while you're offline. [Guide](https://github.com/Arturas-Salivonas/L2Solo/blob/fix/shutdown-saves-player-status/solo/guides/RESTART_BUFFS.md).

### 7. Same-kind buffs replace each other (`fix/buff-stack-groups`)
A bug fix. In C4 two buffs of one kind can't be on you at once, but this server left 21 kinds without that rule: Focus stacked with Chant of Predator, Death Whisper with Chant of Rage, Vampiric Rage with Chant of Vampire, and more. Now the new one replaces the old unless the old is stronger, by C4's own levels (from the L2J Mobius C4 datapack). [Guide](https://github.com/Arturas-Salivonas/L2Solo/blob/fix/buff-stack-groups/solo/guides/BUFF_STACKING.md).

### 8. C4 gatekeepers and shops (`fix/c4-gatekeepers-shops`)
A data fix from strict C4 (L2J Lisvus, cross-checked with L2J Mobius). Seven gatekeepers stood with no teleports: Angelina (Giran Harbor), Minerva (Hardin's Academy), the four Ivory Tower floor gatekeepers and Tiramisa, the way out of the Elven Ruins on Talking Island. Now they teleport; the other town gatekeepers already matched C4. The shops were seeded from Chronicle 2 lists, so 37 sellers gain 351 C4 items at C4 prices: the Ivory Tower's four shops and Tyra (Dark Elven Village) sold nothing, Goddard and Rune sell 77 more weapons each, Giran 36 more armor pieces, every town Curse spellbooks, Magic Haste Potions and Waking Scrolls. Includes the starter robes fix. [Guide](https://github.com/Arturas-Salivonas/L2Solo/blob/fix/c4-gatekeepers-shops/solo/guides/C4_GATEKEEPERS_SHOPS.md).

### 9. One-click Play (`solo/Play L2Solo.cmd`)
Double-click it to open the browser launcher and start the server at your last rate. `npm run start` still works the same.

### 10. Fork tools (`solo/fork.js`)
`status`, `sync`, `new`, `land`, `pr`, `backup` and `restore` keep upstream updates and these changes apart, and never lose work. See [solo/README.md](../solo/README.md).

## Changelog

### 2026-11-29
- **Hordes of Aden (first playable version):** `.hordes` starts a survivors-style run in the Coliseum: growing waves, an elite every 75 s, a boss at minute 5, Seal Stones that fly to you and a relic pick each run level; survive 10 minutes. It gives and costs nothing outside the run; `[Hordes] enabled = false` turns it off.
- **Living Bots:** bots travel to their spot like players: their town gatekeeper's real C4 teleport (Gludin to Langk Lizardman Dwelling), then on foot; a Scroll of Escape lands in town. Before, a party you killed was teleported back beside you 30 seconds after its town restart; now it comes running from the teleport point about a minute later. The summary line counts the runs (`spotRuns=`).
- **Solo Helper:** a Teleport tab on Alt+B with every C4 gatekeeper destination: towns and places, and the hunting grounds by recommended level, the page for your level first; Cruma Tower and Antharas' Lair too, and a Catacombs page with all 8 necropolises and 6 catacombs, each at its Ziggurat gatekeeper. The buffer gets its Remove back (in red under each active buff) and loses the level lines under the names.
- **Mod patches:** `git apply` with `--exclude="solo/guides/*"`: the Last Hero patch carries its guide's screenshots, which a patch can't rebuild, so a fresh patch install stopped on them. The Last Hero guide also says how to update an older install.
- **Last Hero:** the tab shows the last 5 winners in full: the board window can't scroll, so the hero now sits beside the most kills and rows 4 and 5 no longer fall off the bottom.
- **C4 gatekeepers and shops:** seven gatekeepers that had no teleports now teleport (Giran Harbor, Hardin's Academy, the Ivory Tower floors, the Elven Ruins exit on Talking Island), and the shops sell 351 C4 items they lacked, at C4 prices (the Ivory Tower and Tyra sold nothing; Goddard and Rune +77 weapons each). Strict C4 data from L2J Lisvus.
- **Living Bots:** no more stuck parties: a party formed while its leader rested in town sat there for good (25 bots in one world, some for two days); now the leader walks out to its party or the party goes on without it. The server summary line counts bots that stop moving (`stalled=`) and names the longest one.
- **Living Bots:** a bot that can wear C but is hours of farming away from a C weapon buys a clearly better D weapon to get by (a level-45 archer swaps its Long Bow for a 1M Gastraphetes), then saves on for C.

### 2026-11-28
- **Living Bots:** rich bots buy better gear: a party member that can pay for a better piece of its grade goes to town for it on a return ticket while its party hunts on (a level-22 mage with 5M went from no-grade gear to a full D set), and stays with its party when its own plan still saves the money; a bot saving for its next grade still buys the best weapon of its grade on sale (a level-33 archer with 5.4M swapped the weakest D bow for a Strengthened Long Bow); money is worth less to a bot holding weeks of income, and a funded upgrade worth more than its next hour of hunting sends it to town; no more hunting for a price a bot already holds.
- **Living Bots:** a party's healer and buffer let its members hunt ground they could not solo, in the bots' party forecast (a healer lends 3 levels, a buffer 1).
- **Living Bots:** a party that would not pay on its asker's spot is weighed again on stronger ground a party of its level can take, and forms there when it pays (at levels 20-30 solo usually still wins; it matters as monsters get stronger).
- **Living Bots:** a party moving off easy ground now lands on fitting ground (83% of the time on a world copy, from 36%); solo bots look for a new spot once theirs is 5 levels below them; solo bots hear an LFP of their level and region; the solo-vs-party choice weighs both sides fairly and reads what parties really earned; a rich bot's own purchases are no longer refused.
- **Living Bots:** bots weigh a party on stronger ground against their solo hunt and ask for one when it pays, with an LFP shout in trade chat; parties learn which class mix works at each spot and level; lone wolves stay solo until they join a clan.
- **Last Hero:** a background bot that wins is paid too (its prize waits for its next save), and prizes owed from earlier events are paid.
- **Living Bots:** bots stop farming monsters far below them and look for a party instead, whatever their class; parties that settled on easy ground move on.
- **Living Bots:** rich bots help struggling clanmates and friends with Adena, spare gear goes to a clanmate or friend who would wear it, and a party keeps its place while a member goes to town.
- **Living Bots:** one gear score for live and background bots (enchant, attack speed, critical rate), loot goes to the bot that would wear it, and a windfall wakes a bot's shopping plan.

### 2026-11-27
- **Last Hero:** a 100-fighter free-for-all at the Coliseum every 2 hours: buff draft (pick 3 of 10), top 5 by kills, crowd chatter, the Hero aura and a prize you set; a Last Hero tab in Alt+B.
- **Solo Helper:** Class tab - change class at 20, 40 and 76 from the C4 class tree, or `.class` in chat.
- **Fix:** same-kind buffs (Focus and Chant of Predator, Death Whisper and Chant of Rage, Vampiric Rage and Chant of Vampire...) replace each other, as in C4.
- **Living Bots:** bots hunt within 5 levels below them (parties up to 5 above), leave grey ground, and take no spot or easy fights on it; WTB/WTS demand removed; all the bot mods in one place, guides in each mod's branch.
- **Living Bots:** one mod for all the bot AI, plus allies, friends defending you, calls for help, gossip, fear and bravado, rivalries, smarter party spots, spot warnings and feelings across a wipe.
- **Fix:** a server stop saves online players' HP, MP, CP and buffs, and a saved buff keeps its time left while you're offline, as in C4.
- **Solo Helper:** Full HP/MP/CP button, the Active row and My class preset gone, the Dominator buffs in the Overlord tab, Chant of Victory in Special.
- **Mood titles:** faces, what a bot needs, where it really is (no more "Hunting" while standing in town), and moments in chat.
- **Mood titles** show live state and activity (Fights you, Angry, Hunting, Looting) instead of mostly Neutral.
- **Mood titles:** level and opinion above every bot.
- **Solo Helper:** buff slots fall back safely to 20 on hand installs.
- **Solo Helper:** the 4 summoner servitor buffs in a new Special tab, plus buff slots up to 28.
- **World legacy:** bots remember across a wipe.
- **Starter villages** sell the C4 robe set.
- **Word of mouth:** bots share hunting spots.
- **WTB lines** count as market demand.
- **Town attention:** gz, PK calls, fight watchers, and the restless-mood fix.
- **Free loot:** bots pick up ownerless items.
- **Solo Helper:** board buttons at the width the C4 client draws.
- **Bot vendettas:** the revenge fix, PK bots, personal manhunts and the walk-up.
- **Solo Helper:** Adena tab.
- **Fix:** closing the server window saves the world.
- **One-click Play** launcher.
- **Solo Helper:** full-width Community Board with skill icons.
- **Solo Helper:** first version (Alt+B buffer).
- **Fork workflow:** solo branch, fork tool, C4 reference and bot AI docs.

## Upstream

- **The good changes go back upstream as PRs.** Their PR texts are ready in [solo/prs/](../solo/prs/).
- **Blocked for now:** pmbstyle/L2Solo currently accepts PRs only from prior contributors, so they wait for the maintainer to open that up.

**Guides**
- [Living Bots: bots that feel like people](https://github.com/Arturas-Salivonas/L2Solo/blob/feat/living-bots/solo/guides/LIVING_BOTS.md). The bot AI mods together: what they do, screenshots, one install block and the plans.
- [Last Hero: a 100-fighter free-for-all at the Coliseum](https://github.com/Arturas-Salivonas/L2Solo/blob/feat/last-hero/solo/guides/LAST_HERO.md). How the event works, settings and install.
- [L2Solo mods: take only what you want](../solo/guides/MODS.md). Every modification with its own install line and patch link.
- [Solo Helper: 1-hour buffs, Adena and class change on Alt+B](https://github.com/Arturas-Salivonas/L2Solo/blob/mine/solo-buffer/solo/guides/SOLO_HELPER.md). A buffer, Adena and class change window for solo play, with install steps for any L2Solo copy.

**Workflow and tools:** [solo/README.md](../solo/README.md)
**Upstream's README** (download, setup, in-game commands): [README.md](../README.md)

All credit for L2Solo goes to its authors. This fork follows the same Apache 2.0 license.
