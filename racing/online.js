(function (global) {
  'use strict';

  const SB_URL = 'https://pjbaixxzdkppcbbpfdwe.supabase.co';
  const SB_KEY = 'sb_publishable_hDPr9ZTQkBnIvxnBsLFYaw_e-5vrEU3';
  const SESS_KEY = 'hh_sb_session_v1';

  function getSession() {
    try {
      const s = JSON.parse(localStorage.getItem(SESS_KEY) || 'null');
      if (s && s.access_token && s.user && s.user.id) return s;
    } catch {}
    return null;
  }

  function saveSession(s) {
    try {
      if (s) localStorage.setItem(SESS_KEY, JSON.stringify(s));
      else localStorage.removeItem(SESS_KEY);
    } catch {}
  }

  async function validToken() {
    let s = getSession();
    if (!s) return null;
    const exp = Number(s.expires_at) || 0;
    if (exp && exp * 1000 > Date.now() + 45000) return s.access_token;
    if (!s.refresh_token) return s.access_token;
    try {
      const res = await fetch(SB_URL + '/auth/v1/token?grant_type=refresh_token', {
        method: 'POST',
        headers: { apikey: SB_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: s.refresh_token }),
      });
      if (res.ok) {
        const fresh = await res.json();
        if (fresh && fresh.access_token) {
          s = { ...s, ...fresh, user: fresh.user || s.user };
          saveSession(s);
          return s.access_token;
        }
      }
    } catch {}
    return s.access_token;
  }

  async function sbFetch(path, opts) {
    const o = opts || {};
    const headers = { apikey: SB_KEY, 'Content-Type': 'application/json', ...(o.headers || {}) };
    if (o.auth !== false) {
      const tok = await validToken();
      if (!tok) throw new Error('Chưa đăng nhập! Hãy mở Trang chính để đăng nhập 1 lần.');
      headers.Authorization = 'Bearer ' + tok;
    }
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), o.timeoutMs || 5000);
    try {
      const res = await fetch(SB_URL + path, {
        method: o.method || 'GET',
        headers,
        body: o.body,
        cache: 'no-store',
        signal: ctrl.signal,
      });
      const txt = await res.text();
      if (!res.ok) {
        let msg = txt;
        try { const j = JSON.parse(txt); msg = j.message || j.error_description || j.msg || txt; } catch {}
        throw new Error(msg || ('HTTP ' + res.status));
      }
      return txt ? JSON.parse(txt) : null;
    } finally {
      clearTimeout(timer);
    }
  }

  async function listOpenRooms() {
    const since = new Date(Date.now() - 45 * 60 * 1000).toISOString();
    const rows = await sbFetch(`/rest/v1/racing_rooms?phase=neq.finished&updated_at=gte.${encodeURIComponent(since)}&select=code,host_name,scope,lvl,target_dist,bot_fill,phase,updated_at&order=updated_at.desc&limit=15`);
    const list = Array.isArray(rows) ? rows : [];
    if (list.length) {
      try {
        const codes = list.map(r => encodeURIComponent(r.code)).join(',');
        const pls = await sbFetch(`/rest/v1/racing_room_players?room_code=in.(${codes})&select=room_code`);
        const cntMap = {};
        if (Array.isArray(pls)) pls.forEach(p => { cntMap[p.room_code] = (cntMap[p.room_code] || 0) + 1; });
        list.forEach(r => { r.player_count = cntMap[r.code] || 0; });
      } catch {}
    }
    return list;
  }

  async function createRoom(cfg, myName, qData) {
    const s = getSession();
    if (!s) throw new Error('Bạn cần đăng nhập ở Trang chính để tạo phòng Online!');
    const code = String(1000 + Math.floor(Math.random() * 9000));
    const room = {
      code,
      host_id: s.user.id,
      host_name: (myName || 'Thuyền trưởng').slice(0, 30),
      scope: cfg.scope,
      lvl: cfg.lvl,
      target_dist: cfg.targetDist,
      bot_fill: cfg.botFill != null ? cfg.botFill : 1,
      phase: 'lobby',
      q_ids: qData.map(q => q.id),
      q_data: qData,
    };
    await sbFetch('/rest/v1/racing_rooms', {
      method: 'POST',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify(room),
    });
    await joinPlayerRow(code, myName, cfg.charId);
    await pushEvent(code, 'info', `🟢 ${myName} đã mở phòng đua chung!`, s.user.id, null);
    return room;
  }

  async function joinPlayerRow(code, myName, charId) {
    const s = getSession();
    await sbFetch('/rest/v1/racing_room_players?on_conflict=room_code,user_id', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify({
        room_code: code,
        user_id: s.user.id,
        display_name: (myName || 'Tay đua').slice(0, 30),
        char_id: charId || 'muc',
        pos: 0, streak: 0, max_streak: 0, correct: 0, wrong: 0, sabotages: 0,
        shield: false, item: '', pending_troll: '', anim: '', anim_until: 0,
        float_txt: '', float_until: 0, finished: false, finish_ts: 0,
      }),
    });
  }

  async function joinRoom(code, myName, charId) {
    const clean = String(code || '').replace(/\D/g, '').trim();
    if (!clean) throw new Error('Nhập mã phòng 4 số!');
    const rows = await sbFetch(`/rest/v1/racing_rooms?code=eq.${encodeURIComponent(clean)}&select=*&limit=1`);
    if (!rows || !rows.length) throw new Error('Không tìm thấy phòng ' + clean);
    const r = rows[0];
    if (r.phase === 'finished') throw new Error('Phòng này đã đua xong!');
    await joinPlayerRow(clean, myName, charId);
    const s = getSession();
    pushEvent(clean, 'info', `🟢 ${myName} đã vào đường đua!`, s.user.id, null).catch(() => {});
    return r;
  }

  async function syncRoom(code) {
    const [rRes, pRes, eRes] = await Promise.allSettled([
      sbFetch(`/rest/v1/racing_rooms?code=eq.${encodeURIComponent(code)}&select=*&limit=1`, { timeoutMs: 4200 }),
      sbFetch(`/rest/v1/racing_room_players?room_code=eq.${encodeURIComponent(code)}&select=*`, { timeoutMs: 4200 }),
      sbFetch(`/rest/v1/racing_room_events?room_code=eq.${encodeURIComponent(code)}&select=id,kind,msg,from_id,to_id,created_at&order=id.desc&limit=8`, { timeoutMs: 4200 }),
    ]);
    if (rRes.status !== 'fulfilled') throw rRes.reason;
    const room = (rRes.value && rRes.value[0]) || null;
    return {
      room,
      players: pRes.status === 'fulfilled' && Array.isArray(pRes.value) ? pRes.value : null,
      events: eRes.status === 'fulfilled' && Array.isArray(eRes.value) ? eRes.value : null,
    };
  }

  async function updateRoom(code, patch) {
    await sbFetch(`/rest/v1/racing_rooms?code=eq.${encodeURIComponent(code)}`, {
      method: 'PATCH',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({ ...patch, updated_at: new Date().toISOString() }),
    });
  }

  async function updateMe(code, patch) {
    const s = getSession();
    if (!s) return;
    await sbFetch(`/rest/v1/racing_room_players?room_code=eq.${encodeURIComponent(code)}&user_id=eq.${encodeURIComponent(s.user.id)}`, {
      method: 'PATCH',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({ ...patch, updated_at: new Date().toISOString() }),
    });
  }

  async function pushEvent(code, kind, msg, fromId, toId) {
    await sbFetch('/rest/v1/racing_room_events', {
      method: 'POST',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({ room_code: code, kind: kind || 'info', msg: String(msg).slice(0, 180), from_id: fromId || null, to_id: toId || null }),
    });
  }

  async function attack(code, itemId, targetUid) {
    return sbFetch('/rest/v1/rpc/hh_racing_attack', {
      method: 'POST',
      body: JSON.stringify({ p_room: code, p_item: itemId, p_target: targetUid || null }),
    });
  }

  async function leaveRoom(code, isHost) {
    const s = getSession();
    if (!s || !code) return;
    if (isHost) {
      sbFetch(`/rest/v1/racing_rooms?code=eq.${encodeURIComponent(code)}`, { method: 'DELETE' }).catch(() => {});
    } else {
      sbFetch(`/rest/v1/racing_room_players?room_code=eq.${encodeURIComponent(code)}&user_id=eq.${encodeURIComponent(s.user.id)}`, { method: 'DELETE' }).catch(() => {});
    }
  }

  global.TURBO_ONLINE = { getSession, listOpenRooms, createRoom, joinRoom, syncRoom, updateRoom, updateMe, pushEvent, attack, leaveRoom };
})(window);
