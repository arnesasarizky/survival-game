// EMBERFALL day/night and weather: the clock that changes what is safe.
// One job: time of day, light level, phase names and drifting ash or rain.

import { DAY_SECONDS, CLOCK } from './config.js';
import { makeRng } from './random.js';

export function makeDayNight(seed) {
  return {
    time: 0.12, // fraction of the current day, 0 = dawn
    day: 1,
    weather: 'ash', // 'ash' | 'rain' | 'clear'
    weatherT: 0,
    wind: 0.4,
    rng: makeRng(seed ^ 0x9e3779b9),
  };
}

// Advance the clock; returns 'dawn' | 'day' | 'dusk' | 'night' changes and day rolls.
export function updateDayNight(dn, dt) {
  const events = [];
  const before = phaseName(dn.time);
  dn.time += dt / DAY_SECONDS;
  if (dn.time >= 1) {
    dn.time -= 1;
    dn.day += 1;
    events.push('new-day');
  }
  const after = phaseName(dn.time);
  if (after !== before) events.push(`phase:${after}`);
  // Weather drifts every ~25 s: ashfall is the Vale's default mood.
  dn.weatherT -= dt;
  if (dn.weatherT <= 0) {
    dn.weatherT = 22 + dn.rng.next() * 18;
    const roll = dn.rng.next();
    dn.weather = roll < 0.55 ? 'ash' : roll < 0.8 ? 'rain' : 'clear';
    dn.wind = 0.2 + dn.rng.next() * 0.8;
  }
  return events;
}

export function phaseName(t) {
  if (t < CLOCK.dawnEnd) return 'dawn';
  if (t < CLOCK.dayEnd) return 'day';
  if (t < CLOCK.duskEnd) return 'dusk';
  if (t < CLOCK.nightEnd) return 'night';
  return 'dawn';
}

// 0 = pitch dark, 1 = full daylight. Dawn/dusk ramp smoothly.
export function daylightFactor(t) {
  const { dawnEnd, dayEnd, duskEnd, nightEnd } = CLOCK;
  if (t < dawnEnd) return 0.25 + 0.75 * (t / dawnEnd);
  if (t < dayEnd) return 1;
  if (t < duskEnd) return 1 - 0.9 * ((t - dayEnd) / (duskEnd - dayEnd));
  if (t < nightEnd) return 0.1;
  return 0.1 + 0.9 * ((t - nightEnd) / (1 - nightEnd));
}

export function isNight(t) {
  const p = phaseName(t);
  return p === 'night' || p === 'dusk';
}

// Clock text for the HUD, e.g. "DAY 2 · 14:20".
export function clockText(dn) {
  const hours = 6 + dn.time * 24;
  const h = Math.floor(hours) % 24;
  const m = Math.floor((hours - Math.floor(hours)) * 60);
  return `DAY ${dn.day} · ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

// Sun/moon position on their arc across the sky strip: 0..1 across, height 0..1.
export function skyBody(dn) {
  const t = dn.time;
  if (t < 0.58) {
    const f = t / 0.58;
    return { kind: 'sun', x: f, y: Math.sin(f * Math.PI) };
  }
  const f = (t - 0.58) / 0.42;
  return { kind: 'moon', x: f, y: Math.sin(f * Math.PI) };
}
