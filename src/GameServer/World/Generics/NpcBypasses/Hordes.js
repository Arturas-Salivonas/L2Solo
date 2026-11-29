// Hordes of Aden (branch feat/hordes): "bypass -h hordes <action> [arg]" from its dialogs.
module.exports = function hordes(session, parts) {
    invoke('GameServer/Events/Hordes/Hordes').bypass(session, parts.slice(1));
};
