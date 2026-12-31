(function (global) {
  'use strict';

  const C = global.TURBO_CONST;
  const E = global.TURBO_ENGINE;
  const A = global.TURBO_AVATAR;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function renderLobby(st) {
    const bank = global.RACING_BANK || {};
    const cnt = (k) => {
      if (k === 'all') return Object.values(bank).reduce((s, a) => s + a.length, 0);
      if (k === 'both') return (bank.ttll || []).length + (bank.dv || []).length;
      return (bank[k] || []).length;
    };
    const extCnt = E.getPool(st.cfg.scope, 'extreme').length;

    return `
      <div class="tr-shell tr-lobby-wrap">
        <div class="tr-hero">
          <div>
            <div class="tr-hero-eyebrow">🏎️ BLOOKET – RACING+ · ${cnt('all').toLocaleString('vi-VN')} CÂU HỎI THẬT</div>
            <h1>Turbo Quiz Chaos</h1>
            <p>Đường đua bựa · 8 vật phẩm phản đòn · Cổng Cờ Bạc 70% · Troll UI đóng băng / lật ngược / né chuột!</p>
          </div>
          <div class="tr-hero-actions">
            <button type="button" class="tr-icon-btn" onclick="TR.toggleMute()" title="Âm thanh">${global.TURBO_SFX.isMuted() ? '🔇' : '🔊'}</button>
            <a href="./index.html" class="tr-back-link">← Trang chính</a>
          </div>
        </div>

        <div class="tr-card">
          <div class="tr-grid-2">
            <div>
              <label class="tr-label">Tên tay đua</label>
              <input id="trName" class="tr-input" maxlength="20" value="${esc(st.cfg.name)}" oninput="TR.setCfg('name', this.value)" />
            </div>
            <div>
              <label class="tr-label">Chọn xe / nhân vật</label>
              <div class="tr-chars">
                ${C.RACER_CHARS.map(ch => `
                  <button type="button" class="tr-char-btn ${st.cfg.charId === ch.id ? 'active' : ''}" onclick="TR.setCfg('charId','${ch.id}')">
                    ${A.renderRacerSvg(ch, { size: 46 })}
                    <span>${ch.name}</span>
                  </button>
                `).join('')}
              </div>
            </div>
          </div>

          <div class="tr-sep"></div>

          <div class="tr-grid-3">
            <div>
              <label class="tr-label">Môn học</label>
              <div class="tr-pills">
                ${C.SCOPES.map(s => `<button type="button" class="tr-pill ${st.cfg.scope === s.key ? 'active' : ''}" onclick="TR.setCfg('scope','${s.key}')">${s.label} (${cnt(s.key)})</button>`).join('')}
              </div>
            </div>
            <div>
              <label class="tr-label">Độ khó câu hỏi</label>
              <div class="tr-pills">
                <button type="button" class="tr-pill ${st.cfg.lvl === 'all' ? 'active' : ''}" onclick="TR.setCfg('lvl','all')">Tất cả</button>
                <button type="button" class="tr-pill ${st.cfg.lvl === '1' ? 'active' : ''}" onclick="TR.setCfg('lvl','1')">M1</button>
                <button type="button" class="tr-pill ${st.cfg.lvl === '2' ? 'active' : ''}" onclick="TR.setCfg('lvl','2')">M2</button>
                <button type="button" class="tr-pill ${st.cfg.lvl === '3' ? 'active' : ''}" onclick="TR.setCfg('lvl','3')">M3</button>
                <button type="button" class="tr-pill ${st.cfg.lvl === 'hard' ? 'active' : ''}" onclick="TR.setCfg('lvl','hard')">🔥 Nâng cao</button>
                <button type="button" class="tr-pill tr-pill-ext ${st.cfg.lvl === 'extreme' ? 'active' : ''}" onclick="TR.setCfg('lvl','extreme')">💀 Cực khó (${extCnt})</button>
              </div>
            </div>
            <div>
              <label class="tr-label">Đường đua &amp; Bot</label>
              <div class="tr-pills" style="margin-bottom:6px">
                ${C.TRACK_LENGTHS.map(t => `<button type="button" class="tr-pill ${st.cfg.targetDist === t.val ? 'active' : ''}" onclick="TR.setCfg('targetDist',${t.val})">${t.label}</button>`).join('')}
              </div>
              <div class="tr-pills" style="margin-bottom:6px">
                ${[1, 2, 3, 4, 5].map(n => `<button type="button" class="tr-pill ${st.cfg.botCount === n ? 'active' : ''}" onclick="TR.setCfg('botCount',${n})">${n} Bot</button>`).join('')}
              </div>
              <div class="tr-pills">
                ${Object.entries(C.DIFFICULTY_MOD).map(([k, v]) => `<button type="button" class="tr-pill ${st.cfg.botDiff === k ? 'active' : ''}" onclick="TR.setCfg('botDiff','${k}')">Bot: ${v.label}</button>`).join('')}
              </div>
            </div>
          </div>

          <div class="tr-lobby-foot">
            <div class="tr-hint">Phím tắt: <b>1–4</b> chọn đáp án · <b>Space</b> dùng vật phẩm</div>
            <button type="button" class="tr-start-btn" onclick="TR.startRace()">🏁 BẮT ĐẦU ĐUA!</button>
          </div>
        </div>
      </div>
    `;
  }

  function renderTrack(st) {
    const now = Date.now();
    const ranked = E.calcRankings(st.players);
    const rankMap = new Map(ranked.map((p, i) => [p.id, i + 1]));
    const me = st.players.find(p => p.isMe) || st.players[0];
    const anyFinal = st.players.some(p => p.pos / st.targetDist >= C.FINAL_LAP_RATIO);

    return `
      <div class="tr-track ${anyFinal ? 'final-lap' : ''}">
        <div class="tr-ticker">
          <span class="tr-ticker-tag">${anyFinal ? '🚨 FINAL LAP' : '🎙️ LIVE'}</span>
          <span class="tr-ticker-txt">${esc(st.ticker)}</span>
        </div>

        <div class="tr-hud-row">
          <div class="tr-hud-chips">
            <span class="tr-chip">Hạng <b>#${rankMap.get(me.id)}/${st.players.length}</b></span>
            <span class="tr-chip">Quãng <b>${me.pos.toFixed(1)}/${st.targetDist}</b></span>
            <span class="tr-chip ${me.streak >= 3 ? 'hot' : ''}">Chuỗi <b>${me.streak >= 5 ? '🔥' : ''}${me.streak}</b></span>
          </div>
          <div class="tr-hud-right">
            ${me.item ? `<button type="button" class="tr-item-btn" onclick="TR.useMyItem()">${C.ITEMS[me.item].icon} Dùng: ${C.ITEMS[me.item].name} <kbd>Space</kbd></button>` : `<span class="tr-chip dim">🎁 ${3 - (me.streak % 3)} câu nữa có đồ</span>`}
            <button type="button" class="tr-icon-btn sm" onclick="TR.toggleMute()">${global.TURBO_SFX.isMuted() ? '🔇' : '🔊'}</button>
            <button type="button" class="tr-exit-btn" onclick="TR.exitLobby()">Thoát</button>
          </div>
        </div>

        <div class="tr-lanes">
          <div class="tr-gate" style="left:${Math.round(C.GAMBLE_AT_RATIO * 82 + 8)}%"><span>🎰 70%</span></div>
          <div class="tr-finish" style="left:90%"></div>
          ${st.players.map((p, idx) => {
            const pct = Math.min(100, Math.max(0, (p.pos / st.targetDist) * 100));
            const leftPct = 4 + pct * 0.84;
            const rk = rankMap.get(p.id);
            const animCls = (p.animUntil > now && p.anim) ? ('anim-' + p.anim) : '';
            const showFloat = p.floatUntil > now && p.floatTxt;
            return `
              <div class="tr-lane ${p.isMe ? 'me' : ''}">
                <div class="tr-lane-tag">#${rk}</div>
                <div class="tr-racer ${animCls}" style="left:${leftPct.toFixed(2)}%">
                  ${showFloat ? `<div class="tr-float">${esc(p.floatTxt)}</div>` : ''}
                  <div class="tr-racer-name ${p.isMe ? 'me' : ''}">${esc(p.name)}${p.shield ? ' 🛡️' : ''}</div>
                  ${A.renderRacerSvg(p.char, { size: st.players.length > 4 ? 42 : 48, shield: p.shield, streak: p.streak, boost: p.anim === 'boost' && p.animUntil > now, dizzy: p.stunUntil > now || (p.anim === 'spin' && p.animUntil > now), crown: rk === 1 && p.pos > 0 })}
                </div>
              </div>
            `;
          }).join('')}
          ${st.proj ? `<div class="tr-proj">${esc(C.ITEMS[st.proj.kind]?.icon || '💥')}</div>` : ''}
        </div>
      </div>
    `;
  }

  function renderQuiz(st) {
    if (st.phase === 'countdown') {
      return `<div class="tr-quiz tr-center"><div class="tr-countdown">${st.countdownVal > 0 ? st.countdownVal : 'GO!'}</div></div>`;
    }
    if (st.gamblePrompt) {
      return `
        <div class="tr-quiz tr-gamble-box">
          <div class="tr-gamble-title">🎰 CỔNG CỜ BẠC (MỐC 70%)!</div>
          <p class="tr-gamble-sub">Câu kế tiếp bạn muốn đánh cược kiểu gì?</p>
          <div class="tr-gamble-btns">
            <button type="button" class="tr-gbtn safe" onclick="TR.chooseGamble(false)">🛡️ Chơi an toàn<small>Đúng +1.0+ · Sai khóa 1.2s</small></button>
            <button type="button" class="tr-gbtn allin" onclick="TR.chooseGamble(true)">🔥 ALL-IN!<small>Đúng <b>+3.0</b> · Sai <b>−2.0</b></small></button>
          </div>
        </div>
      `;
    }

    const q = st.curQ;
    if (!q) return `<div class="tr-quiz tr-center">Đang chuẩn bị câu hỏi…</div>`;
    const isFlip = st.activeTroll === 'flip_screen';
    const isIce = st.activeTroll === 'ice_block' && st.iceHits > 0;
    const isDodge = st.activeTroll === 'troll_dodge' && st.dodgeLeft > 0;
    const imgSrc = q.img ? ('lbt_imgs/' + q.img) : '';
    const subjLbl = ({ ttll: 'TTLL', dv: 'Địa văn', lbt: 'La bàn từ', mtt: 'Máy tàu thủy', qlatld: 'QLATLĐ', ktct: 'KTCT' })[q.s] || q.s;

    return `
      <div class="tr-quiz ${isFlip ? 'tr-flipped' : ''} ${st.lockedWrong ? 'tr-locked-smoke' : ''} ${st.isAllIn ? 'tr-allin-border' : ''}">
        ${isIce ? `
          <button type="button" class="tr-ice-overlay" onclick="TR.hitIce()">
            <div class="tr-ice-icon">🧊</div>
            <div class="tr-ice-txt">MÀN HÌNH ĐÓNG BĂNG!</div>
            <div class="tr-ice-sub">Đập tan lớp băng — còn <b>${st.iceHits}</b> cú click!</div>
          </button>
        ` : ''}

        <div class="tr-q-top">
          <div class="tr-q-meta">
            <span class="tr-subj-tag">${esc(subjLbl)}</span>
            ${q.extreme ? '<span class="tr-ext-badge">💀 Cực khó +0.5</span>' : ''}
            ${st.isAllIn ? '<span class="tr-allin-badge">🎰 ALL-IN</span>' : ''}
            ${isFlip ? '<span class="tr-troll-badge">🙃 Chồng cây chuối mà đọc!</span>' : ''}
            ${isDodge ? `<span class="tr-troll-badge">🏃 Nút đúng sẽ né ${st.dodgeLeft} lần!</span>` : ''}
          </div>
          <div class="tr-speed-wrap">
            <span id="trSpeedLbl" class="tr-speed-lbl">⚡ Speed Bonus 2.5s</span>
            <div class="tr-speed-track"><div id="trSpeedFill" class="tr-speed-fill" style="width:100%"></div></div>
          </div>
        </div>

        <div class="tr-q-text">
          ${esc(q.q)}
          ${imgSrc ? `<div class="tr-q-img-wrap"><img src="${esc(imgSrc)}" alt="Hình" class="tr-q-img" onerror="this.parentElement.style.display='none'"/></div>` : ''}
        </div>

        <div class="tr-opts">
          ${st.curOpts.map((txt, i) => {
            let cls = 'tr-opt c' + i;
            if (st.feedback) {
              if (i === st.curCorrect) cls += ' right';
              else if (i === st.lastPick) cls += ' wrong';
              else cls += ' dim';
            }
            const dodgeStyle = (isDodge && i === st.curCorrect && st.dodgeOffset) ? `transform:translate(${st.dodgeOffset.x}px,${st.dodgeOffset.y}px);position:relative;z-index:15;` : '';
            const dodgeEv = (isDodge && i === st.curCorrect) ? `onmouseenter="TR.dodgeTry(event)" ontouchstart="TR.dodgeTry(event)"` : '';
            return `<button type="button" ${st.lockedWrong || st.feedback ? 'disabled' : ''} ${dodgeEv} style="${dodgeStyle}" class="${cls}" onclick="TR.answer(${i})"><span class="tr-key">${i + 1}</span><span class="tr-opt-txt">${esc(txt)}</span></button>`;
          }).join('')}
        </div>

        ${st.feedback ? `<div class="tr-fb ${st.feedback.ok ? 'ok' : 'bad'}">${esc(st.feedback.msg)}${q.e ? ` <span class="tr-fb-exp">· ${esc(q.e)}</span>` : ''}</div>` : ''}
        ${st.lockedWrong ? `<div class="tr-smoke-banner">💨 Xịt lốp! Khóa 1.2s…</div>` : ''}
      </div>
    `;
  }

  function renderRoulette(st) {
    if (!st.roulette) return '';
    const r = st.roulette;
    const it = C.ITEMS[r.curId] || C.ITEMS.nitro;
    return `
      <div class="tr-modal-bg">
        <div class="tr-modal">
          <div class="tr-modal-kicker">🎁 HỘP VẬT PHẨM BÍ ẨN · STREAK ${r.streak}!</div>
          <div class="tr-roul-icon ${r.spinning ? 'spin' : ''}">${it.icon}</div>
          <div class="tr-roul-name">${esc(it.name)}</div>
          <div class="tr-roul-desc">${esc(it.desc)}</div>
          ${!r.spinning ? `<button type="button" class="tr-start-btn sm" onclick="TR.claimRoulette()">NHẬN VẬT PHẨM ▶</button>` : `<div class="tr-hint">Đang quay theo thứ hạng…</div>`}
        </div>
      </div>
    `;
  }

  function renderPodium(st) {
    const ranked = E.calcRankings(st.players);
    const me = st.players.find(p => p.isMe) || st.players[0];
    const myRank = ranked.findIndex(p => p.id === me.id) + 1;
    const acc = (me.correct + me.wrong) ? Math.round((me.correct / (me.correct + me.wrong)) * 100) : 0;
    const top3 = [ranked[1], ranked[0], ranked[2]].filter(Boolean);
    const lastId = ranked.length > 1 ? ranked[ranked.length - 1].id : '';

    return `
      <div class="tr-shell tr-podium-wrap">
        <canvas id="trConfetti" class="tr-confetti"></canvas>
        <div class="tr-card tr-podium-card">
          <div class="tr-hero-eyebrow" style="text-align:center">🏁 KẾT THÚC CUỘC ĐUA</div>
          <h2 class="tr-podium-title">${myRank === 1 ? '🏆 BẠN VÔ ĐỊCH!' : `Bạn về hạng #${myRank}/${ranked.length}`}</h2>

          <div class="tr-podium-stage">
            ${top3.map(p => {
              const rk = ranked.findIndex(x => x.id === p.id) + 1;
              return `
                <div class="tr-pedestal r${rk}">
                  ${A.renderRacerSvg(p.char, { size: rk === 1 ? 64 : 52, crown: rk === 1, clown: p.id === lastId })}
                  <div class="tr-ped-name">${esc(p.name)}${p.isMe ? ' (Bạn)' : ''}</div>
                  <div class="tr-ped-block">#${rk}</div>
                </div>
              `;
            }).join('')}
          </div>

          <div class="tr-stats-row">
            <div class="tr-stat"><b>${acc}%</b><span>Chính xác (${me.correct}/${me.correct + me.wrong})</span></div>
            <div class="tr-stat"><b>🔥 ${me.maxStreak}</b><span>Streak cao nhất</span></div>
            <div class="tr-stat"><b>💣 ${me.sabotages || 0}</b><span>Chơi bẩn thành công</span></div>
          </div>

          <div class="tr-rank-list">
            ${ranked.map((p, i) => `
              <div class="tr-rank-row ${p.isMe ? 'me' : ''}">
                <span>${i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : (i === ranked.length - 1 ? '🤡' : '#' + (i + 1))}</span>
                <span class="tr-rk-name">${esc(p.name)}${p.isMe ? ' (Bạn)' : ''}</span>
                <span class="tr-rk-pos">${p.pos.toFixed(1)}/${st.targetDist}</span>
              </div>
            `).join('')}
          </div>

          <div class="tr-podium-actions">
            <button type="button" class="tr-start-btn" onclick="TR.startRace()">🔁 Đua lại</button>
            <button type="button" class="tr-back-btn" onclick="TR.exitLobby()">⚙ Đổi cấu hình</button>
            <a href="./index.html" class="tr-back-btn">← Trang chính</a>
          </div>
        </div>
      </div>
    `;
  }

  global.TURBO_UI = { renderLobby, renderTrack, renderQuiz, renderRoulette, renderPodium };
})(window);
