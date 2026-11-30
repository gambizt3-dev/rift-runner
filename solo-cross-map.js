(function (exports) {
'use strict';
// Local Story Mode run coordinator. Map adapters own their simulation state;
// no networking, career writes, or render calls are performed by this module.
const areas = Object.freeze(['north', 'east', 'south', 'west', 'battle']);
const side = id => areas.includes(id) && id !== 'battle';
const backgroundStep = 0.1;
function startCrossMap({ maps, sides = areas.filter(id => side(id) && Object.hasOwn(maps ?? {}, id)), home = 'south', ship }) {
  if (!Array.isArray(sides) || sides.length < 2 || sides.length > 4 ||
    !sides.every(side) || new Set(sides).size !== sides.length || !sides.includes(home)) {
    throw new TypeError('Expected two to four participating sides, including home');
  }
  const participating = new Set(sides);
  const activeAreas = areas.filter(id => id === 'battle' || participating.has(id));
  if (!ship || !Number.isFinite(ship.hp) || ship.hp <= 0 ||
    !Number.isFinite(ship.maxHp) || ship.maxHp < ship.hp ||
    !activeAreas.every(id => typeof maps?.[id]?.advance === 'function') ||
    new Set(activeAreas.map(id => maps[id])).size !== activeAreas.length) {
    throw new TypeError('Expected an independent map per side, a Battle Map, and a flight-ready ship');
  }

  let current = home, phase = 'staging', pendingTime = 0, finishedScore = null;
  const registered = Object.fromEntries(activeAreas.map(id => [id, maps[id]]));
  const score = { kills: 0, assists: 0 };
  const view = () => ({
    current, phase, aliveMaps: phase === 'ended' ? 0 : activeAreas.length,
    ship: { ...ship }, score: { ...(finishedScore ?? score) }
  });

  function advance(seconds, foreground = true) {
    if (phase === 'ended' || !foreground || !Number.isFinite(seconds) || seconds <= 0) return;
    // Clamp an occasional frame stall; don't catch up hours of combat after
    // Chrome or iOS suspends the page.
    const dt = Math.min(seconds, .2);
    registered[current].advance(dt, { active: true });
    pendingTime += dt;
    while (pendingTime + 1e-9 >= backgroundStep) {
      pendingTime = Math.max(0, pendingTime - backgroundStep);
      for (const id of activeAreas) if (id !== current) registered[id].advance(backgroundStep, { active: false });
    }
  }

  function flushOffscreenTime() {
    const dt = pendingTime;
    pendingTime = 0;
    if (dt > 0) for (const id of activeAreas) {
      if (id !== current) registered[id].advance(dt, { active: false });
    }
  }

  function flyIntoBattle() {
    if (!side(current) || !['staging', 'retreated'].includes(phase) || ship.hp <= 0) return false;
    flushOffscreenTime(); current = 'battle'; phase = 'fighting';
    return true;
  }

  function retreat(edge, { atRedLine = false } = {}) {
    if (phase !== 'fighting' || !atRedLine || !participating.has(edge) || ship.hp <= 0) return false;
    flushOffscreenTime(); current = edge; phase = 'retreated';
    return true;
  }

  function enterEnemy(edge) { return edge !== home && retreat(edge, { atRedLine: true }); }

  function repair({ docked = false } = {}) {
    if (phase !== 'retreated' || !side(current) || !docked || ship.hp <= 0 || ship.hp >= ship.maxHp) return false;
    ship.hp = ship.maxHp; return true;
  }

  function record(kind) {
    if ((phase !== 'fighting' && !(phase === 'retreated' && current !== home)) || !Object.hasOwn(score, kind)) return false;
    score[kind]++; return true;
  }

  function endMatch({ confirm = false } = {}) {
    if (!confirm || phase === 'ended') return false;
    phase = 'ended'; finishedScore = { ...score };
    if (current === 'battle') current = home;
    pendingTime = 0;
    return true;
  }
  return Object.freeze({ view, advance, flyIntoBattle, retreat, enterEnemy, repair, record, endMatch });
}

exports.RiftSoloCrossMap = Object.freeze({ startCrossMap });
})(globalThis);
