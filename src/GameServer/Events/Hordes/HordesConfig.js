'use strict';

// [Hordes] settings from config/local.ini. Every key is optional.
//   enabled = true     false turns the event off: .hordes answers "off", nothing else changes
//   minutes = 10       how long you must survive, 3-30
//   bossAt  = 5        the minute the boss comes, 1 to minutes-1

const DEFAULTS = Object.freeze({ enabled: true, minutes: 10, bossAt: 5 });

function flag(value, fallback) {
    if (value === undefined || value === null || value === '') return fallback;
    return !/^(false|0|no|off)$/i.test(String(value).trim());
}

function whole(value, fallback, min, max) {
    const number = Math.floor(Number(value));
    return Number.isFinite(number) ? Math.max(min, Math.min(max, number)) : fallback;
}

function config() {
    const raw = global.options?.default?.Hordes || {};
    const minutes = whole(raw.minutes, DEFAULTS.minutes, 3, 30);
    return {
        enabled: flag(raw.enabled, DEFAULTS.enabled),
        minutes,
        bossAt: whole(raw.bossAt, Math.min(DEFAULTS.bossAt, minutes - 1), 1, minutes - 1)
    };
}

module.exports = { DEFAULTS, config };
