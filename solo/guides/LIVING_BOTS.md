# Living Bots for L2Solo: bots that feel like people

[L2Solo](https://github.com/pmbstyle/L2Solo) already fills the world with about 1,700 bots that level, trade, party and fight. Living Bots makes them feel less like scripts and more like the players you remember from C4.

**The goal:** every bot is its own person. It has a personality, remembers how you treated it, stands up for its friends, talks about you behind your back, holds grudges, learns from what went wrong and gets smarter over time. All of it stays in Chronicle 4.

It's one mod, `feat/living-bots`, and it keeps growing.

## What you see in game

**Titles that say what a bot thinks and does.** Every bot's title shows its level, a face for its opinion of you, and one word for what it needs or does, live:

![A bot that Attacks you](https://raw.githubusercontent.com/Arturas-Salivonas/L2Solo/solo/solo/showcase/mood-attacks.png) ![Heal me, Res pls and Watches](https://raw.githubusercontent.com/Arturas-Salivonas/L2Solo/solo/solo/showcase/mood-heal-res.png)

- **Faces:** `>:(` angry with you, `>:|` holds a grudge, `o_O` afraid, `-_-` wary, `:)` friendly, `^_^` a friend, `:D` your party. A stranger has no face.
- **Needs:** `Res pls`, `Heal me`, `No MP`, `Heavy`, `LFP`, `Selling`.
- **Doing:** `Fights`, `To spot`, `Roaming`, `No mobs`, `Looting`, `Watches`, `Chats`, `To town`, `Resting`.
- **Standing about:** its gear goal (`Saving`, `Farming`, `Gathers`) or its mood (`Tired`, `Bored`, `Chill`), else `AFK`.

![Resting](https://raw.githubusercontent.com/Arturas-Salivonas/L2Solo/solo/solo/showcase/mood-resting.png) ![To spot](https://raw.githubusercontent.com/Arturas-Salivonas/L2Solo/solo/solo/showcase/mood-to-spot.png)

**Moments.** Bots near you talk in local chat like players do: "ty!" for a heal, "ty for res!!" when you bring one back, "ding!" on a level-up, "nice drop!" for a good item.

**They stand up for each other.**
- **Allies jump in.** Attack a bot and others nearby may take its side: its clanmates most of all, then its friends, a justice-minded bot if you're a PK, and now and then a kind, bold stranger. Each one checks it can win first, and at most 3 join. "leave our clanmate alone!"
- **Friends defend you.** A bot that likes you (`^_^`) comes to help when a PK or another bot attacks you.
- **Calls for help.** A bot under half HP shouts "help!", and its clan and friends come from farther away.
- It all follows C4's rules: you turn purple when you hit a white bot, so helpers take no karma, and nobody defends a PK from the player hunting it.

**The world talks about you.**
- **Gossip.** PK a bot and it tells others in town: "careful, Arturas PKs at Cruma". Bots who hear it are wary of you, then afraid, before they ever meet you, and some pass it on. Heal, buff or res bots, and word of that spreads too, so strangers start out friendlier.
- **Fear and bravado.** A bot afraid of you keeps its distance and backs away when you come close ("uh oh"). A bold one with a grudge tells you so: "you again?"

**They remember.**
- Hit a bot and it gets angry. Kill one and it may swear revenge, wait where it died and come back for you.
- A few bots with a PvP streak turn PK: they wait until you're busy or hurt, walk up and attack.
- **Grudges between bots.** Kill-steals and kills between bots turn into rivalries. When rivals meet, they argue ("stay away from my mobs"), the other answers back, and a deep grudge can end in a fight outside town.

**They notice you.**
- Level up and up to 3 bots say "gz". A PK gets called out by name.
- A fight draws watchers, and sometimes a "gg".

![A fight draws a watcher](https://raw.githubusercontent.com/Arturas-Salivonas/L2Solo/solo/solo/showcase/mood-watches.png)

**They use the world.**
- Bots pick up items nobody owns: your drops, PK drops, loot left on the ground.
- Two bots that trust each other share their best hunting spot when they meet in town.
- **They travel like players.** A bot going to its spot talks to its town gatekeeper and takes one of its real C4 teleports, the one that leaves the least to run (Gludin to Langk Lizardman Dwelling, or Dion first on the way from Giran), then runs the rest; a spot near town it just runs to. Its Scroll of Escape lands in town, not on the spot. Before, the gatekeeper put a bot straight on its spot or beside its party, so a party you killed was back next to you 30 seconds after its town restart; now it comes running from the teleport point about a minute later. The summary line counts the runs (`spotRuns=<arrived>/<sent the old way>`): a run that can't get there (no route, out of time) is still sent the old way.

**They look after each other.**
- **Rich friends help.** A bot that comes into far more Adena than it needs (an event prize, a lucky drop) gives a share to a clanmate or friend who is struggling: broke, or missing gear for its level. The gift wakes the friend's own shopping plan, so it buys its gear. Both remember it.
- **Hand-me-downs.** Gear a bot carries but doesn't wear goes to a clanmate or friend who would wear it now, instead of a shop.
- **The party waits.** When a party member's bag is full, it goes to town to sell and restock while the party keeps its place for up to 15 minutes, then it comes back. Before, it left the party for good.
- **Shopping breaks.** A party member that can now pay for a better piece of the grade it wears goes to town for it on the same return ticket while the party hunts on: a level-22 mage holding 5M went from no-grade gear to a full D set in one visit. If its own plan still saves that money for something else, it keeps hunting with the party instead of leaving it. A clan raid or clan duty is never left for a purchase.
- **No stuck parties.** A party formed while its leader rested in town used to sit there for good: the leader in town, its members waiting at the spot, nobody levelling (25 bots in one world, some for two days). Now the leader walks out to its party, or the party goes on without it. A bot that stops moving is named in the server log (`stalled=` in the summary line).

**They party up when it pays.**
- **Solo or party, by what earns more.** A bot that does well alone keeps hunting alone. When a party on stronger ground (up to 5 levels above) would bring it to its next level and its next piece of gear sooner, counting the exp, the Adena and the drops, it looks for a party there. It judges a party by what parties of that class mix really earned there, not by a guess, and weighs both sides by the income where each would hunt (before, the solo side counted the best income it could find anywhere, so a party almost never looked worth it). A party's healer and buffer count too: they let a member hunt ground it could not solo.
- **LFP in trade chat.** A bot looking for a party says so: "LF healer for Cruma Tower, 31+", "healer 34 LFP Ant Nest". At most once in 10 minutes a bot, on the same pace as the trade ads. Solo bots of the same region and level hear it and may join, if a party is worth it to them.
- **They learn which mix works.** Every hour a background party hunts is remembered: its spot, its level and its class mix, with the exp, Adena and deaths it got. Parties then recruit the class that made the best mix there, skip a support class a spot clearly does better without, and one time in ten try something new. What they learn survives restarts and bot wipes.
- **Lone wolves.** About one bot in five is a loner. With no clan it hunts alone unless a party is far better, and joining a clan brings it in.

**They get smarter.**
- **Smarter party spots.** A party now hunts where its level fits. Before, a party took the spot where its first member happened to stand and kept it, so a level-18 party could farm level-7 monsters until it was 9 levels over them. Now it moves on as soon as the spot drops more than 5 levels below its leader, and parties that settled on easy ground under the old rule move too. When it moves, the new spot must fit too: on a copy of a real world, parties moving off easy ground found fitting ground 83% of the time, up from 36%.
- **Solo bots notice they outgrew a spot.** A bot whose favourite spot is now more than 5 levels below it looks for a new one, instead of farming it until the monsters turn grey.
- **Hunting at their level.** Bots hunt monsters from 5 levels below them to 3 above; parties may go up to 5 above, for stronger mobs together. A bot on grey ground (more than 5 below) leaves for the spot it chose, and takes no spot or easy fights there on its way out of town, unless it farms an item there or is a spoiler. Before, a level-19 bot that came out of a starter town could hunt the level-3 field beside it for hours, losing money. A bot that finds no fitting spot alone now looks for a party, whatever its class.
- **Better gear sense.** Live and background bots score gear the same way, counting enchant, attack speed and critical rate, so a +4 weapon beats a plain one and a fast dagger isn't judged on P.Atk alone.
- **Smarter looting.** A bot goes for loot that's worth something to it: a piece it would wear first, then anything it can sell. One that would wear a drop takes it over a bot that only wants to sell it.
- **They spend like people.** A big windfall wakes a bot's shopping plan at once, and it buys all it can afford in one town visit: a Last Hero winner came back from town with a whole D-grade jewel set, helmet, shirt and gloves. A rich bot buys the dear upgrades a poor one saves for.
- **The best weapon now, the next grade later.** A bot saving for its next grade still buys the best weapon of the grade it wears, if someone sells one: a level-33 archer holding 5.4M hunted with the weakest D bow while it saved for a C bow it can only wear at 40; now it bought a Strengthened Long Bow in one Giran visit and went back to hunting. A bot holding weeks of income counts a 1.5M upgrade as small change, and a funded upgrade worth more than its next hour of hunting sends it to town. A bot that can wear C but is hours of farming away from a C weapon buys a clearly better D one to get by (a level-45 archer swaps its Long Bow for a 1M Gastraphetes), then saves on for C.
- **Spots that killed them.** A bot that died at a spot twice already stays away from it for a while. Now it also warns its friends in town ("stay away from Cruma, I died there twice"), and they keep away too until their next trip back to town.
- **After a wipe.** A bot wipe first saves what the world learned. The next world's bots are the same people, with the same names, personalities and know-how, at level 1. What they earned on each spot corrects their spot guesses, and when they meet a player of the same name again, they remember how they felt: "Arturas... I remember you".

## Install

### Let your AI agent do it

**Don't know how to install it?** Copy this into your AI coding agent (Claude Code, Cursor, Codex or similar) and fill in your folder. It checks your server is stopped, backs up your world first and tells you what it did.

```text
Please install the "Living Bots" mod into my L2Solo server (a Lineage II C4 server, https://github.com/pmbstyle/L2Solo).
My L2Solo folder is: <your L2Solo folder>
Guide: https://github.com/Arturas-Salivonas/L2Solo/blob/solo/solo/guides/LIVING_BOTS.md

Rules:
- The server must be stopped first. If anything is listening on ports 2106 or 7777, ask me to stop it. Don't stop it yourself.
- Before changing anything, copy the tmp folder (my world and characters) to a backup folder outside the L2Solo folder.
- Don't change config/local.ini or anything inside tmp.
- Never use the launcher's Update or Verify buttons: they put the original files back.

Steps:
1. If the folder is a git repository (it has a .git folder), run there:
   git remote add l2mods https://github.com/Arturas-Salivonas/L2Solo.git   (skip it if l2mods already exists)
   git fetch l2mods
   git cherry-pick 27040e379..l2mods/feat/living-bots
   If git asks who I am, set user.name and user.email for this repository only.
   If a cherry-pick says a commit is already there, run git cherry-pick --skip.
   If it stops on a conflict, run git cherry-pick --abort and tell me which files conflicted. Don't guess a fix.
2. If it's not a git repository (a launcher install):
   Download https://github.com/Arturas-Salivonas/L2Solo/compare/27040e379...feat/living-bots.diff into the L2Solo folder as living-bots.diff,
   then run git apply --check living-bots.diff and, if that passes, git apply living-bots.diff.
   This needs Git installed; if it isn't, ask me to install Git for Windows first. If the check fails, stop and tell me.
3. Run npm run check in the L2Solo folder and tell me the result.
4. Tell me what you did, and that I can start the server again with npm run start.
```

### Or do it yourself

Stop your server first. With a cloned L2Solo, run once in your L2Solo folder:

```
git remote add l2mods https://github.com/Arturas-Salivonas/L2Solo.git
git fetch l2mods
git cherry-pick 27040e379..l2mods/feat/living-bots
```

Restart the server after installing. Checked on L2Solo `main` and `develop` of late November 2026: it applies cleanly and the tests pass.

**Updates:** `git fetch l2mods`, then cherry-pick the new commits of `feat/living-bots`. Patch files and the older single pieces are in [MODS.md](https://github.com/Arturas-Salivonas/L2Solo/blob/solo/solo/guides/MODS.md).

## Settings (optional)

Everything is on by default. To change something, add it to `config/local.ini`:

```
[BotPopulation]
botMoodTitles = true            ; titles above bots
moodTitleFaces = true           ; false = one word, like "Lv20 Fights you"
botMoments = true               ; thanks, ding and drop lines in chat
allyDefenseEnabled = true       ; bots take each other's side in a fight, and yours if they like you
allyDefenseRate = 1             ; 0 = never, up to 5
gossipEnabled = true            ; what you do to bots spreads in town
nerveEnabled = true             ; afraid bots keep away, bold ones talk back
rivalriesEnabled = true         ; grudges between bots: arguments, sometimes fights
spotDangerEnabled = true        ; bots warn friends about spots that killed them
legacyFeelingsEnabled = true    ; after a wipe, bots remember players by name
pkBotsEnabled = true            ; PK bots
pkRate = 1                      ; 0 = none, up to 5
pkMinLevel = 20
manhuntEnabled = true           ; bots you kill may come back for you
manhuntRate = 1                 ; 0 = never, up to 5
manhuntMinutes = 120
freeLootEnabled = true
patronageEnabled = true         ; rich bots help struggling clanmates and friends with Adena
handMeDownsEnabled = true       ; spare gear goes to a clanmate or friend who would wear it
partyShoppingTrips = true       ; a party keeps its place while a member goes to town
lfpShoutsEnabled = true         ; bots looking for a party say so in trade chat
lfpListeners = true             ; solo bots nearby of the same level hear an LFP and may join
partyMixLessons = true          ; bots learn which class mix earns most at each spot and level
partyMixExplore = 0.1           ; how often a party tries another mix (0..1)
townAttentionEnabled = true
wordOfMouthEnabled = true
worldLegacyEnabled = true
```

## What's next

- Greetings and body language: bots that know you wave and say hi, bow after a res, cheer a level-up.
- More bots around wherever you hunt.
- Bots that learn from what works for them, so each world's bots play a little better than the last.

**Ideas and bugs:** tell me on Discord, or open an issue on <https://github.com/Arturas-Salivonas/L2Solo>. What would make the bots feel more alive to you?

All credit for L2Solo goes to its authors (<https://github.com/pmbstyle/L2Solo>), under the same Apache 2.0 license.
