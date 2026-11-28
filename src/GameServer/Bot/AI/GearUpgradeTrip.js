'use strict';

// Living Bots: why a party member goes to town for a piece of gear. A party member's own
// purchases never ran: only a full bag or a missing weapon (GearAcquisitionPlanner's bridges)
// sent it to town, so a level-21 Dark Wizard holding 5kk partied on with a 138-Adena wand for
// hours while its build's focus, a Bone Staff (D) a dozen shops sell, waited.
//
// reason(state): 'gear_grade_upgrade' when its build's focus (stats.wishFocus: power:<item>:
// <slot>) is a piece of the grade its level wears (not gear prepared for its next grade), a grade
// above the piece it wears in that slot (a weapon: its worn weapon), that a shop sells and it
// can pay now (GearAcquisitionPlanner.fundedMarketPlanForTarget); else null. Its stay answers
// a trip (an ordinary hunt: the party keeps its place, PartyMarketBreak.ordinaryTrip) and the
// trip buys the focus at the visit, as a solo bot's would. Read on both threads.

const REASON = 'gear_grade_upgrade';
const FOCUS = /^power:(\d+):(\d+)$/;

const Data = () => invoke('GameServer/DataCache');
const Index = () => require('../../Item/ItemTemplateIndex');
const rankOf = grade => invoke('GameServer/Bot/AI/GearGradeRule').rankOf(grade);

function templateOf(selfId) {
    try { return Index().find(Data().items, Number(selfId)); } catch { return null; }
}

// The rank of what the bot wears in a slot (its weapon for a weapon slot), -1: nothing there.
function wornRank(state, slot) {
    const Equipment = require('./BotEquipmentCompatibility');
    const weapon = Equipment.isWeaponSlot(slot);
    let best = -1;
    for (const entry of Object.values(state?.inventory || {})) {
        if (!entry || !(entry.equipped || Number(entry.equippedCount) > 0)) continue;
        const template = templateOf(entry.selfId);
        const at = Number(template?.etc?.slot || entry.slot || 0);
        const slots = Array.isArray(entry.equippedSlots) && entry.equippedSlots.length ? entry.equippedSlots.map(Number) : [at];
        if (!(weapon ? Equipment.isWeaponSlot(at) : slots.includes(Number(slot)))) continue;
        best = Math.max(best, rankOf(template?.etc?.rank));
    }
    return best;
}

function reason(state, options = {}) {
    if (!state || Config().gearUpgradeTrips === false) return null;
    const focus = FOCUS.exec(String(state.stats?.wishFocus?.[0] || ''));
    if (!focus) return null;
    const itemId = Number(focus[1]), slot = Number(focus[2]);
    const item = templateOf(itemId);
    if (!item) return null;
    const Planner = invoke('GameServer/Bot/AI/GearAcquisitionPlanner');
    const grade = rankOf(Planner.gradeForLevel(state.level));
    // Gear of the grade its level wears, above what it wears there now.
    if (rankOf(item.etc?.rank) !== grade || wornRank(state, slot) >= grade) return null;
    try {
        return Planner.fundedMarketPlanForTarget(state, itemId, options) ? REASON : null;
    } catch {
        return null;
    }
}

function Config() { return invoke('GameServer/Bot/Population/PopulationConfig'); }

module.exports = { reason, wornRank, REASON };
