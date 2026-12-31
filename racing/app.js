(function (global) {
  'use strict';

  const C = global.TURBO_CONST;
  const E = global.TURBO_ENGINE;
  const S = global.TURBO_SFX;
  const U = global.TURBO_UI;

  const st = {
    phase: 'lobby', // 'lobby' | 'countdown' | 'playing' | 'finished'
    cfg: { name: 'Thuyền trưởng', charId: 'muc', scope: 'all', lvl: 'all', botCount: 3, botDiff: 'normal', targetDist: 20 },
    targetDist: 20,
    players: [],
    pool: [],
    curQ: null,
    curOpts: [],
    curCorrect: 0,
    qStartAt: 0,
    qToken: 0,
    lockedWrong: false,
    feedback: null,
    lastPick: -1,
    gamblePrompt: false,
    gambleDone: false,
    isAllIn: false,
    activeTroll: '',
    iceHits: 0,
    dodgeLeft: 0,
    dodgeOffset: null,
    roulette: null,
    ticker: '',
    proj: null,
    countdownVal: 3,
    timers: [],
    loopId: null,
    botTimers: [],
  };

  function loadCfg() {
    try {
      const saved = JSON.parse(localStorage.getItem('tr_turbo_cfg') || 'null');
      if (saved && typeof saved === 'object') Object.assign(st.cfg, saved);
    } catch {}
  }
  function saveCfg() { try { localStorage.setItem('tr_turbo_cfg', JSON.stringify(st.cfg)); } catch {} }

  function clearAllTimers() {
    st.timers.forEach(t => { clearTimeout(t); clearInterval(t); });
    st.timers = [];
    st.botTimers.forEach(t => clearTimeout(t));
    st.botTimers = [];
    if (st.loopId) { clearInterval(st.loopId); st.loopId = null; }
  }

  function root() { return document.getElementById('trRoot'); }

  function render() {
    const el = root();
    if (!el) return;
    if (st.phase === 'lobby') el.innerHTML = U.renderLobby(st);
    else if (st.phase === 'finished') el.innerHTML = U.renderPodium(st);
    else el.innerHTML = `<div class="tr-game-screen">${U.renderTrack(st)}${U.renderQuiz(st)}${U.renderRoulette(st)}</div>`;
  }

  function setTicker(txt) { st.ticker = txt; }

  function flashProj(proj) {
    if (!proj) return;
    st.proj = proj;
    st.timers.push(setTimeout(() => { st.proj = null; if (st.phase === 'playing') render(); }, 650));
  }

  function drawNextQuestion() {
    if (!st.pool.length) st.pool = E.shuffle(E.getPool(st.cfg.scope, st.cfg.lvl));
    const q = st.pool.shift();
    if (!q) return;
    const me = st.players.find(p => p.isMe);
    // Reset ALL Troll UI cleanly before applying any pending troll for THIS question!
    st.activeTroll = '';
    st.iceHits = 0;
    st.dodgeLeft = 0;
    st.dodgeOffset = null;
    st.feedback = null;
    st.lockedWrong = false;
    st.lastPick = -1;
    st.isAllIn = false;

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
    st.qStartAt = Date.now();
    st.gamblePrompt = false;
    // Consume pending Troll UI from opponent attack (strictly 1 question lifetime!)
    if (me && me.pendingTroll) {
      st.activeTroll = me.pendingTroll;
      me.pendingTroll = '';
      if (st.activeTroll === 'ice_block') st.iceHits = 3;
      if (st.activeTroll === 'troll_dodge') st.dodgeLeft = 2;
    }
    render();
  }

  function chooseGamble(allIn) {
    S.ensure();
    st.isAllIn = !!allIn;
    st.gamblePrompt = false;
    const q = st.pendingQ;
    st.pendingQ = null;
    if (q) setupQuestion(q);
    else drawNextQuestion();
  }

  function hitIce() {
    if (st.activeTroll !== 'ice_block' || st.iceHits <= 0) return;
    S.play('iceBreak');
    st.iceHits--;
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
      if (ticks >= 7) {
        clearInterval(iv);
        st.roulette.curId = finalId;
        st.roulette.spinning = false;
      }
      render();
    }, 105);
    st.timers.push(iv);
  }

  function claimRoulette() {
    if (!st.roulette || st.roulette.spinning) return;
    const me = st.players.find(p => p.isMe);
    if (me) me.item = st.roulette.finalId;
    st.roulette = null;
    render();
  }

  function useMyItem() {
    if (st.phase !== 'playing') return;
    const me = st.players.find(p => p.isMe);
    if (!me || !me.item) return;
    const id = me.item;
    me.item = '';
    const res = E.applyItemEffect(st, me.id, id);
    if (res.sfx) S.play(res.sfx);
    if (res.events && res.events.length) setTicker(res.events[res.events.length - 1].text);
    if (res.proj) flashProj(res.proj);
    checkEnd();
    render();
  }

  function answer(idx) {
    if (st.phase !== 'playing' || st.feedback || st.lockedWrong || st.gamblePrompt || st.roulette) return;
    if (st.activeTroll === 'ice_block' && st.iceHits > 0) return;
    if (Date.now() - st.qStartAt < 220) return; // Spam-click grace guard
    if (st.activeTroll === 'troll_dodge' && st.dodgeLeft > 0 && idx === st.curCorrect) { dodgeTry(); return; }

    S.ensure();
    const myTok = st.qToken;
    const me = st.players.find(p => p.isMe);
    const elapsed = Date.now() - st.qStartAt;
    const ok = idx === st.curCorrect;
    st.lastPick = idx;

    // Immediately clear UI troll after answering
    st.activeTroll = '';
    st.iceHits = 0;
    st.dodgeLeft = 0;
    st.dodgeOffset = null;

    if (ok) {
      me.correct++;
      me.streak++;
      me.maxStreak = Math.max(me.maxStreak, me.streak);
      const calc = E.calcCorrectStep(me.streak, elapsed, st.isAllIn, !!st.curQ.extreme);
      me.pos = Math.min(st.targetDist, Math.round((me.pos + calc.step) * 10) / 10);
      me.anim = 'boost';
      me.animUntil = Date.now() + 750;
      me.floatTxt = calc.label;
      me.floatUntil = Date.now() + 1000;
      S.play('right', me.streak);
      if (st.isAllIn) setTicker(C.pickLine('gambleOk', { A: me.name }));
      else if (me.streak >= 5) setTicker(C.pickLine('streak5', { A: me.name, S: me.streak }));
      else if (calc.speedBonus) setTicker(C.pickLine('speed', { A: me.name, SEC: (elapsed / 1000).toFixed(1) }));
      st.feedback = { ok: true, msg: `✅ CHÍNH XÁC! ${calc.label}` };
      if (me.pos >= st.targetDist * C.FINAL_LAP_RATIO && !me.finalAnnounced) {
        me.finalAnnounced = true;
        setTicker(C.pickLine('finalLap', { A: me.name }));
      }
      render();
      if (checkEnd()) return;
      st.timers.push(setTimeout(() => {
        if (st.phase !== 'playing' || st.qToken !== myTok) return;
        if (me.streak > 0 && me.streak % 3 === 0 && !me.item) triggerRoulette(me);
        drawNextQuestion();
      }, 950));
    } else {
      me.wrong++;
      me.streak = 0;
      S.play('wrong');
      if (st.isAllIn) {
        me.pos = Math.max(0, Math.round((me.pos - 2.0) * 10) / 10);
        me.floatTxt = '💀 −2.0!';
        me.floatUntil = Date.now() + 1200;
        setTicker(C.pickLine('gambleNo', { A: me.name }));
      } else {
        me.floatTxt = '💨 XỊT LỐP!';
        me.floatUntil = Date.now() + 1100;
        setTicker(C.pickLine('wrong', { A: me.name }));
      }
      me.anim = 'squash';
      me.animUntil = Date.now() + 900;
      st.lockedWrong = true;
      st.feedback = { ok: false, msg: `❌ Sai rồi! Đáp án đúng: ${st.curOpts[st.curCorrect]}` };
      render();
      st.timers.push(setTimeout(() => {
        if (st.phase !== 'playing' || st.qToken !== myTok) return;
        drawNextQuestion();
      }, C.WRONG_LOCK_MS));
    }
  }

  function scheduleBot(bot) {
    if (st.phase !== 'playing' || bot.finished) return;
    const wait = E.nextBotThinkMs(bot, st.cfg.botDiff);
    const tid = setTimeout(() => {
      if (st.phase !== 'playing' || bot.finished) return;
      const now = Date.now();
      if (bot.stunUntil > now) { scheduleBot(bot); return; }
      const ok = E.botRollCorrect(bot, st.cfg.botDiff);
      if (ok) {
        bot.correct++;
        bot.streak++;
        bot.maxStreak = Math.max(bot.maxStreak, bot.streak);
        const isAllIn = !bot.gambleDone && bot.pos >= st.targetDist * C.GAMBLE_AT_RATIO && Math.random() < bot.profile.allIn;
        if (isAllIn) bot.gambleDone = true;
        const calc = E.calcCorrectStep(bot.streak, 2800 + Math.random() * 2000, isAllIn, false);
        bot.pos = Math.min(st.targetDist, Math.round((bot.pos + calc.step) * 10) / 10);
        bot.anim = 'boost'; bot.animUntil = now + 650;
        bot.floatTxt = isAllIn ? '🎰 +3.0!' : `+${calc.step}`; bot.floatUntil = now + 900;
        if (isAllIn) setTicker(C.pickLine('gambleOk', { A: bot.name }));
        if (bot.pos >= st.targetDist * C.FINAL_LAP_RATIO && !bot.finalAnnounced) {
          bot.finalAnnounced = true;
          setTicker(C.pickLine('finalLap', { A: bot.name }));
        }
        // Bot Power-Up on Streak 3/6/9
        if (bot.streak > 0 && bot.streak % 3 === 0) {
          const rk = E.getRankOf(st.players, bot.id);
          const itemId = E.rollItem(rk, st.players.length);
          const res = E.applyItemEffect(st, bot.id, itemId);
          if (res.events && res.events.length) setTicker(res.events[res.events.length - 1].text);
          if (res.proj) flashProj(res.proj);
          if (res.sfx === 'banana' || res.sfx === 'rocket' || res.sfx === 'troll') S.play(res.sfx);
        }
      } else {
        bot.wrong++;
        bot.streak = 0;
        if (!bot.gambleDone && bot.pos >= st.targetDist * C.GAMBLE_AT_RATIO && Math.random() < bot.profile.allIn) {
          bot.gambleDone = true;
          bot.pos = Math.max(0, Math.round((bot.pos - 2.0) * 10) / 10);
          setTicker(C.pickLine('gambleNo', { A: bot.name }));
        }
      }
      if (!checkEnd()) {
        render();
        scheduleBot(bot);
      }
    }, wait);
    st.botTimers.push(tid);
  }

  function checkEnd() {
    const win = E.checkWinner(st);
    if (!win) return false;
    clearAllTimers();
    // Clean up all Troll UI on finish
    st.activeTroll = '';
    st.iceHits = 0;
    st.dodgeLeft = 0;
    st.roulette = null;
    st.gamblePrompt = false;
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
    const parts = Array.from({ length: 85 }, () => ({
      x: Math.random() * cv.width, y: -20 - Math.random() * 140,
      w: 6 + Math.random() * 6, h: 6 + Math.random() * 8,
      vx: -2 + Math.random() * 4, vy: 2.5 + Math.random() * 4,
      r: Math.random() * 6, c: cols[Math.floor(Math.random() * cols.length)],
    }));
    let frames = 0;
    function step() {
      if (st.phase !== 'finished' || frames++ > 180) return;
      ctx.clearRect(0, 0, cv.width, cv.height);
      for (const p of parts) {
        p.x += p.vx; p.y += p.vy; p.r += 0.1;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r);
        ctx.fillStyle = p.c; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
      requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  function startRace() {
    S.ensure();
    clearAllTimers();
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

    st.gambleDone = false;
    st.gamblePrompt = false;
    st.isAllIn = false;
    st.activeTroll = '';
    st.iceHits = 0;
    st.dodgeLeft = 0;
    st.roulette = null;
    st.feedback = null;
    st.lockedWrong = false;
    st.countdownVal = 3;
    st.phase = 'countdown';
    setTicker(C.pickLine('start'));
    render();
    S.play('countdown');

    const cd = setInterval(() => {
      st.countdownVal--;
      if (st.countdownVal > 0) {
        S.play('countdown');
        render();
      } else if (st.countdownVal === 0) {
        S.play('countdown', 'go');
        render();
      } else {
        clearInterval(cd);
        st.phase = 'playing';
        drawNextQuestion();
        st.players.filter(p => !p.isMe).forEach(scheduleBot);
        st.loopId = setInterval(() => {
          if (st.phase !== 'playing' || !st.curQ || st.feedback || st.gamblePrompt) return;
          const left = Math.max(0, C.SPEED_BONUS_MS - (Date.now() - st.qStartAt));
          const fill = document.getElementById('trSpeedFill');
          const lbl = document.getElementById('trSpeedLbl');
          if (fill) fill.style.width = ((left / C.SPEED_BONUS_MS) * 100) + '%';
          if (lbl) lbl.textContent = left > 0 ? `⚡ Speed Bonus ${(left / 1000).toFixed(1)}s` : 'Hết Speed Bonus';
        }, 80);
      }
    }, 650);
    st.timers.push(cd);
  }

  function setCfg(k, v) { st.cfg[k] = v; saveCfg(); if (k !== 'name') render(); }
  function toggleMute() { S.setMuted(!S.isMuted()); render(); }
  function exitLobby() { clearAllTimers(); st.phase = 'lobby'; st.activeTroll = ''; st.roulette = null; render(); }

  document.addEventListener('keydown', e => {
    if (st.phase !== 'playing' || e.repeat) return;
    if (e.key === ' ' && st.roulette && !st.roulette.spinning) { e.preventDefault(); claimRoulette(); return; }
    if (e.key === ' ' && st.players.find(p => p.isMe)?.item) { e.preventDefault(); useMyItem(); return; }
    if (e.key in { '1': 1, '2': 1, '3': 1, '4': 1 }) { e.preventDefault(); answer(Number(e.key) - 1); }
  });

  loadCfg();
  global.TR = { setCfg, startRace, exitLobby, toggleMute, answer, useMyItem, claimRoulette, hitIce, dodgeTry, chooseGamble };
  document.addEventListener('DOMContentLoaded', render);
})(window);
