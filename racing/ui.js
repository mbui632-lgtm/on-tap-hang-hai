(function (global) {
  'use strict';

  const C = global.TURBO_CONST;
  const E = global.TURBO_ENGINE;
  const A = global.TURBO_AVATAR;
  const S = global.TURBO_SFX;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function soundBtns(sm) {
    const cls = sm ? 'tr-icon-btn sm' : 'tr-icon-btn';
    return `
      <button type="button" class="${cls}" onclick="TR.toggleBgm()" title="Nhạc đua kịch tính">${S.isBgmMuted() ? '🔇🎵' : '🎵'}</button>
      <button type="button" class="${cls}" onclick="TR.toggleMute()" title="Hiệu ứng âm thanh">${S.isMuted() ? '🔇' : '🔊'}</button>
    `;
  }

  function renderModeTabs(mode) {
    return `
      <div class="tr-mode-tabs">
        <button type="button" class="tr-mtab ${mode === 'solo' ? 'active' : ''}" onclick="TR.setMode('solo')">🏎️ Đua với Bot (Solo)</button>
        <button type="button" class="tr-mtab ${mode === 'online' ? 'active' : ''}" onclick="TR.setMode('online')">🌐 Đua Online (Nhiều người)</button>
      </div>
    `;
  }

  function renderConfigGrid(st, disabled) {
    const dis = disabled ? 'disabled' : '';
    const bank = global.RACING_BANK || {};
    const cnt = (k) => {
      if (k === 'all') return Object.values(bank).reduce((s, a) => s + a.length, 0);
      if (k === 'both') return (bank.ttll || []).length + (bank.dv || []).length;
      return (bank[k] || []).length;
    };
    const extCnt = E.getPool(st.cfg.scope, 'extreme').length;
    const isOnl = st.mode === 'online';

    return `
      <div class="tr-grid-3">
        <div>
          <label class="tr-label">Môn học</label>
          <div class="tr-pills">
            ${C.SCOPES.map(s => `<button type="button" ${dis} class="tr-pill ${st.cfg.scope === s.key ? 'active' : ''}" onclick="TR.setCfg('scope','${s.key}')">${s.label} (${cnt(s.key)})</button>`).join('')}
          </div>
        </div>
        <div>
          <label class="tr-label">Độ khó câu hỏi</label>
          <div class="tr-pills">
            <button type="button" ${dis} class="tr-pill ${st.cfg.lvl === 'all' ? 'active' : ''}" onclick="TR.setCfg('lvl','all')">Tất cả</button>
            <button type="button" ${dis} class="tr-pill ${st.cfg.lvl === '1' ? 'active' : ''}" onclick="TR.setCfg('lvl','1')">M1</button>
            <button type="button" ${dis} class="tr-pill ${st.cfg.lvl === '2' ? 'active' : ''}" onclick="TR.setCfg('lvl','2')">M2</button>
            <button type="button" ${dis} class="tr-pill ${st.cfg.lvl === '3' ? 'active' : ''}" onclick="TR.setCfg('lvl','3')">M3</button>
            <button type="button" ${dis} class="tr-pill ${st.cfg.lvl === 'hard' ? 'active' : ''}" onclick="TR.setCfg('lvl','hard')">🔥 Nâng cao</button>
            <button type="button" ${dis} class="tr-pill tr-pill-ext ${st.cfg.lvl === 'extreme' ? 'active' : ''}" onclick="TR.setCfg('lvl','extreme')">💀 Cực khó (${extCnt})</button>
          </div>
        </div>
        <div>
          <label class="tr-label">Đường đua &amp; Bot</label>
          <div class="tr-pills" style="margin-bottom:6px">
            ${C.TRACK_LENGTHS.map(t => `<button type="button" ${dis} class="tr-pill ${st.cfg.targetDist === t.val ? 'active' : ''}" onclick="TR.setCfg('targetDist',${t.val})">${t.label}</button>`).join('')}
          </div>
          ${!isOnl ? `
            <div class="tr-pills" style="margin-bottom:6px">
              ${[1, 2, 3, 4, 5].map(n => `<button type="button" class="tr-pill ${st.cfg.botCount === n ? 'active' : ''}" onclick="TR.setCfg('botCount',${n})">${n} Bot</button>`).join('')}
            </div>
            <div class="tr-pills">
              ${Object.entries(C.DIFFICULTY_MOD).map(([k, v]) => `<button type="button" class="tr-pill ${st.cfg.botDiff === k ? 'active' : ''}" onclick="TR.setCfg('botDiff','${k}')">Bot: ${v.label}</button>`).join('')}
            </div>
          ` : `
            <div class="tr-hint">Chế độ phòng Online: đua trực tiếp với tất cả bạn bè đang vào phòng!</div>
          `}
        </div>
      </div>
    `;
  }

  function renderLobby(st) {
    const bank = global.RACING_BANK || {};
    const total = Object.values(bank).reduce((s, a) => s + a.length, 0);
    const hasAuth = !!global.TURBO_ONLINE.getSession();

    return `
      <div class="tr-shell tr-lobby-wrap">
        <div class="tr-hero">
          <div>
            <div class="tr-hero-eyebrow">🏎️ BLOOKET – RACING+ · ${total.toLocaleString('vi-VN')} CÂU HỎI THẬT</div>
            <h1>Turbo Quiz Chaos</h1>
            <p>Đua solo hoặc mở phòng nhiều người · 8 vật phẩm phản đòn · Cổng Cờ Bạc 70% · Nhạc đua kịch tính!</p>
          </div>
          <div class="tr-hero-actions">
            ${soundBtns(false)}
            <a href="./index.html" class="tr-back-link">← Trang chính</a>
          </div>
        </div>

        ${renderModeTabs(st.mode)}

        <div class="tr-card">
          ${st.err ? `<div class="tr-err">⚠️ ${esc(st.err)}</div>` : ''}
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

          ${st.mode === 'solo' ? `
            ${renderConfigGrid(st, false)}
            <div class="tr-lobby-foot">
              <div class="tr-hint">Phím tắt: <b>1–4</b> đáp án · <b>Space</b> dùng đồ / câu tiếp</div>
              <button type="button" class="tr-start-btn" onclick="TR.startRace()">🏁 BẮT ĐẦU ĐUA!</button>
            </div>
          ` : `
            ${!hasAuth ? `
              <div class="tr-err" style="margin-bottom:12px">🔑 Bạn cần đăng nhập tài khoản ở <a href="./index.html" style="color:#fde047;text-decoration:underline;font-weight:900">Trang chính</a> 1 lần trước khi tạo/vào phòng Online nhé!</div>
            ` : ''}
            <div class="tr-open-rooms" style="margin-top:0;padding-top:0;border-top:none;margin-bottom:14px">
              <div class="tr-or-head">
                <span class="tr-label" style="margin:0">🌐 Phòng chung đang mở — bấm vào đua ngay (${st.openRooms.length})</span>
                <button type="button" class="tr-pill" onclick="TR.refreshRooms()">↻ Làm mới</button>
              </div>
              ${st.openRooms.length ? `
                <div class="tr-or-list">
                  ${st.openRooms.map(r => `
                    <div class="tr-or-item">
                      <div>
                        <div class="tr-or-code">🏁 Phòng của ${esc(r.host_name)} <span style="opacity:.6;font-size:11px">#${esc(r.code)}</span></div>
                        <div class="tr-or-meta">${esc(r.scope.toUpperCase())} · ${esc(r.lvl === 'all' ? 'Tất cả' : r.lvl)} · ${r.target_dist} bước · 👥 ${r.player_count || 1} người · ${r.phase === 'playing' ? '🟢 Đang đua' : '⏳ Đang chờ'}</div>
                      </div>
                      <button type="button" class="tr-join-btn sm" onclick="TR.joinOnlineRoom('${esc(r.code)}')">Vào ngay →</button>
                    </div>
                  `).join('')}
                </div>
              ` : `<div class="tr-hint" style="padding:10px 12px;border-radius:12px;background:#0f172a;border:1px dashed var(--border)">Chưa có phòng chung nào — bấm <b>Tạo phòng chung</b> bên dưới, mọi người vào tab này là thấy và vào được ngay (không cần nhập mã)!</div>`}
            </div>
            <div class="tr-sep"></div>
            ${renderConfigGrid(st, false)}
            <div class="tr-onl-actions">
              <div class="tr-hint">Phòng tạo ra sẽ <b>công khai</b> — ai cũng thấy và bấm vào đua cùng được ngay!</div>
              <button type="button" class="tr-start-btn" onclick="TR.createOnlineRoom()">➕ TẠO PHÒNG CHUNG</button>
            </div>
          `}
        </div>
      </div>
    `;
  }

  function renderOnlineLobby(st) {
    const r = st.onlRoom;
    const isHost = st.onlIsHost;
    const scopeMap = Object.fromEntries(C.SCOPES.map(s => [s.key, s.label]));
    return `
      <div class="tr-shell tr-lobby-wrap">
        <div class="tr-hero">
          <div>
            <div class="tr-hero-eyebrow">🌐 PHÒNG CHUNG CÔNG KHAI · #${esc(r.code)}</div>
            <h1>Phòng của ${esc(r.host_name)}</h1>
            <p>${esc(scopeMap[r.scope] || r.scope)} · ${r.target_dist} bước · Mức ${esc(r.lvl)} · <b>${st.onlPlayers.length} tay đua</b> — ai mở mục Đua Online đều bấm vào được ngay!</p>
          </div>
          <div class="tr-hero-actions">
            ${soundBtns(false)}
            <button type="button" class="tr-back-link" onclick="TR.leaveOnlineRoom()">Rời phòng</button>
          </div>
        </div>

        <div class="tr-card">
          ${st.err ? `<div class="tr-err">⚠️ ${esc(st.err)}</div>` : ''}
          <div class="tr-label">Tay đua trong phòng (${st.onlPlayers.length})</div>
          <div class="tr-roster">
            ${st.onlPlayers.map(p => {
              const ch = C.RACER_CHARS.find(c => c.id === p.char_id) || C.RACER_CHARS[0];
              const isH = p.user_id === r.host_id;
              return `
                <div class="tr-roster-item ${p.user_id === st.myUid ? 'me' : ''}">
                  ${A.renderRacerSvg(ch, { size: 46, crown: isH })}
                  <div class="tr-roster-name">${esc(p.display_name)}${isH ? ' 👑' : ''}</div>
                </div>
              `;
            }).join('')}
          </div>

          <div class="tr-sep"></div>
          <div class="tr-feed-box">
            ${(st.onlEvents || []).slice(0, 3).map(e => `<div class="tr-feed-line">${esc(e.msg)}</div>`).join('') || '<div class="tr-hint">Phòng đang mở công khai — đợi mọi người bấm <b>Vào ngay</b> trên danh sách phòng chung…</div>'}
          </div>

          <div class="tr-lobby-foot">
            <div class="tr-hint">${isHost ? 'Bạn là chủ phòng — bấm khi mọi người đã vào đủ!' : 'Đang chờ chủ phòng bấm bắt đầu…'}</div>
            ${isHost
              ? `<button type="button" class="tr-start-btn" onclick="TR.startOnlineRace()">🏁 BẮT ĐẦU ĐUA (${st.onlPlayers.length} người)!</button>`
              : `<button type="button" class="tr-back-btn" disabled>⏳ Chờ chủ phòng…</button>`}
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
    const myRank = rankMap.get(me.id) || 1;
    const leader = ranked[0];
    const second = ranked[1];
    const gapTxt = myRank === 1
      ? (second ? `Dẫn +${(me.pos - second.pos).toFixed(1)}` : 'Dẫn đầu!')
      : `Kém Top 1: −${(leader.pos - me.pos).toFixed(1)}`;
    const anyFinal = st.players.some(p => p.pos / st.targetDist >= C.FINAL_LAP_RATIO);

    return `
      <div class="tr-track ${anyFinal ? 'final-lap' : ''} ${st.shakeUntil > now ? 'shake' : ''}">
        <div class="tr-ticker">
          <span class="tr-ticker-tag">${anyFinal ? '🚨 FINAL LAP' : (st.mode === 'online' ? '🌐 LIVE' : '🎙️ LIVE')}</span>
          <span class="tr-ticker-txt">${esc(st.ticker)}</span>
        </div>

        <div class="tr-hud-row">
          <div class="tr-hud-chips">
            <span class="tr-chip rank">Hạng <b>#${myRank}/${st.players.length}</b></span>
            <span class="tr-chip gap">${gapTxt}</span>
            <span class="tr-chip"><b>${me.pos.toFixed(1)}</b>/${st.targetDist}</span>
            <span class="tr-chip ${me.streak >= 3 ? 'hot' : ''}">Chuỗi <b>${me.streak >= 5 ? '🔥' : ''}${me.streak}</b></span>
          </div>
          <div class="tr-hud-right">
            ${me.item ? `<button type="button" class="tr-item-btn" onclick="TR.useMyItem()">${C.ITEMS[me.item].icon} Dùng: ${C.ITEMS[me.item].name} <kbd>Space</kbd></button>` : `<span class="tr-chip dim">🎁 ${3 - (me.streak % 3)} câu nữa có đồ</span>`}
            ${soundBtns(true)}
            <button type="button" class="tr-exit-btn" onclick="TR.exitLobby()">Thoát</button>
          </div>
        </div>

        <div class="tr-lanes">
          <div class="tr-gate" style="left:${Math.round(C.GAMBLE_AT_RATIO * 82 + 8)}%"><span>🎰 70%</span></div>
          <div class="tr-finish" style="left:90%"></div>
          ${st.players.map(p => {
            const pct = Math.min(100, Math.max(0, (p.pos / st.targetDist) * 100));
            const leftPct = 4 + pct * 0.84;
            const rk = rankMap.get(p.id);
            const animCls = (p.animUntil > now && p.anim) ? ('anim-' + p.anim) : '';
            const showFloat = p.floatUntil > now && p.floatTxt;
            const threat = !p.isMe && p.item && C.ITEMS[p.item] ? C.ITEMS[p.item].icon : '';
            return `
              <div class="tr-lane ${p.isMe ? 'me' : ''}">
                <div class="tr-lane-tag">#${rk}</div>
                <div class="tr-racer ${animCls}" style="left:${leftPct.toFixed(2)}%">
                  ${showFloat ? `<div class="tr-float">${esc(p.floatTxt)}</div>` : ''}
                  <div class="tr-racer-name ${p.isMe ? 'me' : ''}">${esc(p.name)}${p.shield ? ' 🛡️' : ''}${threat ? ' ' + threat : ''}</div>
                  ${A.renderRacerSvg(p.char, { size: st.players.length > 4 ? 40 : 46, shield: p.shield, streak: p.streak, boost: p.anim === 'boost' && p.animUntil > now, dizzy: p.stunUntil > now || (p.anim === 'spin' && p.animUntil > now), crown: rk === 1 && p.pos > 0 })}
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
            <button type="button" class="tr-gbtn safe" onclick="TR.chooseGamble(false)">🛡️ Chơi an toàn<small>Đúng +1.0+ · Sai không tụt</small></button>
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
    const maxSec = (st.speedWindowMs / 1000).toFixed(1);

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
            <span id="trSpeedLbl" class="tr-speed-lbl">⚡ Speed Bonus ${maxSec}s</span>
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

        ${st.feedback ? `
          <div class="tr-fb ${st.feedback.ok ? 'ok' : 'bad'}">
            <div class="tr-fb-row">
              <span>${esc(st.feedback.msg)}</span>
              <button type="button" class="tr-next-btn" onclick="TR.skipFeedback()">Tiếp ngay →</button>
            </div>
            ${q.e ? `<div class="tr-fb-exp">💡 ${esc(q.e)}</div>` : ''}
          </div>
        ` : ''}
        ${st.lockedWrong ? `<div class="tr-smoke-banner">💨 Xịt lốp!</div>` : ''}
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
            ${st.mode === 'online'
              ? (st.onlIsHost ? `<button type="button" class="tr-start-btn" onclick="TR.rematchOnline()">🔁 Đua lại cả phòng</button>` : `<button type="button" class="tr-back-btn" disabled>⏳ Chờ chủ phòng đua lại…</button>`)
              : `<button type="button" class="tr-start-btn" onclick="TR.startRace()">🔁 Đua lại</button>`}
            <button type="button" class="tr-back-btn" onclick="TR.exitLobby()">⚙ Đổi cấu hình</button>
            <a href="./index.html" class="tr-back-btn">← Trang chính</a>
          </div>
        </div>
      </div>
    `;
  }

  global.TURBO_UI = { renderLobby, renderOnlineLobby, renderTrack, renderQuiz, renderRoulette, renderPodium };
})(window);
