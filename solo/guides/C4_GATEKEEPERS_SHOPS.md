# C4 gatekeepers and shops (L2Solo fix)

A fix for [L2Solo](https://github.com/pmbstyle/L2Solo). Seven gatekeepers stood in the world with no teleports at all, and the NPC shops were seeded from Chronicle 2 lists, so many C4 items were never for sale. This gives them their Chronicle 4 lists, newbie villages included.

Source: [L2J Lisvus](https://gitlab.com/TheDnR/l2j-lisvus), a strict C4 emulator (its gatekeeper pages, teleport table and buylists), cross-checked against L2J Mobius C4.

## What it fixes

### Gatekeepers
- **Angelina, Giran Harbor:** Giran, Dion and Heine.
- **Minerva, Hardin's Academy:** Giran, Oren and Hunter's Village.
- **The Ivory Tower floor gatekeepers** (Cecile, Mariell, Merian, Verona): the other floors and the basement shopping area, and Verona's Oren, Hunter's Village and Aden.
- **Tiramisa, inside the Elven Ruins on Talking Island:** the way back out. Before, only a Scroll of Escape got you out.
- **The other town and village gatekeepers already match C4.** The long town-to-town links some servers show (Gludio to Rune, Aden to Dion) are noblesse-only in C4.

### Shops: 351 C4 items for 37 sellers, at C4 prices
- **Ivory Tower:** Rex (mage weapons), Ian (robes), Ralford (jewelry) and Wesley (spellbooks) sold nothing at all.
- **Dark Elven Village:** Tyra sold nothing at all.
- **Goddard and Rune:** the weapon traders sell 77 more weapons each.
- **Giran:** 36 more armor pieces at Radia, the Heavy Sword at Graham.
- **Newbie villages:** the armor dealers of Talking Island, the Elven Village and the Dark Elven Village sell the No-Grade robes beside their fighter armor, as the Orc and Dwarven villages already did (the [starter robes fix](https://github.com/Arturas-Salivonas/L2Solo/blob/fix/starter-village-robes/solo/guides/STARTER_ROBES.md), included here; git skips it if you have it).
- **Every town:** the magic shops sell Spellbook: Curse: Weakness and Curse: Poison, the grocers Magic Haste Potions and Waking Scrolls; Floran's grocer more jewelry; Giran's grocer the Scroll of Escape: Castle.
- **Left out:** items L2Solo has no data for, boat tickets (L2Solo has no boats), castle staff, and D-grade and higher shots (in L2Solo those come from crafters).
- **Bot tables:** the branch carries rebuilt bot tables, so the bots shop and travel with the new lists too.

The full lists: [`data/Npcs/c4_gatekeeper_additions.json`](https://github.com/Arturas-Salivonas/L2Solo/blob/fix/c4-gatekeepers-shops/data/Npcs/c4_gatekeeper_additions.json) and [`data/Npcs/c4_shop_additions.json`](https://github.com/Arturas-Salivonas/L2Solo/blob/fix/c4-gatekeepers-shops/data/Npcs/c4_shop_additions.json) (NPC id, then item id and price).

## Install

### Let your AI agent do it

**Don't know how to install it?** Copy this into your AI coding agent (Claude Code, Cursor, Codex or similar) and fill in your folder. It checks your server is stopped, backs up your world first and tells you what it did.

```text
Please install the "C4 gatekeepers and shops" fix into my L2Solo server (a Lineage II C4 server, https://github.com/pmbstyle/L2Solo).
My L2Solo folder is: <your L2Solo folder>
Guide: https://github.com/Arturas-Salivonas/L2Solo/blob/fix/c4-gatekeepers-shops/solo/guides/C4_GATEKEEPERS_SHOPS.md

Rules:
- The server must be stopped first. If anything is listening on ports 2106 or 7777, ask me to stop it. Don't stop it yourself.
- Before changing anything, copy the tmp folder (my world and characters) to a backup folder outside the L2Solo folder.
- Don't change config/local.ini or anything inside tmp.
- Never use the launcher's Update or Verify buttons: they put the original files back.

Steps:
1. If the folder is a git repository (it has a .git folder), run there:
   git remote add l2mods https://github.com/Arturas-Salivonas/L2Solo.git   (skip it if l2mods already exists)
   git fetch l2mods
   git cherry-pick 27040e379..l2mods/fix/c4-gatekeepers-shops
   If git asks who I am, set user.name and user.email for this repository only.
   If a cherry-pick says a commit is already there, run git cherry-pick --skip.
   If it stops on a conflict only in files under data/Bots (the bot tables, when another mod rebuilt them too),
   run git cherry-pick --skip: the server still plays fine and may warn at start that the bot tables are stale.
   If it stops on a conflict in any other file, run git cherry-pick --abort and tell me which files conflicted. Don't guess a fix.
2. If it's not a git repository (a launcher install):
   Download https://github.com/Arturas-Salivonas/L2Solo/compare/27040e379...fix/c4-gatekeepers-shops.diff into the L2Solo folder as c4-gatekeepers-shops.diff,
   then run git apply --check c4-gatekeepers-shops.diff and, if that passes, git apply c4-gatekeepers-shops.diff.
   This needs Git installed; if it isn't, ask me to install Git for Windows first. If the check fails, stop and tell me.
3. Run npm run check in the L2Solo folder and tell me the result.
4. Tell me what you did, and that I can start the server again with npm run start.
```

### Or do it yourself

Stop your server first. With a cloned L2Solo, run once in your L2Solo folder:

```
git remote add l2mods https://github.com/Arturas-Salivonas/L2Solo.git
git fetch l2mods
git cherry-pick 27040e379..l2mods/fix/c4-gatekeepers-shops
```

If you already have another mod that rebuilt the bot tables, the tables commit may conflict on `data/Bots`: `git cherry-pick --skip` it. The server still plays fine and may warn that the bot tables are stale.

No git clone? Save the patch <https://github.com/Arturas-Salivonas/L2Solo/compare/27040e379...fix/c4-gatekeepers-shops.diff> in your L2Solo folder as `c4-gatekeepers-shops.diff` and run `git apply c4-gatekeepers-shops.diff` (with other mods installed: `git apply -3 c4-gatekeepers-shops.diff`).

Restart the server after installing.

## Remove it

`git revert --no-edit 27040e379..l2mods/fix/c4-gatekeepers-shops` (git), or `git apply -R c4-gatekeepers-shops.diff` (patch). Your world and characters are never touched.

**Bugs or ideas:** open an issue on <https://github.com/Arturas-Salivonas/L2Solo>. All mods: [MODS.md](https://github.com/Arturas-Salivonas/L2Solo/blob/solo/solo/guides/MODS.md).

All credit for L2Solo goes to its authors (<https://github.com/pmbstyle/L2Solo>), under the same Apache 2.0 license. C4 data from L2J Lisvus and L2J Mobius.
