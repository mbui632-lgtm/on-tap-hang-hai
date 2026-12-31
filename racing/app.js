(function (global) {
  'use strict';

  const C = global.TURBO_CONST;
  const E = global.TURBO_ENGINE;
  const S = global.TURBO_SFX;
  const U = global.TURBO_UI;
  const O = global.TURBO_ONLINE;

  const st = {
    mode: 'solo', // 'solo' | 'online'
    phase: 'lobby', // 'lobby' | 'onl_lobby' | 'countdown' | 'playing' | 'finished'
    cfg: { name: 'Thuyền trưởng', charId: 'muc', scope: 'all', lvl: 'all', botCount: 3, botDiff: 'normal', targetDist: 20 },
    targetDist: 20,
    players: [],
    pool: [],
    curQ: null, curOpts: [], curCorrect: 0,
    qStartAt: 0, qToken: 0, speedWindowMs: 7500,
    lockedWrong: false, feedback: null, fbTimer: null, lastPick: -1,
    gamblePrompt: false, gambleDone: false, isAllIn: false, pendingQ: null,
    activeTroll: '', iceHits: 0, dodgeLeft: 0, dodgeOffset: null,
    roulette: null, ticker: '', proj: null, shakeUntil: 0, countdownVal: 3,
    timers: [], loopId: null, botTimers: [],
    // Online state
    err: '', joinCode: '', openRooms: [],
    myUid: '', onlCode: '', onlRoom: null, onlPlayers: [], onlEvents: [], onlIsHost: false,
    onlSyncId: null, _syncing: false, _lastEvId: 0, onlFinalPlayed: false, roomsPollId: null,
  };

  function loadCfg() {
    try {
      const saved = JSON.parse(localStorage.getItem('tr_turbo_cfg') || 'null');
      if (saved && typeof saved === 'object') Object.assign(st.cfg, saved);
      const sess = O.getSession();
      if (sess) {
        st.myUid = sess.user.id;
        const acc = JSON.parse(localStorage.getItem('hh_acc_v1') || 'null');
        if (acc && acc.name && st.cfg.name === 'Thuyền trưởng') st.cfg.name = acc.name;
      }
    } catch {}
  }
  function saveCfg() { try { localStorage.setItem('tr_turbo_cfg', JSON.stringify(st.cfg)); } catch {} }

  function clearAllTimers() {
    st.timers.forEach(t => { clearTimeout(t); clearInterval(t); });
    st.timers = [];
    st.botTimers.forEach(t => clearTimeout(t));
    st.botTimers = [];
    if (st.fbTimer) { clearTimeout(st.fbTimer); st.fbTimer = null; }
    if (st.loopId) { clearInterval(st.loopId); st.loopId = null; }
  }
  function stopOnlSync() { if (st.onlSyncId) { clearInterval(st.onlSyncId); st.onlSyncId = null; } }
  function stopRoomsPoll() { if (st.roomsPollId) { clearInterval(st.roomsPollId); st.roomsPollId = null; } }
  function startRoomsPoll() {
    stopRoomsPoll();
    refreshRooms();
    st.roomsPollId = setInterval(() => {
      if (st.phase === 'lobby' && st.mode === 'online' && document.visibilityState !== 'hidden') refreshRooms();
    }, 3000);
  }

  function render() {
    const el = document.getElementById('trRoot');
    if (!el) return;
    if (st.phase === 'lobby') el.innerHTML = U.renderLobby(st);
    else if (st.phase === 'onl_lobby') el.innerHTML = U.renderOnlineLobby(st);
    else if (st.phase === 'finished') el.innerHTML = U.renderPodium(st);
    else el.innerHTML = `<div class="tr-game-screen">${U.renderTrack(st)}${U.renderQuiz(st)}${U.renderRoulette(st)}</div>`;
  }

  function setTicker(txt) { st.ticker = txt; }
  function shake() { st.shakeUntil = Date.now() + 420; }
  function flashProj(proj) {
    if (!proj) return;
    st.proj = proj;
    shake();
    st.timers.push(setTimeout(() => { st.proj = null; if (st.phase === 'playing') render(); }, 650));
  }

  function calcSpeedWindowMs(q) {
    const ch = (q.q || '').length + (q.o || []).reduce((s, x) => s + (x || '').length, 0);
    const bonus = Math.min(3500, Math.round(ch / 110) * 700) + (q.extreme ? 2500 : 0);
    return C.SPEED_BONUS_MS + bonus;
  }

  function drawNextQuestion() {
    if (!st.pool.length) {
      if (st.mode === 'online' && st.onlRoom && Array.isArray(st.onlRoom.q_data) && st.onlRoom.q_data.length) {
        st.pool = E.shuffle(st.onlRoom.q_data);
      } else {
        st.pool = E.shuffle(E.getPool(st.cfg.scope, st.cfg.lvl));
      }
    }
    const q = st.pool.shift();
    if (!q) return;
    const me = st.players.find(p => p.isMe);
    st.activeTroll = ''; st.iceHits = 0; st.dodgeLeft = 0; st.dodgeOffset = null;
    st.feedback = null; st.lockedWrong = false; st.lastPick = -1; st.isAllIn = false;

    if (me && !st.gambleDone && me.pos >= st.targetDist * C.GAMBLE_AT_RATIO && !me.finished) {
      st.gambleDone = true;
      st.gamblePrompt = true;
      st.pendingQ = q;
      render();
      return;
    }
    setupQuestion(q);
  }

  function setupQuestion(q) {
    st.qToken++;
    const me = st.players.find(p => p.isMe);
    const tagged = q.o.map((txt, i) => ({ txt, ok: i === q.a }));
    const sh = E.shuffle(tagged);
    st.curQ = q;
    st.curOpts = sh.map(x => x.txt);
    st.curCorrect = sh.findIndex(x => x.ok);
    st.speedWindowMs = calcSpeedWindowMs(q);
    st.qStartAt = Date.now();
    st.gamblePrompt = false;
    if (me && me.pendingTroll) {
      st.activeTroll = me.pendingTroll;
      me.pendingTroll = '';
      if (st.activeTroll === 'ice_block') st.iceHits = 3;
      if (st.activeTroll === 'troll_dodge') st.dodgeLeft = 2;
      if (st.mode === 'online' && st.onlCode) O.updateMe(st.onlCode, { pending_troll: '' }).catch(() => {});
    }
    render();
  }

  function chooseGamble(allIn) {
    S.ensure();
    st.isAllIn = !!allIn;
    st.gamblePrompt = false;
    const q = st.pendingQ; st.pendingQ = null;
    if (q) setupQuestion(q); else drawNextQuestion();
  }

  function hitIce() {
    if (st.activeTroll !== 'ice_block' || st.iceHits <= 0) return;
    S.play('iceBreak'); st.iceHits--;
    if (st.iceHits <= 0) st.activeTroll = '';
    render();
  }

  function dodgeTry(ev) {
    if (st.activeTroll !== 'troll_dodge' || st.dodgeLeft <= 0) return;
    if (ev && ev.preventDefault) ev.preventDefault();
    st.dodgeLeft--;
    const dx = (Math.random() < 0.5 ? -1 : 1) * (18 + Math.floor(Math.random() * 28));
    const dy = (Math.random() < 0.5 ? -1 : 1) * (8 + Math.floor(Math.random() * 16));
    st.dodgeOffset = st.dodgeLeft > 0 ? { x: dx, y: dy } : null;
    S.play('troll');
    render();
  }

  function skipFeedback() {
    if (!st.feedback || st.phase !== 'playing') return;
    if (st.fbTimer) { clearTimeout(st.fbTimer); st.fbTimer = null; }
    const me = st.players.find(p => p.isMe);
    if (st.feedback.ok && me && me.streak > 0 && me.streak % 3 === 0 && !me.item) triggerRoulette(me);
    drawNextQuestion();
  }

  function triggerRoulette(me) {
    const rank = E.getRankOf(st.players, me.id);
    const finalId = E.rollItem(rank, st.players.length);
    st.roulette = { spinning: true, curId: finalId, finalId, streak: me.streak };
    S.play('item');
    render();
    let ticks = 0;
    const iv = setInterval(() => {
      ticks++;
      if (!st.roulette || st.phase !== 'playing') { clearInterval(iv); return; }
      st.roulette.curId = C.ITEM_LIST[ticks % C.ITEM_LIST.length].id;
      if (ticks >= 7) { clearInterval(iv); st.roulette.curId = finalId; st.roulette.spinning = false; }
      render();
    }, 105);
    st.timers.push(iv);
  }

  function claimRoulette() {
    if (!st.roulette || st.roulette.spinning) return;
    const me = st.players.find(p => p.isMe);
    if (me) {
      me.item = st.roulette.finalId;
      if (st.mode === 'online' && st.onlCode) O.updateMe(st.onlCode, { item: me.item }).catch(() => {});
    }
    st.roulette = null;
    render();
  }

  async function useMyItem() {
    if (st.phase !== 'playing') return;
    const me = st.players.find(p => p.isMe);
    if (!me || !me.item) return;
    const id = me.item;
    me.item = '';
    if (st.mode === 'online' && st.onlCode) {
      try {
        const res = await O.attack(st.onlCode, id, null);
        if (res && res.sfx) S.play(res.sfx);
        if (res && res.msg) setTicker(res.msg);
        flashProj({ kind: id });
        syncOnlineOnce();
      } catch (e) { setTicker('⚠️ ' + e.message); }
      render();
      return;
    }
    const res = E.applyItemEffect(st, me.id, id);
    if (res.sfx) S.play(res.sfx);
    if (res.events && res.events.length) setTicker(res.events[res.events.length - 1].text);
    if (res.proj) flashProj(res.proj);
    checkEnd();
    render();
  }

  function checkFinalBgm() {
    const anyFinal = st.players.some(p => p.pos / st.targetDist >= C.FINAL_LAP_RATIO);
    if (anyFinal) {
      if (!st.onlFinalPlayed) { st.onlFinalPlayed = true; S.play('finalLap'); }
      S.setBgmMode('final');
    } else {
      S.setBgmMode('race');
    }
  }

  function answer(idx) {
    if (st.phase !== 'playing' || st.feedback || st.lockedWrong || st.gamblePrompt || st.roulette) return;
    if (st.activeTroll === 'ice_block' && st.iceHits > 0) return;
    if (Date.now() - st.qStartAt < 220) return;
    if (st.activeTroll === 'troll_dodge' && st.dodgeLeft > 0 && idx === st.curCorrect) { dodgeTry(); return; }

    S.ensure();
    const myTok = st.qToken;
    const me = st.players.find(p => p.isMe);
    const elapsed = Date.now() - st.qStartAt;
    const ok = idx === st.curCorrect;
    st.lastPick = idx;
    st.activeTroll = ''; st.iceHits = 0; st.dodgeLeft = 0; st.dodgeOffset = null;

    if (ok) {
      me.correct++; me.streak++; me.maxStreak = Math.max(me.maxStreak, me.streak);
      // Tiered generous Speed Bonus!
      let step = st.isAllIn ? 3.0 : 1.0;
      let speedTag = '';
      if (!st.isAllIn) {
        if (elapsed <= C.SPEED_FAST_MS) { step += 0.6; speedTag = '⚡ THẦN TỐC!'; }
        else if (elapsed <= st.speedWindowMs) { step += C.SPEED_BONUS_STEP; speedTag = '⏱ NHANH!'; }
        if (me.streak >= 8) step += 0.8;
        else if (me.streak >= 5) step += 0.5;
        else if (me.streak >= 3) step += 0.2;
        if (st.curQ.extreme) step += 0.5;
      }
      step = Math.round(step * 10) / 10;
      const label = st.isAllIn ? '🎰 ALL-IN +3.0!' : (`+${step}` + (speedTag ? ' ' + speedTag : '') + (st.curQ.extreme ? ' 💀+0.5' : ''));

      me.pos = Math.min(st.targetDist, Math.round((me.pos + step) * 10) / 10);
      me.anim = 'boost'; me.animUntil = Date.now() + 750;
      me.floatTxt = label; me.floatUntil = Date.now() + 1000;
      if (st.isAllIn || step >= 2.0) shake();
      S.play('right', me.streak);
      if (st.isAllIn) setTicker(C.pickLine('gambleOk', { A: me.name }));
      else if (me.streak >= 5) setTicker(C.pickLine('streak5', { A: me.name, S: me.streak }));
      else if (speedTag) setTicker(C.pickLine('speed', { A: me.name, SEC: (elapsed / 1000).toFixed(1) }));
      st.feedback = { ok: true, msg: `✅ CHÍNH XÁC! ${label}` };

      if (st.mode === 'online' && st.onlCode) {
        const fin = me.pos >= st.targetDist;
        const finTs = fin ? Date.now() : 0;
        if (fin) { me.finished = true; me.finishTs = finTs; }
        O.updateMe(st.onlCode, {
          pos: me.pos, streak: me.streak, max_streak: me.maxStreak, correct: me.correct,
          anim: 'boost', anim_until: me.animUntil, float_txt: label, float_until: me.floatUntil,
          finished: fin, finish_ts: finTs,
        }).catch(() => {});
        if (fin) O.updateRoom(st.onlCode, { phase: 'finished', winner_id: me.id, winner_name: me.name }).catch(() => {});
      }
      checkFinalBgm();
      render();
      if (checkEnd()) return;
      st.fbTimer = setTimeout(() => {
        if (st.phase !== 'playing' || st.qToken !== myTok) return;
        st.fbTimer = null;
        if (me.streak > 0 && me.streak % 3 === 0 && !me.item) triggerRoulette(me);
        drawNextQuestion();
      }, C.FEEDBACK_OK_MS);
    } else {
      me.wrong++; me.streak = 0;
      S.play('wrong');
      if (st.isAllIn) {
        me.pos = Math.max(0, Math.round((me.pos - 2.0) * 10) / 10);
        me.floatTxt = '💀 −2.0!'; me.floatUntil = Date.now() + 1200;
        setTicker(C.pickLine('gambleNo', { A: me.name }));
      } else {
        me.floatTxt = '💨 XỊT LỐP!'; me.floatUntil = Date.now() + 1100;
        setTicker(C.pickLine('wrong', { A: me.name }));
      }
      me.anim = 'squash'; me.animUntil = Date.now() + 900;
      st.lockedWrong = true;
      st.feedback = { ok: false, msg: `❌ Sai rồi! Đúng: ${st.curOpts[st.curCorrect]}` };
      if (st.mode === 'online' && st.onlCode) {
        O.updateMe(st.onlCode, {
          pos: me.pos, streak: 0, wrong: me.wrong, anim: 'squash', anim_until: me.animUntil,
          float_txt: me.floatTxt, float_until: me.floatUntil,
        }).catch(() => {});
      }
      render();
      st.fbTimer = setTimeout(() => {
        if (st.phase !== 'playing' || st.qToken !== myTok) return;
        st.fbTimer = null;
        drawNextQuestion();
      }, C.WRONG_LOCK_MS);
    }
  }

  function scheduleBot(bot) {
    if (st.phase !== 'playing' || bot.finished || st.mode !== 'solo') return;
    const wait = E.nextBotThinkMs(bot, st.cfg.botDiff);
    const tid = setTimeout(() => {
      if (st.phase !== 'playing' || bot.finished || st.mode !== 'solo') return;
      const now = Date.now();
      if (bot.stunUntil > now) { scheduleBot(bot); return; }
      const ok = E.botRollCorrect(bot, st.cfg.botDiff);
      if (ok) {
        bot.correct++; bot.streak++; bot.maxStreak = Math.max(bot.maxStreak, bot.streak);
        const isAllIn = !bot.gambleDone && bot.pos >= st.targetDist * C.GAMBLE_AT_RATIO && Math.random() < bot.profile.allIn;
        if (isAllIn) bot.gambleDone = true;
        const step = isAllIn ? 3.0 : Math.round((1.0 + (bot.streak >= 5 ? 0.5 : (bot.streak >= 3 ? 0.2 : 0))) * 10) / 10;
        bot.pos = Math.min(st.targetDist, Math.round((bot.pos + step) * 10) / 10);
        bot.anim = 'boost'; bot.animUntil = now + 650;
        bot.floatTxt = isAllIn ? '🎰 +3.0!' : `+${step}`; bot.floatUntil = now + 900;
        if (isAllIn) setTicker(C.pickLine('gambleOk', { A: bot.name }));
        if (bot.streak > 0 && bot.streak % 3 === 0) {
          const rk = E.getRankOf(st.players, bot.id);
          const itemId = E.rollItem(rk, st.players.length);
          const res = E.applyItemEffect(st, bot.id, itemId);
          if (res.events && res.events.length) setTicker(res.events[res.events.length - 1].text);
          if (res.proj) flashProj(res.proj);
          if (res.sfx === 'banana' || res.sfx === 'rocket' || res.sfx === 'troll') S.play(res.sfx);
        }
      } else {
        bot.wrong++; bot.streak = 0;
        if (!bot.gambleDone && bot.pos >= st.targetDist * C.GAMBLE_AT_RATIO && Math.random() < bot.profile.allIn) {
          bot.gambleDone = true; bot.pos = Math.max(0, Math.round((bot.pos - 2.0) * 10) / 10);
          setTicker(C.pickLine('gambleNo', { A: bot.name }));
        }
      }
      checkFinalBgm();
      if (!checkEnd()) { render(); scheduleBot(bot); }
    }, wait);
    st.botTimers.push(tid);
  }

  function startSpeedHudLoop() {
    if (st.loopId) clearInterval(st.loopId);
    st.loopId = setInterval(() => {
      if (st.phase !== 'playing' || !st.curQ || st.feedback || st.gamblePrompt) return;
      const win = st.speedWindowMs || C.SPEED_BONUS_MS;
      const left = Math.max(0, win - (Date.now() - st.qStartAt));
      const fill = document.getElementById('trSpeedFill');
      const lbl = document.getElementById('trSpeedLbl');
      if (fill) fill.style.width = ((left / win) * 100) + '%';
      if (lbl) lbl.textContent = left > 0 ? `⚡ Speed Bonus ${(left / 1000).toFixed(1)}s` : 'Hết Speed Bonus';
    }, 90);
  }

  function runCountdown(onGo) {
    st.countdownVal = 3;
    st.phase = 'countdown';
    st.onlFinalPlayed = false;
    setTicker(C.pickLine('start'));
    render();
    S.play('countdown');
    const cd = setInterval(() => {
      st.countdownVal--;
      if (st.countdownVal > 0) { S.play('countdown'); render(); }
      else if (st.countdownVal === 0) { S.play('countdown', 'go'); render(); }
      else {
        clearInterval(cd);
        st.phase = 'playing';
        S.setBgmMode('race');
        drawNextQuestion();
        startSpeedHudLoop();
        if (onGo) onGo();
      }
    }, 620);
    st.timers.push(cd);
  }

  function startRace() {
    S.ensure();
    clearAllTimers();
    stopOnlSync();
    st.mode = 'solo';
    const meChar = C.RACER_CHARS.find(c => c.id === st.cfg.charId) || C.RACER_CHARS[0];
    const otherChars = E.shuffle(C.RACER_CHARS.filter(c => c.id !== meChar.id));
    const profs = E.shuffle(C.BOT_PROFILES);
    st.targetDist = st.cfg.targetDist;
    st.pool = E.shuffle(E.getPool(st.cfg.scope, st.cfg.lvl));
    st.players = [{
      id: 'me', name: (st.cfg.name || 'Thuyền trưởng').trim() || 'Thuyền trưởng', isMe: true, char: meChar,
      pos: 0, streak: 0, maxStreak: 0, correct: 0, wrong: 0, sabotages: 0, shield: false, item: '', pendingTroll: '',
      anim: '', animUntil: 0, stunUntil: 0, floatTxt: '', floatUntil: 0, finished: false, finishTs: 0,
    }];
    for (let i = 0; i < st.cfg.botCount; i++) {
      const pf = profs[i % profs.length];
      st.players.push({
        id: 'bot_' + i, name: pf.name, isMe: false, char: otherChars[i % otherChars.length], profile: pf,
        pos: 0, streak: 0, maxStreak: 0, correct: 0, wrong: 0, sabotages: 0, shield: false, item: '', pendingTroll: '',
        anim: '', animUntil: 0, stunUntil: 0, floatTxt: '', floatUntil: 0, finished: false, finishTs: 0, gambleDone: false,
      });
    }
    st.gambleDone = false; st.gamblePrompt = false; st.isAllIn = false;
    st.activeTroll = ''; st.iceHits = 0; st.dodgeLeft = 0; st.roulette = null; st.feedback = null; st.lockedWrong = false;
    runCountdown(() => st.players.filter(p => !p.isMe).forEach(scheduleBot));
  }

  function checkEnd() {
    const win = E.checkWinner(st);
    if (!win) return false;
    clearAllTimers();
    S.setBgmMode('off');
    st.activeTroll = ''; st.iceHits = 0; st.dodgeLeft = 0; st.roulette = null; st.gamblePrompt = false;
    st.phase = 'finished';
    setTicker(C.pickLine('finish', { A: win.name }));
    S.play('win');
    render();
    launchConfetti();
    return true;
  }

  function launchConfetti() {
    const cv = document.getElementById('trConfetti');
    if (!cv) return;
    cv.width = cv.offsetWidth || window.innerWidth;
    cv.height = cv.offsetHeight || window.innerHeight;
    const ctx = cv.getContext('2d');
    const cols = ['#facc15', '#ec4899', '#38bdf8', '#10b981', '#a855f7', '#fb923c'];
    const parts = Array.from({ length: 90 }, () => ({
      x: Math.random() * cv.width, y: -20 - Math.random() * 140,
      w: 6 + Math.random() * 6, h: 6 + Math.random() * 8,
      vx: -2 + Math.random() * 4, vy: 2.5 + Math.random() * 4, r: Math.random() * 6, c: cols[Math.floor(Math.random() * cols.length)],
    }));
    let f = 0;
    (function step() {
      if (st.phase !== 'finished' || f++ > 180) return;
      ctx.clearRect(0, 0, cv.width, cv.height);
      for (const p of parts) { p.x += p.vx; p.y += p.vy; p.r += 0.1; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); ctx.restore(); }
      requestAnimationFrame(step);
    })();
  }

  // ==================== ONLINE MULTIPLAYER ====================
  async function refreshRooms() {
    try { st.openRooms = await O.listOpenRooms(); st.err = ''; } catch (e) { st.err = e.message; }
    if (st.phase === 'lobby' && st.mode === 'online') render();
  }

  function mapOnlPlayers(rows) {
    return (rows || []).map(r => {
      const ch = C.RACER_CHARS.find(c => c.id === r.char_id) || C.RACER_CHARS[0];
      const existing = st.players.find(p => p.id === r.user_id);
      const isMe = r.user_id === st.myUid;
      return {
        id: r.user_id,
        name: r.display_name,
        isMe,
        char: ch,
        pos: Number(r.pos) || 0,
        streak: Number(r.streak) || 0,
        maxStreak: Number(r.max_streak) || 0,
        correct: Number(r.correct) || 0,
        wrong: Number(r.wrong) || 0,
        sabotages: Number(r.sabotages) || 0,
        shield: !!r.shield,
        item: isMe && existing ? (existing.item || r.item || '') : (r.item || ''),
        pendingTroll: r.pending_troll || '',
        anim: r.anim || '', animUntil: Number(r.anim_until) || 0,
        stunUntil: 0,
        floatTxt: r.float_txt || '', floatUntil: Number(r.float_until) || 0,
        finished: !!r.finished, finishTs: Number(r.finish_ts) || 0,
      };
    });
  }

  async function syncOnlineOnce() {
    if (!st.onlCode || st._syncing) return;
    st._syncing = true;
    try {
      const data = await O.syncRoom(st.onlCode);
      if (!data.room) {
        stopOnlSync(); st.onlCode = ''; st.phase = 'lobby'; st.err = 'Chủ phòng đã đóng phòng.'; render(); return;
      }
      st.onlRoom = data.room;
      st.onlIsHost = data.room.host_id === st.myUid;
      st.targetDist = data.room.target_dist;
      if (data.players) st.onlPlayers = data.players;
      if (data.events && data.events.length) {
        const newest = data.events[0];
        if (st._lastEvId && newest.id > st._lastEvId) {
          setTicker(newest.msg);
          if (newest.kind === 'rocket' || newest.kind === 'banana' || newest.kind === 'troll') { S.play(newest.kind); shake(); }
        }
        st._lastEvId = Math.max(st._lastEvId, newest.id);
        st.onlEvents = data.events;
      }
      if (data.room.phase === 'lobby') {
        if (st.phase !== 'onl_lobby') {
          clearAllTimers(); S.setBgmMode('off'); st.phase = 'onl_lobby';
          O.updateMe(st.onlCode, { pos: 0, streak: 0, max_streak: 0, correct: 0, wrong: 0, sabotages: 0, shield: false, item: '', pending_troll: '', finished: false, finish_ts: 0 }).catch(() => {});
        }
        render();
      } else if (data.room.phase === 'playing') {
        st.players = mapOnlPlayers(st.onlPlayers);
        if (st.phase === 'onl_lobby' || st.phase === 'finished') {
          st.pool = E.shuffle((data.room.q_data && data.room.q_data.length) ? data.room.q_data : E.getPool(data.room.scope, data.room.lvl));
          st.gambleDone = false; st.gamblePrompt = false; st.isAllIn = false; st.activeTroll = ''; st.roulette = null;
          runCountdown();
        } else if (st.phase === 'playing') {
          checkFinalBgm();
          // Soft-update track without resetting question/feedback!
          const tr = document.querySelector('.tr-track');
          if (tr) tr.outerHTML = U.renderTrack(st);
        }
      } else if (data.room.phase === 'finished') {
        st.players = mapOnlPlayers(st.onlPlayers);
        if (st.phase !== 'finished') {
          clearAllTimers(); S.setBgmMode('off'); st.phase = 'finished'; st.activeTroll = ''; st.roulette = null;
          S.play('win'); render(); launchConfetti();
        }
      }
    } catch (e) { st.err = e.message; } finally { st._syncing = false; }
  }

  function startOnlSync() { stopRoomsPoll(); stopOnlSync(); st.onlSyncId = setInterval(syncOnlineOnce, 850); syncOnlineOnce(); }

  async function createOnlineRoom() {
    S.ensure();
    try {
      st.err = '';
      const qData = E.shuffle(E.getPool(st.cfg.scope, st.cfg.lvl)).slice(0, 45);
      const room = await O.createRoom(st.cfg, st.cfg.name, qData);
      st.myUid = O.getSession().user.id;
      st.onlCode = room.code; st.onlRoom = room; st.onlIsHost = true; st._lastEvId = 0;
      st.phase = 'onl_lobby';
      startOnlSync();
    } catch (e) { st.err = e.message; render(); }
  }

  async function joinOnlineRoom(codeArg) {
    S.ensure();
    try {
      st.err = '';
      const code = codeArg || st.joinCode;
      const room = await O.joinRoom(code, st.cfg.name, st.cfg.charId);
      st.myUid = O.getSession().user.id;
      st.onlCode = room.code; st.onlRoom = room; st.onlIsHost = room.host_id === st.myUid; st._lastEvId = 0;
      st.phase = room.phase === 'playing' ? 'onl_lobby' : 'onl_lobby';
      startOnlSync();
    } catch (e) { st.err = e.message; render(); }
  }

  async function startOnlineRace() {
    if (!st.onlIsHost || !st.onlCode) return;
    const qData = E.shuffle(E.getPool(st.cfg.scope, st.cfg.lvl)).slice(0, 45);
    await O.updateRoom(st.onlCode, { phase: 'playing', q_ids: qData.map(q => q.id), q_data: qData, winner_id: null, winner_name: null, started_at: new Date().toISOString() });
    await O.pushEvent(st.onlCode, 'info', `🏁 Chủ phòng ${st.cfg.name} đã nổ súng xuất phát!`, st.myUid, null);
    syncOnlineOnce();
  }

  async function rematchOnline() {
    if (!st.onlIsHost || !st.onlCode) return;
    for (const p of st.onlPlayers) {
      if (p.user_id === st.myUid) await O.updateMe(st.onlCode, { pos: 0, streak: 0, max_streak: 0, correct: 0, wrong: 0, sabotages: 0, shield: false, item: '', pending_troll: '', finished: false, finish_ts: 0 });
    }
    await O.updateRoom(st.onlCode, { phase: 'lobby', winner_id: null, winner_name: null });
    syncOnlineOnce();
  }

  async function leaveOnlineRoom() {
    const code = st.onlCode; const isH = st.onlIsHost;
    stopOnlSync(); clearAllTimers(); S.setBgmMode('off');
    st.onlCode = ''; st.onlRoom = null; st.onlPlayers = []; st.phase = 'lobby';
    if (code) O.leaveRoom(code, isH);
    render();
    if (st.mode === 'online') startRoomsPoll();
  }

  function copyRoomCode() {
    if (navigator.clipboard && st.onlCode) navigator.clipboard.writeText(st.onlCode).catch(() => {});
    alert('Đã copy mã phòng: ' + st.onlCode);
  }

  function setMode(m) {
    st.mode = m; st.err = ''; render();
    if (m === 'online') startRoomsPoll(); else stopRoomsPoll();
  }
  function setJoinCode(v) { st.joinCode = String(v || '').replace(/\D/g, ''); }
  function setCfg(k, v) { st.cfg[k] = v; saveCfg(); if (k !== 'name') render(); }
  function toggleMute() { S.setMuted(!S.isMuted()); render(); }
  function toggleBgm() { S.toggleBgm(); render(); }
  function exitLobby() {
    if (st.mode === 'online' && st.onlCode) { leaveOnlineRoom(); return; }
    clearAllTimers(); S.setBgmMode('off'); st.phase = 'lobby'; st.activeTroll = ''; st.roulette = null; render();
  }

  document.addEventListener('keydown', e => {
    if (st.phase !== 'playing' || e.repeat) return;
    if (e.key === ' ' && st.feedback) { e.preventDefault(); skipFeedback(); return; }
    if (e.key === ' ' && st.roulette && !st.roulette.spinning) { e.preventDefault(); claimRoulette(); return; }
    if (e.key === ' ' && st.players.find(p => p.isMe)?.item) { e.preventDefault(); useMyItem(); return; }
    if (e.key in { '1': 1, '2': 1, '3': 1, '4': 1 }) { e.preventDefault(); answer(Number(e.key) - 1); }
  });

  loadCfg();
  global.TR = {
    setMode, setCfg, setJoinCode, refreshRooms, createOnlineRoom, joinOnlineRoom, startOnlineRace, rematchOnline, leaveOnlineRoom, copyRoomCode,
    startRace, exitLobby, toggleMute, toggleBgm, answer, skipFeedback, useMyItem, claimRoulette, hitIce, dodgeTry, chooseGamble,
  };
  document.addEventListener('DOMContentLoaded', render);
})(window);
