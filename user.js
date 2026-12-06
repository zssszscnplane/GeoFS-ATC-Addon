// ==UserScript==
// @name         GeoFS ATC – Dual Airport Route · Global Random Runways
// @namespace    https://github.com/zssszscnplane/geofs-atc
// @version      1.3
// @description  Enter departure, arrival, and callsign. Randomly assigns runways. Features auto bilingual (EN/ZH) switching for mainland China airports, and JSON flight log export.
// @author       zssszscnplane
// @match        https://www.geo-fs.com/*
// @match        https://geo-fs.com/geofs.php?v=*
// @grant        GM_xmlhttpRequest
// @connect      gh-proxy.org
// @run-at       document-idle
// ==/UserScript==

(function () {
  'use strict';

  // ============================================================
  // Configuration
  // ============================================================
  const CONFIG = {
    DATA_URL: 'https://gh-proxy.org/https://raw.githubusercontent.com/zssszscnplane/GeoFS-MCDU-Addon/refs/heads/main/All%20Airports%20and%20Runway%20in%20the%20world%20.json',
    
    // Typewriter effect speed (ms/char). 40 = normal, 0 = instant, 100 = slow.
    typeSpeed: 40,
    
    // Delay before moving to the next node after selecting an option (ms).
    optionDelay: 400,

    // Contact & Links
    EMAIL: 'zssszscnplane@yeah.com',
    LINKS: [
      { text: 'Bilibili', url: 'https://space.bilibili.com/3546746969917664?spm_id_from=333.337.0.0' },
      { text: 'Xiaohongshu', url: 'https://www.xiaohongshu.com/user/profile/67f26ec0000000000e011a93' },
      { text: 'GitHub', url: 'https://github.com/zssszscnplane' }
    ]
  };

  // ============================================================
  // State
  // ============================================================
  let AIRPORTS = [];
  let airportIndex = new Map();
  let dataLoaded = false;
  let dataLoading = false;

  const ctx = {
    lang: 'en', // Default language is English
    depAirport: '', depRunway: '', depRunwayHdg: 0,
    arrAirport: '', arrRunway: '', arrRunwayHdg: 0,
    callsign: 'Cessna 123'
  };
  
  let currentNodeId = null;
  let typingTimer = null;
  let transitionTimer = null;
  let transitioning = false;
  let currentAtcText = '';
  let chatLog = [];

  // ============================================================
  // Mainland China ICAO prefix whitelist (grouped by CAAC FIR)
  // ------------------------------------------------------------
  //   ZB = Beijing FIR    ZG = Guangzhou FIR   ZH = Wuhan FIR
  //   ZJ = Sanya FIR      ZL = Lanzhou FIR     ZP = Kunming FIR (Yunnan)
  //   ZS = Shanghai FIR   ZU = Chengdu FIR     ZW = Urumqi FIR
  //   ZY = Shenyang FIR
  //
  // Deliberately NOT included:
  //   ZK — DPRK (North Korea)
  //   ZM — Mongolia
  //   VH / VM / RC — Hong Kong / Macau / Taiwan (these do not use a Z prefix)
  //
  // In addition, CN-XXXX (numeric) custom/temporary codes are treated as
  // Mainland China airports (see isMainlandChinaAirport below).
  // ============================================================
  const CN_PREFIXES = new Set(['ZB', 'ZG', 'ZH', 'ZJ', 'ZL', 'ZP', 'ZS', 'ZU', 'ZW', 'ZY']);

  /**
   * Precise check: is this ICAO code a Mainland China airport?
   * - Trims whitespace and forces upper-case before matching.
   * - CN-XXXX (numeric, e.g. CN-0001) custom codes are treated as
   *   Mainland China. The hyphen is optional, so CN0001 also matches.
   * - Requires at least 2 characters to avoid accidental matches.
   * - Only returns true for the whitelisted mainland FIR prefixes above,
   *   so ZK (DPRK) and ZM (Mongolia) are automatically excluded.
   */
  function isMainlandChinaAirport(icao) {
    const code = String(icao || '').trim().toUpperCase();
    if (!code) return false;

    // CN-XXXX (numeric) custom/temporary codes belonging to China.
    if (/^CN-?\d+$/.test(code)) return true;

    if (code.length < 2) return false;
    return CN_PREFIXES.has(code.slice(0, 2));
  }

  function rebuildIndex() {
    airportIndex.clear();
    for (const ap of AIRPORTS) {
      if (ap.icao) airportIndex.set(ap.icao.toUpperCase(), ap);
    }
  }

  // ============================================================
  // Load Global Airport Data
  // ============================================================
  function loadGlobalData() {
    if (dataLoading || dataLoaded) return;
    dataLoading = true;
    
    setStatus({ zh: '正在加载全球机场数据（约需数秒）…', en: 'Loading global airport data...' }, 'loading');
    setInputDisabled(true);

    const fetchText = (url) =>
      new Promise((resolve, reject) => {
        if (typeof GM_xmlhttpRequest === 'function') {
          GM_xmlhttpRequest({
            method: 'GET',
            url,
            onload: (res) => {
              if (res.status >= 200 && res.status < 300) resolve(res.responseText);
              else reject(new Error('HTTP ' + res.status));
            },
            onerror: reject
          });
        } else {
          fetch(url)
            .then((r) => {
              if (!r.ok) throw new Error('HTTP ' + r.status);
              return r.text();
            })
            .then(resolve)
            .catch(reject);
        }
      });

    showRetry(false);

    fetchText(CONFIG.DATA_URL)
      .then((raw) => {
        const parsed = parseAirportLines(raw);
        if (parsed.length > 0) {
          AIRPORTS = parsed;
          rebuildIndex();
          dataLoaded = true;
          setStatus({ zh: `数据已加载：${AIRPORTS.length} 个机场。`, en: `Data loaded: ${AIRPORTS.length} airports.` }, 'ok');
          setInputDisabled(false);
          showRetry(false);
          depInputEl.focus();
        } else {
          setStatus({ zh: '数据解析为空，请检查网络后点击重试。', en: 'Data parsed empty — check the network, then click Retry.' }, 'err');
          showRetry(true);
        }
      })
      .catch((err) => {
        console.warn('[GeoFS ATC] Data load failed:', err);
        setStatus({ zh: '数据加载失败，请检查网络后点击重试。', en: 'Data load failed — check the network, then click Retry.' }, 'err');
        showRetry(true);
      })
      .finally(() => { dataLoading = false; });
  }

  function parseAirportLines(raw) {
    const result = [];
    const seen = new Set();

    const pushRecord = (obj) => {
      if (!obj || typeof obj !== 'object') return;
      const icao = String(obj.icao || obj.ICAO || '').trim().toUpperCase();
      if (!icao || seen.has(icao)) return;

      const runwaysRaw = Array.isArray(obj.runways) ? obj.runways
        : (typeof obj.runways === 'string' ? obj.runways.split(',') : []);
      const usableRunways = [];
      for (const rw of runwaysRaw) {
        const val = (rw && typeof rw === 'object') ? (rw.ident || rw.name || '') : rw;
        const r = String(val || '').trim();
        if (/^H\d+$/i.test(r)) continue;
        if (!/^\d{1,2}[LRC]?\/\d{1,2}[LRC]?$/.test(r)) continue;
        usableRunways.push(r);
      }

      if (usableRunways.length === 0) return;
      seen.add(icao);
      result.push({ icao, name: obj.name || icao, runways: usableRunways });
    };

    // 1) Whole payload as one JSON document (array, or an object wrapping one).
    const whole = raw.trim();
    if (whole.charAt(0) === '[' || whole.charAt(0) === '{') {
      try {
        const doc = JSON.parse(whole);
        if (Array.isArray(doc)) doc.forEach(pushRecord);
        else if (doc && Array.isArray(doc.airports)) doc.airports.forEach(pushRecord);
        else if (doc && typeof doc === 'object') pushRecord(doc);
        if (result.length > 0) return result;
      } catch (e) {
        // Not a single JSON document - fall through to JSON Lines.
      }
    }

    // 2) JSON Lines: one object per line.
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      try { pushRecord(JSON.parse(trimmed)); } catch (e) { /* skip malformed line */ }
    }
    return result;
  }

  // ============================================================
  // Runway Parser & Lookup
  // ============================================================
  function parseRunwayIdentifiers(runwayStr) {
    const parts = runwayStr.split('/');
    if (parts.length !== 2) return null;

    const [leIdent, heIdent] = parts;
    const leNum = parseInt(leIdent, 10);
    const heNum = parseInt(heIdent, 10);

    const leHdg = isFinite(leNum) && leNum >= 1 && leNum <= 36 ? leNum * 10 : null;
    const heHdg = isFinite(heNum) && heNum >= 1 && heNum <= 36 ? heNum * 10 : null;

    return { leIdent, heIdent, leHdg, heHdg };
  }

  function lookupAirport(icao) {
    return airportIndex.get((icao || '').trim().toUpperCase()) || null;
  }

  function pickRandomRunway(airport) {
    if (!airport || !airport.runways.length) return null;

    const candidates = [];
    for (const rwStr of airport.runways) {
      const parsed = parseRunwayIdentifiers(rwStr);
      if (!parsed) continue;
      if (parsed.leHdg !== null) {
        candidates.push({ ident: parsed.leIdent, heading: parsed.leHdg });
      }
      if (parsed.heHdg !== null) {
        candidates.push({ ident: parsed.heIdent, heading: parsed.heHdg });
      }
    }

    if (candidates.length === 0) return null;

    const pick = candidates[Math.floor(Math.random() * candidates.length)];
    return { ident: pick.ident, heading: pick.heading };
  }

  function prepareContext(depIcao, arrIcao, callsign) {
    const depAp = lookupAirport(depIcao);
    if (!depAp) return { ok: false, reason: { zh: `未找到起飞机场：${depIcao}`, en: `Departure airport not found: ${depIcao}` } };
    const depRwy = pickRandomRunway(depAp);
    if (!depRwy) return { ok: false, reason: { zh: `${depAp.icao} 没有可用跑道。`, en: `${depAp.icao} has no usable runways.` } };

    const arrAp = lookupAirport(arrIcao);
    if (!arrAp) return { ok: false, reason: { zh: `未找到降落机场：${arrIcao}`, en: `Arrival airport not found: ${arrIcao}` } };
    const arrRwy = pickRandomRunway(arrAp);
    if (!arrRwy) return { ok: false, reason: { zh: `${arrAp.icao} 没有可用跑道。`, en: `${arrAp.icao} has no usable runways.` } };

    ctx.depAirport = depAp.icao;
    ctx.depRunway = depRwy.ident;
    ctx.depRunwayHdg = depRwy.heading;

    ctx.arrAirport = arrAp.icao;
    ctx.arrRunway = arrRwy.ident;
    ctx.arrRunwayHdg = arrRwy.heading;

    ctx.callsign = callsign || 'Cessna 123';

    // Automatic language detection: both airports inside mainland China FIRs.
    // Uses the precise whitelist check so that:
    //   - ZK (DPRK) / ZM (Mongolia) are never treated as Mainland China.
    //   - CN-XXXX (numeric) custom codes count as Mainland China.
    //   - VH (Hong Kong) / VM (Macau) / RC (Taiwan) stay English (they don't start with Z).
    //   - Even lowercase / whitespace-padded input is normalized before matching.
    ctx.lang = (isMainlandChinaAirport(ctx.depAirport) && isMainlandChinaAirport(ctx.arrAirport))
      ? 'zh'
      : 'en';
    
    return { ok: true };
  }

  // ============================================================
  // Flight Graph (Bilingual)
  // ============================================================
  const graph = {
    start: {
      atc: {
        en: (c) => `${c.depAirport} Clearance, ${c.callsign}, ready to copy?`,
        zh: (c) => `${c.depAirport} 放行，${c.callsign}，准备好抄收了吗？`
      },
      options: [
        {
          label: {
            en: (c) => `Request IFR clearance to ${c.arrAirport}.`,
            zh: (c) => `请求前往 ${c.arrAirport} 的 IFR 放行。`
          },
          next: 'clearance'
        }
      ]
    },
    clearance: {
      atc: {
        en: (c) => `${c.callsign}, cleared to ${c.arrAirport} as filed.`,
        zh: (c) => `${c.callsign}，按计划航路放行至 ${c.arrAirport}。`
      },
      options: [
        {
          label: {
            en: (c) => `Cleared to ${c.arrAirport}, ${c.callsign}.`,
            zh: (c) => `按计划航路放行至 ${c.arrAirport}，${c.callsign}。`
          },
          next: 'pushback'
        }
      ]
    },
    pushback: {
      atc: {
        en: (c) => `${c.callsign}, pushback approved.`,
        zh: (c) => `${c.callsign}，同意推出。`
      },
      options: [
        {
          label: {
            en: (c) => `Pushback complete, request taxi.`,
            zh: (c) => `推出完毕，请求滑行。`
          },
          next: 'taxi'
        }
      ]
    },
    taxi: {
      atc: {
        en: (c) => `${c.callsign}, taxi to runway ${c.depRunway}.`,
        zh: (c) => `${c.callsign}，滑至 ${c.depRunway} 跑道。`
      },
      options: [
        {
          label: {
            en: (c) => `Taxi to runway ${c.depRunway}, ${c.callsign}.`,
            zh: (c) => `滑至 ${c.depRunway} 跑道，${c.callsign}。`
          },
          next: 'tower'
        }
      ]
    },
    tower: {
      atc: {
        en: (c) => `${c.callsign}, contact Tower 118.1.`,
        zh: (c) => `${c.callsign}，联系塔台 118.1。`
      },
      options: [
        {
          label: {
            en: (c) => `Tower, ${c.callsign}, runway ${c.depRunway}, ready for departure.`,
            zh: (c) => `塔台，${c.callsign}，${c.depRunway} 跑道，准备好起飞。`
          },
          next: 'takeoff'
        }
      ]
    },
    takeoff: {
      atc: {
        en: (c) => `${c.callsign}, runway ${c.depRunway}, cleared for takeoff.`,
        zh: (c) => `${c.callsign}，${c.depRunway} 跑道，可以起飞。`
      },
      options: [
        {
          label: {
            en: (c) => `Cleared for takeoff runway ${c.depRunway}, ${c.callsign}.`,
            zh: (c) => `可以起飞 ${c.depRunway} 跑道，${c.callsign}。`
          },
          next: 'departure'
        }
      ]
    },
    departure: {
      atc: {
        en: (c) => `${c.callsign}, contact Departure 125.2.`,
        zh: (c) => `${c.callsign}，联系进近 125.2。`
      },
      options: [
        {
          label: {
            en: (c) => `Departure 125.2, passing 2000 for 5000, ${c.callsign}.`,
            zh: (c) => `进近 125.2，过 2000 上升 5000，${c.callsign}。`
          },
          next: 'climb'
        }
      ]
    },
    climb: {
      atc: {
        en: (c) => `${c.callsign}, Departure, climb and maintain 5000, proceed on course to ${c.arrAirport}.`,
        zh: (c) => `${c.callsign}，进近，上升并保持 5000，沿航路飞往 ${c.arrAirport}。`
      },
      options: [
        {
          label: {
            en: (c) => `Climb and maintain 5000, ${c.callsign}.`,
            zh: (c) => `上升并保持 5000，${c.callsign}。`
          },
          next: 'enroute'
        }
      ]
    },
    enroute: {
      atc: {
        en: (c) => `${c.callsign}, Center, descend and maintain 3000, expect visual approach runway ${c.arrRunway} into ${c.arrAirport}.`,
        zh: (c) => `${c.callsign}，区调，下降并保持 3000，预计目视进近 ${c.arrAirport} 的 ${c.arrRunway} 跑道。`
      },
      options: [
        {
          label: {
            en: (c) => `Descend and maintain 3000, ${c.callsign}.`,
            zh: (c) => `下降并保持 3000，${c.callsign}。`
          },
          next: 'approach'
        }
      ]
    },
    approach: {
      atc: {
        en: (c) => `${c.callsign}, contact ${c.arrAirport} Approach 124.5.`,
        zh: (c) => `${c.callsign}，联系 ${c.arrAirport} 进近 124.5。`
      },
      options: [
        {
          label: {
            en: (c) => `Approach 124.5, descending 3000, ${c.callsign}.`,
            zh: (c) => `进近 124.5，下降至 3000，${c.callsign}。`
          },
          next: 'approach_reply'
        }
      ]
    },
    approach_reply: {
      atc: {
        en: (c) => `${c.callsign}, ${c.arrAirport} Approach, cleared visual approach runway ${c.arrRunway}.`,
        zh: (c) => `${c.callsign}，${c.arrAirport} 进近，可以目视进近 ${c.arrRunway} 跑道。`
      },
      options: [
        {
          label: {
            en: (c) => `Cleared visual approach runway ${c.arrRunway}, ${c.callsign}.`,
            zh: (c) => `可以目视进近 ${c.arrRunway} 跑道，${c.callsign}。`
          },
          next: 'tower_arrival'
        }
      ]
    },
    tower_arrival: {
      atc: {
        en: (c) => `${c.callsign}, contact ${c.arrAirport} Tower 118.1.`,
        zh: (c) => `${c.callsign}，联系 ${c.arrAirport} 塔台 118.1。`
      },
      options: [
        {
          label: {
            en: (c) => `Tower 118.1, ${c.callsign}, 10 mile final runway ${c.arrRunway}.`,
            zh: (c) => `塔台 118.1，${c.callsign}，${c.arrRunway} 跑道 10 海里五边。`
          },
          next: 'landing'
        }
      ]
    },
    landing: {
      atc: {
        en: (c) => `${c.callsign}, cleared to land runway ${c.arrRunway}.`,
        zh: (c) => `${c.callsign}，可以着陆 ${c.arrRunway} 跑道。`
      },
      options: [
        {
          label: {
            en: (c) => `Cleared to land runway ${c.arrRunway}, ${c.callsign}.`,
            zh: (c) => `可以着陆 ${c.arrRunway} 跑道，${c.callsign}。`
          },
          next: 'exit'
        }
      ]
    },
    exit: {
      atc: {
        en: (c) => `${c.callsign}, exit runway when able.`,
        zh: (c) => `${c.callsign}，方便时脱离跑道。`
      },
      options: [
        {
          label: {
            en: (c) => `Exiting runway, ${c.callsign}.`,
            zh: (c) => `脱离跑道，${c.callsign}。`
          },
          next: 'ground_exit'
        }
      ]
    },
    ground_exit: {
      atc: {
        en: (c) => `${c.callsign}, taxi to gate.`,
        zh: (c) => `${c.callsign}，滑至停机位。`
      },
      options: [
        {
          label: {
            en: (c) => `Taxi to gate, ${c.callsign}.`,
            zh: (c) => `滑至停机位，${c.callsign}。`
          },
          next: 'parked'
        }
      ]
    },
    parked: {
      atc: {
        en: (c) => `${c.callsign}, roger, parking approved, welcome to ${c.arrAirport}.`,
        zh: (c) => `${c.callsign}，收到，同意停放，欢迎抵达 ${c.arrAirport}。`
      },
      options: [
        {
          label: {
            en: `Shutting down, good day.`,
            zh: `关车，再见。`
          },
          next: 'end'
        }
      ]
    },
    end: {
      atc: {
        en: (c) => `${c.callsign}, good day.`,
        zh: (c) => `${c.callsign}，再见。`
      },
      options: [
        {
          label: {
            en: `Good day.`,
            zh: `再见。`
          },
          next: null
        }
      ]
    }
  };

  // ============================================================
  // UI Injection
  // ============================================================
  const style = document.createElement('style');
  style.textContent = `
    #ga-atc-toggle {
      position: fixed; right: 18px; bottom: 18px; z-index: 2147483000;
      width: 50px; height: 50px; border-radius: 50%;
      background: #1e88e5; color: #fff; border: none; cursor: pointer;
      font: bold 13px/1 -apple-system, "Segoe UI", Roboto, monospace;
      box-shadow: 0 3px 14px rgba(0,0,0,.45);
      transition: transform .12s, background .12s;
    }
    #ga-atc-toggle:hover { transform: scale(1.06); background: #1976d2; }

    #ga-atc-panel {
      position: fixed; right: 18px; bottom: 80px; z-index: 2147483001;
      width: 420px; max-height: 80vh; display: none; flex-direction: column;
      background: rgba(13,17,23,.96); color: #e6edf3;
      border: 1px solid rgba(255,255,255,.14); border-radius: 12px;
      font: 13px/1.55 -apple-system, "Segoe UI", Roboto, sans-serif;
      box-shadow: 0 12px 40px rgba(0,0,0,.6); overflow: hidden;
      backdrop-filter: blur(8px);
    }
    #ga-atc-panel.open { display: flex; }

    #ga-atc-header {
      display: flex; align-items: center; justify-content: space-between;
      padding: 9px 12px; background: rgba(30,136,229,.22);
      border-bottom: 1px solid rgba(255,255,255,.1);
      font-weight: 700; cursor: move; user-select: none; flex-shrink: 0;
    }
    #ga-atc-header .title { color: #9cd3ff; font-size: 13px; }
    #ga-atc-close {
      background: none; border: none; color: #8b949e; cursor: pointer;
      font-size: 17px; line-height: 1; padding: 2px 4px; border-radius: 4px;
    }
    #ga-atc-close:hover { color: #fff; background: rgba(255,255,255,.1); }

    /* Form Section */
    .ga-atc-form {
      display: flex; gap: 7px; padding: 9px 12px;
      border-bottom: 1px solid rgba(255,255,255,.07); flex-shrink: 0;
      align-items: flex-end; flex-wrap: wrap;
    }
    .ga-input-group {
      display: flex; flex-direction: column; gap: 2px; flex: 1; min-width: 80px;
    }
    .ga-input-group label {
      font-size: 10px; color: #8b949e; margin-left: 2px;
    }
    
    .ga-atc-input {
      width: 100%; box-sizing: border-box;
      padding: 7px 9px; border-radius: 6px;
      border: 1px solid rgba(255,255,255,.18);
      background: rgba(255,255,255,.06); color: #fff;
      font-size: 13px; outline: none; text-transform: uppercase;
      font-family: monospace; letter-spacing: 1px;
    }
    .ga-atc-input:focus { border-color: #1e88e5; background: rgba(30,136,229,.08); }
    .ga-atc-input:disabled { opacity: .5; cursor: not-allowed; }
    .ga-atc-input::placeholder { color: #586069; text-transform: none; letter-spacing: 0; font-family: inherit; font-size: 12px; }

    #ga-atc-connect {
      padding: 0 16px; height: 31px; border-radius: 6px; border: none; cursor: pointer;
      background: #1e88e5; color: #fff; font-size: 13px; font-weight: 700;
      flex-shrink: 0; transition: background .12s; margin-bottom: 1px;
    }
    #ga-atc-connect:hover:not(:disabled) { background: #1565c0; }
    #ga-atc-connect:disabled { opacity: .5; cursor: wait; }

    /* Status & History */
    #ga-atc-statusrow {
      display: flex; align-items: center; gap: 8px;
      padding: 5px 12px; flex-shrink: 0; min-height: 20px;
    }
    #ga-atc-status {
      flex: 1; font-size: 11px; color: #8b949e; line-height: 1.4;
    }
    #ga-atc-status.ok { color: #7ee787; }
    #ga-atc-status.err { color: #ff7b72; }
    #ga-atc-status.loading { color: #d2a8ff; }
    #ga-atc-retry {
      flex-shrink: 0; padding: 2px 10px; border-radius: 4px; cursor: pointer;
      background: rgba(255,123,114,.15); border: 1px solid rgba(255,123,114,.45);
      color: #ff7b72; font-size: 11px; font-weight: 700;
    }
    #ga-atc-retry:hover { background: rgba(255,123,114,.28); }
    #ga-atc-retry[hidden] { display: none; }

    #ga-atc-history {
      flex: 1; overflow-y: auto; padding: 8px 12px; max-height: 180px;
      min-height: 40px; font-size: 12px; color: #8b949e;
      border-bottom: 1px solid rgba(255,255,255,.07);
      scroll-behavior: smooth;
    }
    #ga-atc-history .atc { color: #79c0ff; margin: 3px 0; }
    #ga-atc-history .pilot { color: #7ee787; margin: 3px 0; text-align: right; }

    #ga-atc-current {
      padding: 11px 13px; min-height: 48px; color: #f0f6fc;
      font-size: 13px; line-height: 1.6; flex-shrink: 0;
    }
    #ga-atc-current .tag { color: #79c0ff; font-weight: 700; margin-right: 5px; }

    #ga-atc-options {
      padding: 0 12px 13px; display: flex; flex-direction: column; gap: 6px;
      flex-shrink: 0;
    }
    .ga-atc-opt {
      text-align: left; padding: 9px 11px; border-radius: 7px;
      cursor: pointer; background: rgba(255,255,255,.055);
      color: #e6edf3; border: 1px solid rgba(255,255,255,.1);
      font-size: 12px; line-height: 1.45; transition: background .13s, border-color .13s;
    }
    .ga-atc-opt:hover { background: rgba(30,136,229,.3); border-color: rgba(30,136,229,.55); }
    .ga-atc-opt:active { transform: scale(.99); }
    
    .ga-atc-restart {
      background: rgba(126,231,135,.12); border-color: rgba(126,231,135,.35);
      text-align: center; font-weight: 700; color: #7ee787;
    }
    .ga-atc-restart:hover { background: rgba(126,231,135,.2); border-color: rgba(126,231,135,.55); }
    
    .ga-atc-export {
      background: rgba(255,165,0,.12); border-color: rgba(255,165,0,.35);
      text-align: center; font-weight: 700; color: #ffb74d;
    }
    .ga-atc-export:hover { background: rgba(255,165,0,.2); border-color: rgba(255,165,0,.55); }

    /* Footer Section */
    #ga-atc-footer {
      display: flex; justify-content: space-between; align-items: center;
      padding: 8px 12px; background: rgba(255,255,255,.03);
      border-top: 1px solid rgba(255,255,255,.07); flex-shrink: 0;
    }
    .ga-atc-links {
      display: flex; gap: 6px; align-items: center;
    }
    .ga-author-text {
      font-size: 11px; color: #8b949e; margin-right: 4px;
    }
    .ga-atc-link-btn {
      background: none; border: 1px solid rgba(255,255,255,.15);
      color: #8b949e; padding: 3px 8px; border-radius: 4px;
      cursor: pointer; font-size: 11px; transition: all .12s;
    }
    .ga-atc-link-btn:hover {
      background: rgba(255,255,255,.1); color: #fff; border-color: rgba(255,255,255,.3);
    }
    #ga-atc-feedback {
      background: rgba(255,255,255,.06); border: 1px solid rgba(255,255,255,.15);
      color: #9cd3ff; padding: 4px 10px; border-radius: 4px;
      cursor: pointer; font-size: 11px; font-weight: bold; transition: all .12s;
    }
    #ga-atc-feedback:hover {
      background: rgba(30,136,229,.3); border-color: #1e88e5; color: #fff;
    }
  `;
  document.head.appendChild(style);

  const toggleBtn = document.createElement('button');
  toggleBtn.id = 'ga-atc-toggle';
  toggleBtn.textContent = 'ATC';
  document.body.appendChild(toggleBtn);

  const panel = document.createElement('div');
  panel.id = 'ga-atc-panel';
  panel.innerHTML = `
    <div id="ga-atc-header">
      <span class="title" id="ga-atc-title-text"></span>
      <button id="ga-atc-close" title="Close">✕</button>
    </div>
    <div class="ga-atc-form">
      <div class="ga-input-group">
        <label id="ga-lbl-dep"></label>
        <input id="ga-atc-dep-input" class="ga-atc-input" autocomplete="off" spellcheck="false" disabled />
      </div>
      <div class="ga-input-group">
        <label id="ga-lbl-arr"></label>
        <input id="ga-atc-arr-input" class="ga-atc-input" autocomplete="off" spellcheck="false" disabled />
      </div>
      <div class="ga-input-group">
        <label id="ga-lbl-cs"></label>
        <input id="ga-atc-callsign-input" class="ga-atc-input" autocomplete="off" spellcheck="false" disabled />
      </div>
      <button id="ga-atc-connect" disabled></button>
    </div>
    <div id="ga-atc-statusrow">
      <div id="ga-atc-status"></div>
      <button id="ga-atc-retry" type="button" hidden></button>
    </div>
    <div id="ga-atc-history"></div>
    <div id="ga-atc-current"></div>
    <div id="ga-atc-options"></div>
    
    <!-- Footer -->
    <div id="ga-atc-footer">
      <div class="ga-atc-links" id="ga-atc-links-container">
        <span class="ga-author-text">Author:</span>
      </div>
      <button id="ga-atc-feedback" title="Copy email address">Feedback</button>
    </div>
  `;
  document.body.appendChild(panel);

  const titleEl     = panel.querySelector('#ga-atc-title-text');
  const closeBtn    = panel.querySelector('#ga-atc-close');
  const lblDep      = panel.querySelector('#ga-lbl-dep');
  const lblArr      = panel.querySelector('#ga-lbl-arr');
  const lblCs       = panel.querySelector('#ga-lbl-cs');
  const depInputEl  = panel.querySelector('#ga-atc-dep-input');
  const arrInputEl  = panel.querySelector('#ga-atc-arr-input');
  const callsignEl  = panel.querySelector('#ga-atc-callsign-input');
  const connectBtn  = panel.querySelector('#ga-atc-connect');
  const statusEl    = panel.querySelector('#ga-atc-status');
  const retryBtn    = panel.querySelector('#ga-atc-retry');
  const historyEl   = panel.querySelector('#ga-atc-history');
  const currentEl   = panel.querySelector('#ga-atc-current');
  const optionsEl   = panel.querySelector('#ga-atc-options');
  const linksContainer = panel.querySelector('#ga-atc-links-container');
  const feedbackBtn = panel.querySelector('#ga-atc-feedback');

  // ============================================================
  // Footer Event Listeners
  // ============================================================
  
  // 1. Setup Links
  CONFIG.LINKS.forEach(link => {
    const btn = document.createElement('button');
    btn.className = 'ga-atc-link-btn';
    btn.textContent = link.text;
    btn.addEventListener('click', () => {
      window.open(link.url, '_blank');
    });
    linksContainer.appendChild(btn);
  });

  // 2. Setup Feedback (Copy Email)
  feedbackBtn.addEventListener('click', () => {
    // Fallback for older browsers or strict environments
    const copyToClipboard = (text) => {
      if (navigator.clipboard) {
        return navigator.clipboard.writeText(text);
      }
      return new Promise((resolve, reject) => {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.style.position = 'fixed';
        document.body.appendChild(textarea);
        textarea.select();
        try {
          document.execCommand('copy');
          resolve();
        } catch (e) {
          reject(e);
        } finally {
          document.body.removeChild(textarea);
        }
      });
    };

    copyToClipboard(CONFIG.EMAIL)
      .then(() => {
        // 强制使用英文提示，并在 3 秒后消失
        const originalText = statusEl.textContent;
        statusEl.textContent = 'Email address copied to clipboard!';
        statusEl.className = 'ok';
        setTimeout(() => {
          if (statusEl.textContent === 'Email address copied to clipboard!') {
            statusEl.textContent = originalText;
            statusEl.className = '';
          }
        }, 3000);
      })
      .catch((err) => {
        console.error('Failed to copy email: ', err);
        statusEl.textContent = 'Failed to copy email.';
        statusEl.className = 'err';
      });
  });

  // ============================================================
  // UI Language Synchronization
  // ============================================================
  function updateUILanguage() {
    const isZh = ctx.lang === 'zh';
    
    titleEl.textContent = isZh ? 'ATC 无线电 · 航线' : 'ATC Radio · Route';
    closeBtn.title = isZh ? '关闭' : 'Close';
    
    lblDep.textContent = isZh ? '起飞机场' : 'Departure';
    lblArr.textContent = isZh ? '降落机场' : 'Arrival';
    lblCs.textContent  = isZh ? '航班号' : 'Callsign';
    
    depInputEl.placeholder = isZh ? '如 ZBAA' : 'e.g., ZBAA';
    arrInputEl.placeholder = isZh ? '如 ZSPD' : 'e.g., ZSPD';
    callsignEl.placeholder = isZh ? '如 CCA123' : 'e.g., CCA123';
    
    connectBtn.textContent = isZh ? '连接' : 'Connect';
  }

  // Initialize English UI by default
  updateUILanguage();

  // ============================================================
  // Panel Toggle & Drag
  // ============================================================
  toggleBtn.title = ctx.lang === 'zh' ? '打开 ATC 面板' : 'Open ATC Panel';
  toggleBtn.addEventListener('click', () => {
    panel.classList.toggle('open');
    if (panel.classList.contains('open')) {
      if (!dataLoaded && !dataLoading) {
        loadGlobalData();
      } else if (dataLoaded) {
        depInputEl.focus();
      }
    }
  });

  closeBtn.addEventListener('click', () => {
    panel.classList.remove('open');
  });

  (function makeDraggable() {
    const header = panel.querySelector('#ga-atc-header');
    let dragging = false, sx = 0, sy = 0, ox = 0, oy = 0;
    header.addEventListener('mousedown', (e) => {
      if (e.target === closeBtn) return;
      dragging = true; sx = e.clientX; sy = e.clientY;
      const r = panel.getBoundingClientRect();
      ox = r.left; oy = r.top;
      panel.style.right = 'auto'; panel.style.bottom = 'auto';
      panel.style.left = ox + 'px'; panel.style.top = oy + 'px';
      e.preventDefault();
    });
    window.addEventListener('mousemove', (e) => {
      if (!dragging) return;
      panel.style.left = ox + (e.clientX - sx) + 'px';
      panel.style.top  = oy + (e.clientY - sy) + 'px';
    });
    window.addEventListener('mouseup', () => { dragging = false; });
  })();

  // ============================================================
  // Connect & Start
  // ============================================================
  connectBtn.addEventListener('click', () => {
    const depIcao = depInputEl.value.trim().toUpperCase();
    const arrIcao = arrInputEl.value.trim().toUpperCase();
    const callsign = callsignEl.value.trim().toUpperCase();

    if (!depIcao || !arrIcao) {
      setStatus({ zh: '请填写起飞机场和降落机场。', en: 'Please enter departure and arrival airports.' }, 'err');
      return;
    }

    const result = prepareContext(depIcao, arrIcao, callsign);
    if (!result.ok) {
      setStatus(result.reason, 'err');
      return;
    }
    
    updateUILanguage();
    toggleBtn.title = ctx.lang === 'zh' ? '打开 ATC 面板' : 'Open ATC Panel';

    setStatus({
      zh: `航线：${ctx.depAirport} → ${ctx.arrAirport} · 呼号 ${ctx.callsign} · 语言 中文`,
      en: `Route: ${ctx.depAirport} → ${ctx.arrAirport} · Callsign ${ctx.callsign} · Language English`
    }, 'ok');
    startConversation();
  });

  // ---- Stop keyboard event propagation to the game ----
  const inputFields = [depInputEl, arrInputEl, callsignEl];
  inputFields.forEach((el, index) => {
    el.addEventListener('keydown', (e) => {
      e.stopPropagation(); 
      if (e.key === 'Enter') {
        e.preventDefault();
        if (index < inputFields.length - 1) {
          inputFields[index + 1].focus();
        } else {
          connectBtn.click();
        }
      }
    });
    el.addEventListener('keyup', (e) => e.stopPropagation());
    el.addEventListener('keypress', (e) => e.stopPropagation());
  });

  // Data-load retry, only surfaced when loading failed.
  function showRetry(visible) {
    if (!retryBtn) return;
    retryBtn.hidden = !visible;
    retryBtn.textContent = ctx.lang === 'zh' ? '重试' : 'Retry';
  }

  retryBtn.addEventListener('click', () => {
    if (dataLoading) return;
    showRetry(false);
    loadGlobalData();
  });

  function setStatus(msgObj, cls) {
    if (typeof msgObj === 'string') {
      statusEl.textContent = msgObj;
    } else {
      statusEl.textContent = msgObj[ctx.lang] || msgObj['en'] || msgObj['zh'];
    }
    statusEl.className = cls || '';
  }

  function setInputDisabled(disabled) {
    inputFields.forEach(el => el.disabled = disabled);
    connectBtn.disabled = disabled;
  }

  // ============================================================
  // Dialogue Core
  // ============================================================
  function startConversation() {
    historyEl.innerHTML = '';
    chatLog = []; 
    gotoNode('start');
  }

  function gotoNode(nodeId) {
    const node = graph[nodeId];
    if (!node) return;

    clearTimeout(typingTimer);
    clearTimeout(transitionTimer);
    transitioning = false;
    currentNodeId = nodeId;
    optionsEl.innerHTML = '';
    currentEl.innerHTML = '';

    const atcTextFn = node.atc[ctx.lang];
    const text = typeof atcTextFn === 'function' ? atcTextFn(ctx) : atcTextFn;
    currentAtcText = text;

    chatLog.push({
      timestamp: new Date().toISOString(),
      speaker: 'ATC',
      text: text
    });

    typeText(text, () => renderOptions(node.options));
  }

  function typeText(text, done) {
    currentEl.innerHTML = '<span class="tag">ATC:</span><span id="ga-atc-typing"></span>';
    const target = currentEl.querySelector('#ga-atc-typing');

    if (CONFIG.typeSpeed <= 0) { 
      target.textContent = text; 
      done(); 
      return; 
    }

    let i = 0;
    const tick = () => {
      if (i >= text.length) { done(); return; }
      target.textContent += text[i++];
      typingTimer = setTimeout(tick, CONFIG.typeSpeed);
    };
    tick();
  }

  function renderOptions(options) {
    optionsEl.innerHTML = '';
    if (!options || options.length === 0) return;

    options.forEach((opt) => {
      const labelFn = opt.label[ctx.lang];
      const labelText = typeof labelFn === 'function' ? labelFn(ctx) : labelFn;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ga-atc-opt';
      btn.textContent = labelText;

      btn.addEventListener('click', () => {
        if (transitioning) return;
        chooseOption(opt, labelText);
      });
      optionsEl.appendChild(btn);
    });
  }

  function chooseOption(opt, labelText) {
    transitioning = true;
    clearTimeout(transitionTimer);
    Array.from(optionsEl.querySelectorAll('button')).forEach((b) => { b.disabled = true; });

    if (currentAtcText) pushHistory('atc', currentAtcText);
    pushHistory('pilot', labelText);

    chatLog.push({
      timestamp: new Date().toISOString(),
      speaker: 'Pilot',
      text: labelText
    });

    currentEl.innerHTML =
      '<span style="color:#7ee787;font-weight:700">Pilot:</span> ' + escapeHtml(labelText);

    transitionTimer = setTimeout(() => {
      if (opt.next === null) endConversation();
      else gotoNode(opt.next);
    }, CONFIG.optionDelay);
  }

  function endConversation() {
    currentNodeId = null;
    currentAtcText = '';
    transitioning = false;
    optionsEl.innerHTML = '';

    const exportBtn = document.createElement('button');
    exportBtn.className = 'ga-atc-opt ga-atc-export';
    exportBtn.textContent = ctx.lang === 'zh' ? '导出本次对话记录 (.json)' : 'Export Flight Log (.json)';
    exportBtn.addEventListener('click', exportChatLog);

    const restartBtn = document.createElement('button');
    restartBtn.className = 'ga-atc-opt ga-atc-restart';
    restartBtn.textContent = ctx.lang === 'zh' ? '开始新航班（同一航线，重新随机跑道）' : 'Start new flight (same route, new random runways)';

    restartBtn.addEventListener('click', () => {
      const result = prepareContext(ctx.depAirport, ctx.arrAirport, ctx.callsign);
      if (result.ok) {
        updateUILanguage();
        setStatus({
          zh: `跑道重新随机：起飞 ${ctx.depRunway} / 降落 ${ctx.arrRunway}`,
          en: `Runways randomized: DEP ${ctx.depRunway} / ARR ${ctx.arrRunway}`
        }, 'ok');
        startConversation();
      } else {
        setStatus(result.reason, 'err');
      }
    });

    optionsEl.appendChild(exportBtn);
    optionsEl.appendChild(restartBtn);
  }

  // ============================================================
  // Export Log
  // ============================================================
  function exportChatLog() {
    const metadata = {
      exportDate: new Date().toISOString(),
      callsign: ctx.callsign,
      departureAirport: ctx.depAirport,
      departureRunway: ctx.depRunway,
      arrivalAirport: ctx.arrAirport,
      arrivalRunway: ctx.arrRunway,
      language: ctx.lang === 'zh' ? 'Chinese' : 'English'
    };

    const exportData = {
      metadata: metadata,
      log: chatLog
    };

    const jsonStr = JSON.stringify(exportData, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    
    const stamp = new Date().toISOString().slice(0, 19).replace(/[-:]/g, '');
    const safeCallsign = String(ctx.callsign).replace(/[^A-Z0-9]/gi, '') || 'Pilot';
    const filename = `Flight_${ctx.depAirport}_${ctx.arrAirport}_${safeCallsign}_${stamp}.json`;

    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    
    setStatus({
      zh: '对话记录已导出。',
      en: 'Flight log exported.'
    }, 'ok');
  }

  // ============================================================
  // Utilities
  // ============================================================
  function pushHistory(who, text) {
    const line = document.createElement('div');
    line.className = who;
    line.textContent = (who === 'atc' ? 'ATC: ' : 'Pilot: ') + text;
    historyEl.appendChild(line);
    while (historyEl.children.length > 60) historyEl.removeChild(historyEl.firstChild);
    historyEl.scrollTop = historyEl.scrollHeight;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  // ============================================================
  // Init
  // ============================================================
  console.log(
    '%c[GeoFS ATC] Ready. Default language: English. ' +
    'Chinese is auto-selected only when BOTH airports are in Mainland China ' +
    '(Z-prefix excluding ZK=DPRK / ZM=Mongolia, or CN-#### numeric codes).',
    'color:#7ee787;font-weight:bold'
  );
})();