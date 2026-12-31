(function (global) {
  'use strict';

  const C = global.TURBO_CONST;

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function getPool(scope, lvl) {
    const bank = global.RACING_BANK || {};
    let pool = [];
    if (scope === 'all') {
      for (const k of Object.keys(bank)) pool = pool.concat(bank[k] || []);
    } else if (scope === 'both') {
      pool = (bank.ttll || []).concat(bank.dv || []);
    } else {
      pool = (bank[scope] || []).slice();
    }
    if (lvl === 'hard') pool = pool.filter(q => !!q.hard);
    else if (lvl === 'extreme') pool = pool.filter(q => !!q.extreme);
    else if (lvl !== 'all') pool = pool.filter(q => Number(q.lvl) === Number(lvl));
    return pool.length ? pool : (scope === 'all' ? getPool('all', 'all') : getPool(scope, 'all'));
  }

  function calcRankings(players) {
    return players
      .slice()
      .sort((a, b) => {
        if (a.finished && b.finished) return a.finishTs - b.finishTs;
        if (a.finished !== b.finished) return a.finished ? -1 : 1;
        return (b.pos - a.pos) || (b.streak - a.streak) || (a.isMe ? -1 : 1);
      });
  }

  function getRankOf(players, playerId) {
    const ranked = calcRankings(players);
    return ranked.findIndex(p => p.id === playerId) + 1;
  }

  function calcCorrectStep(streak, elapsedMs, isAllIn, isExtreme) {
    if (isAllIn) return { step: 3.0, speedBonus: false, streakBonus: 0, label: '🎰 ALL-IN +3.0!' };
    let step = 1.0;
    let speedBonus = false;
    let streakBonus = 0;
    if (elapsedMs <= C.SPEED_BONUS_MS) {
      step += C.SPEED_BONUS_STEP;
      speedBonus = true;
    }
    if (streak >= 8) streakBonus = 0.8;
    else if (streak >= 5) streakBonus = 0.5;
    else if (streak >= 3) streakBonus = 0.2;
    step += streakBonus;
    if (isExtreme) step += 0.5;
    step = Math.round(step * 10) / 10;
    const parts = [`+${step}`];
    if (speedBonus) parts.push('⚡ SIÊU TỐC!');
    if (isExtreme) parts.push('💀+0.5');
    return { step, speedBonus, streakBonus, label: parts.join(' ') };
  }

  // Rubber-banding weighted item drop: Top 1 NEVER gets blue_shell or chaos_swap!
  function rollItem(rank, totalPlayers) {
    const isTop = rank <= Math.min(2, Math.max(1, totalPlayers - 1)) && !(totalPlayers <= 2 && rank === 2);
    const items = C.ITEM_LIST.filter(it => {
      if (rank === 1 && (it.id === 'blue_shell' || it.id === 'chaos_swap' || it.id === 'flip_screen')) return false;
      const w = isTop ? it.topW : it.botW;
      return w > 0;
    });
    const sum = items.reduce((s, it) => s + (isTop ? it.topW : it.botW), 0);
    let r = Math.random() * sum;
    for (const it of items) {
      r -= isTop ? it.topW : it.botW;
      if (r <= 0) return it.id;
    }
    return 'nitro';
  }

  function pickTarget(players, attacker, itemDef) {
    const ranked = calcRankings(players).filter(p => p.id !== attacker.id && !p.finished);
    if (!ranked.length) return null;
    if (itemDef.target === 'top1') return ranked[0];
    if (itemDef.target === 'above') {
      const above = ranked.filter(p => p.pos > attacker.pos);
      if (!above.length) return null;
      return above[Math.floor(Math.random() * above.length)];
    }
    // rival: pick nearest opponent (ahead preferred)
    const ahead = ranked.filter(p => p.pos >= attacker.pos);
    if (ahead.length) return ahead[ahead.length - 1];
    return ranked[0];
  }

  function applyItemEffect(state, attackerId, itemId) {
    const item = C.ITEMS[itemId];
    if (!item) return { ok: false, events: [] };
    const attacker = state.players.find(p => p.id === attackerId);
    if (!attacker || attacker.finished) return { ok: false, events: [] };
    const events = [];
    const now = Date.now();

    if (item.id === 'nitro') {
      attacker.pos = Math.min(state.targetDist, Math.round((attacker.pos + 2.2) * 10) / 10);
      attacker.anim = 'boost';
      attacker.animUntil = now + 950;
      attacker.floatTxt = '🔥 +2.2 NITRO!';
      attacker.floatUntil = now + 1100;
      events.push({ type: 'nitro', text: C.pickLine('nitro', { A: attacker.name }), from: attacker.id, to: attacker.id, item: 'nitro' });
      return { ok: true, sfx: 'nitro', events, reflected: false };
    }

    if (item.id === 'shield') {
      attacker.shield = true;
      attacker.floatTxt = '🛡️ KHIÊN!';
      attacker.floatUntil = now + 1000;
      events.push({ type: 'shield', text: `🛡️ ${attacker.name} bật Khiên Phản Đòn!`, from: attacker.id, to: attacker.id, item: 'shield' });
      return { ok: true, sfx: 'shield', events, reflected: false };
    }

    let target = pickTarget(state.players, attacker, item);
    if (!target) {
      // No valid rival (e.g. player is #1 with swap): fallback to small nitro boost
      attacker.pos = Math.min(state.targetDist, Math.round((attacker.pos + 1.5) * 10) / 10);
      attacker.floatTxt = '🔥 +1.5 BOOST!';
      attacker.floatUntil = now + 1000;
      return { ok: true, sfx: 'nitro', events: [{ type: 'nitro', text: `🔥 ${attacker.name} chuyển ${item.name} thành +1.5 bước!`, from: attacker.id, to: attacker.id, item: 'nitro' }] };
    }

    let realAttacker = attacker;
    let realTarget = target;
    let reflected = false;

    // Shield reflection!
    if (realTarget.shield) {
      realTarget.shield = false;
      realTarget.floatTxt = '🛡️ PHẢN ĐÒN!';
      realTarget.floatUntil = now + 1100;
      events.push({ type: 'shield', text: C.pickLine('shield', { T: realTarget.name, A: realAttacker.name }), from: realTarget.id, to: realAttacker.id, item: 'shield' });
      const tmp = realAttacker; realAttacker = realTarget; realTarget = tmp;
      reflected = true;
    } else {
      attacker.sabotages = (attacker.sabotages || 0) + 1;
    }

    if (item.id === 'banana') {
      realTarget.pos = Math.max(0, Math.round((realTarget.pos - 1.5) * 10) / 10);
      realTarget.anim = 'spin';
      realTarget.animUntil = now + 1100;
      realTarget.floatTxt = '🍌 -1.5!';
      realTarget.floatUntil = now + 1200;
      events.push({ type: 'banana', text: C.pickLine('banana', { A: realAttacker.name, T: realTarget.name }), from: realAttacker.id, to: realTarget.id, item: 'banana' });
      return { ok: true, sfx: reflected ? 'shieldReflect' : 'banana', events, reflected, proj: { kind: 'banana', fromId: realAttacker.id, toId: realTarget.id } };
    }

    if (item.id === 'blue_shell') {
      realTarget.pos = Math.max(0, Math.round((realTarget.pos - 2.5) * 10) / 10);
      realTarget.anim = 'launch';
      realTarget.animUntil = now + 1450;
      realTarget.stunUntil = Math.max(realTarget.stunUntil || 0, now + 1300);
      realTarget.floatTxt = '🚀 -2.5!';
      realTarget.floatUntil = now + 1400;
      events.push({ type: 'rocket', text: C.pickLine('rocket', { A: realAttacker.name, T: realTarget.name }), from: realAttacker.id, to: realTarget.id, item: 'blue_shell' });
      return { ok: true, sfx: reflected ? 'shieldReflect' : 'rocket', events, reflected, proj: { kind: 'blue_shell', fromId: realAttacker.id, toId: realTarget.id } };
    }

    if (item.id === 'chaos_swap') {
      const aPos = realAttacker.pos;
      const tPos = realTarget.pos;
      realAttacker.pos = tPos;
      realTarget.pos = aPos;
      realAttacker.anim = 'boost'; realAttacker.animUntil = now + 900;
      realTarget.anim = 'squash'; realTarget.animUntil = now + 900;
      realAttacker.floatTxt = '🌀 HOÁN ĐỔI!'; realAttacker.floatUntil = now + 1100;
      realTarget.floatTxt = '🌀 BỊ TRÁO!'; realTarget.floatUntil = now + 1100;
      events.push({ type: 'swap', text: C.pickLine('swap', { A: realAttacker.name, T: realTarget.name }), from: realAttacker.id, to: realTarget.id, item: 'chaos_swap' });
      return { ok: true, sfx: reflected ? 'shieldReflect' : 'swap', events, reflected, proj: { kind: 'chaos_swap', fromId: realAttacker.id, toId: realTarget.id } };
    }

    // Troll UI effects (only visibly disrupt the human player on next question, bots get brief stun!)
    if (item.id === 'ice_block' || item.id === 'flip_screen' || item.id === 'troll_dodge') {
      if (realTarget.isMe) {
        realTarget.pendingTroll = item.id;
        realTarget.floatTxt = item.icon + ' BỊ TROLL!';
        realTarget.floatUntil = now + 1300;
      } else {
        realTarget.stunUntil = Math.max(realTarget.stunUntil || 0, now + 1800);
        realTarget.anim = 'squash';
        realTarget.animUntil = now + 1100;
        realTarget.floatTxt = item.icon + ' CHOÁNG!';
        realTarget.floatUntil = now + 1100;
      }
      const lineKey = item.id === 'ice_block' ? 'ice' : (item.id === 'flip_screen' ? 'flip' : 'dodge');
      events.push({ type: lineKey, text: C.pickLine(lineKey, { A: realAttacker.name, T: realTarget.name }), from: realAttacker.id, to: realTarget.id, item: item.id });
      return { ok: true, sfx: reflected ? 'shieldReflect' : 'troll', events, reflected, proj: { kind: item.id, fromId: realAttacker.id, toId: realTarget.id } };
    }

    return { ok: false, events: [] };
  }

  function nextBotThinkMs(bot, diffKey) {
    const d = C.DIFFICULTY_MOD[diffKey] || C.DIFFICULTY_MOD.normal;
    const base = bot.profile.minMs + Math.random() * (bot.profile.maxMs - bot.profile.minMs);
    return Math.round(base * d.speedMul);
  }

  function botRollCorrect(bot, diffKey) {
    const d = C.DIFFICULTY_MOD[diffKey] || C.DIFFICULTY_MOD.normal;
    const acc = Math.min(0.95, Math.max(0.32, bot.profile.acc + d.accDelta));
    return Math.random() < acc;
  }

  function checkWinner(state) {
    const finishers = state.players.filter(p => p.pos >= state.targetDist);
    if (!finishers.length) return null;
    const now = Date.now();
    finishers.forEach(p => {
      if (!p.finished) { p.finished = true; p.finishTs = now + Math.random() * 0.01; }
    });
    const ranked = calcRankings(state.players);
    return ranked[0];
  }

  global.TURBO_ENGINE = {
    shuffle,
    getPool,
    calcRankings,
    getRankOf,
    calcCorrectStep,
    rollItem,
    applyItemEffect,
    nextBotThinkMs,
    botRollCorrect,
    checkWinner,
  };
})(window);
