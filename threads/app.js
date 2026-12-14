/* 🧵 스레드 보험 연구소 — app.js
   데이터는 data.js(window.THREADS_DATA)에서 읽습니다. */
(function () {
  "use strict";

  var D = window.THREADS_DATA || {};
  var LS = {
    theme: "chamkkae-threads-theme",
    tab: "chamkkae-threads-tab",
    bookmarks: "chamkkae-threads-bookmarks-v1",
    savedIdeas: "chamkkae-threads-saved-ideas-v1",
    savedArchive: "chamkkae-threads-saved-archive-v1",
    drafts: "chamkkae-threads-drafts-v1",
    accounts: "chamkkae-threads-accounts-v1"
  };

  function readLS(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      if (!raw) return fallback;
      var val = JSON.parse(raw);
      return val == null ? fallback : val;
    } catch (e) { return fallback; }
  }
  function writeLS(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {}
  }
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function $(id) { return document.getElementById(id); }
  function uid(prefix) {
    return (prefix || "x") + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }
  function uniq(arr) {
    var seen = {}, out = [];
    (arr || []).forEach(function (v) {
      var k = String(v);
      if (!k || seen[k]) return;
      seen[k] = 1; out.push(v);
    });
    return out;
  }

  function todayLabel(iso) {
    var d = iso ? new Date(iso) : new Date();
    if (isNaN(d.getTime())) d = new Date();
    return (d.getMonth() + 1) + "." + ("0" + d.getDate()).slice(-2);
  }

  /* ───────── 토스트 ───────── */
  var toastEl = $("toast"), toastTimer = null;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove("show"); }, 2400);
  }

  /* ───────── 복사 ───────── */
  function copyText(text, okMsg) {
    var done = function () { toast(okMsg || "복사했어요"); };
    var fallback = function () {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.top = "-1000px";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      try {
        if (document.execCommand("copy")) done();
        else toast("복사가 안 됐어요. 길게 눌러 복사해 주세요.");
      } catch (e) {
        toast("복사가 안 됐어요. 길게 눌러 복사해 주세요.");
      }
      document.body.removeChild(ta);
    };
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(done, fallback);
    } else {
      fallback();
    }
  }

  /* ───────── 상태 ───────── */
  var state = {
    tab: "analysis",
    ideaCat: "all",
    q: "",
    cats: [],
    type: "",
    starOnly: false,
    ideaStarOnly: false,
    bookmarks: readLS(LS.bookmarks, []) || [],
    savedIdeas: readLS(LS.savedIdeas, []) || [],
    savedArchive: readLS(LS.savedArchive, []) || [],
    drafts: readLS(LS.drafts, []) || [],
    accounts: readLS(LS.accounts, []) || [],
    expanded: {},
    ideaOpen: {},
    editing: null,
    dTags: [],
    armed: null,
    armedTimer: null
  };
  if (!Array.isArray(state.bookmarks)) state.bookmarks = [];
  if (!Array.isArray(state.savedIdeas)) state.savedIdeas = [];
  if (!Array.isArray(state.savedArchive)) state.savedArchive = [];
  if (!Array.isArray(state.drafts)) state.drafts = [];
  if (!Array.isArray(state.accounts)) state.accounts = [];

  /* ───────── 테마 ───────── */
  function applyTheme(mode) {
    document.documentElement.setAttribute("data-theme", mode);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", mode === "dark" ? "#0C0E11" : "#F8F7F5");
    var btn = $("themeBtn");
    if (btn) btn.setAttribute("aria-label", mode === "dark" ? "라이트 모드로 전환" : "다크 모드로 전환");
  }
  (function initTheme() {
    var saved = null;
    try { saved = localStorage.getItem(LS.theme); } catch (e) {}
    var prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
    applyTheme(saved === "dark" || saved === "light" ? saved : (prefersDark ? "dark" : "light"));
  })();
  $("themeBtn").addEventListener("click", function () {
    var next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
    applyTheme(next);
    try { localStorage.setItem(LS.theme, next); } catch (e) {}
  });

  /* ═════════════════ 탭 1 : 분석 ═════════════════ */
  function renderAnalysis() {
    /* 계정 유형 */
    $("typeList").innerHTML = (D.accountTypes || []).map(function (t, ti) {
      function ul(items) {
        return "<ul>" + items.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>";
      }
      var bid = "typeBody-" + ti;
      return '<article class="acct-type">' +
        '<button class="type-head" type="button" aria-expanded="false" aria-controls="' + bid + '">' +
          '<span class="chev" aria-hidden="true"></span>' +
          '<span class="type-title">' +
            '<span class="type-no">' + esc(t.no) + "</span>" +
            "<strong>" + esc(t.name) + "</strong>" +
            '<span class="type-badge">' + esc(t.badge) + "</span>" +
          "</span>" +
          '<span class="type-tagline">' + esc(t.tagline) + "</span>" +
          '<span class="type-sum">' + esc(t.summary) + "</span>" +
          '<span class="pills" style="margin-top:9px">' +
            (t.strength || []).map(function (s) { return '<span class="pill ok">' + esc(s) + "</span>"; }).join("") +
          "</span>" +
        "</button>" +
        '<div class="type-body" id="' + bid + '" hidden>' +
        '<div class="type-body">' +
          '<div class="type-block"><h5>프로필 세팅</h5>' + ul(t.profile) + "</div>" +
          '<div class="type-block"><h5>콘텐츠 구조</h5>' + ul(t.structure) + "</div>" +
          '<div class="type-block"><h5>톤앤매너</h5>' + ul(t.tone) + "</div>" +
          '<div class="type-block"><h5>바이럴 포인트</h5>' + ul(t.viral) + "</div>" +
          '<div class="type-block"><h5>조심할 것</h5>' +
            '<div class="pills">' + (t.risk || []).map(function (r) { return '<span class="pill risk">' + esc(r) + "</span>"; }).join("") + "</div>" +
          "</div>" +
          '<div class="type-freq"><b>추천 빈도</b> · ' + esc(t.freq) + "</div>" +
        "</div>" +
      "</article>";
    }).join("");

    /* 조합 처방 */
    if (D.mix) {
      var mixNote = D.mix.note ? '<p class="hint" style="margin:0 0 10px">' + esc(D.mix.note) + "</p>" : "";
      $("mixCard").innerHTML = mixNote + D.mix.rows.map(function (r) {
        return '<div class="mixrow">' +
          '<span class="nm">' + esc(r.name) + "</span>" +
          '<span class="pc">' + r.pct + "%</span>" +
          '<div class="mixbar"><i style="width:' + r.pct + '%"></i></div>' +
          '<span class="why">' + esc(r.why) + "</span>" +
        "</div>";
      }).join("");
    }

    var A = D.algorithm || {};
    $("algoIntro").innerHTML = '<p style="margin:0;font-size:12.5px;color:var(--ink-2)">' + esc(A.intro || "") + "</p>";
    $("principles").innerHTML = (A.principles || []).map(function (p) {
      return '<div class="principle"><span class="dot" aria-hidden="true"></span><div><strong>' +
        esc(p.t) + "</strong><p>" + esc(p.d) + "</p></div></div>";
    }).join("");
    $("signals").innerHTML = (A.signal || []).map(function (s) {
      return '<li><span>' + esc(s.k) + '</span><span class="v">' + esc(s.v) + "</span></li>";
    }).join("");
    $("formula").innerHTML = (A.formula || []).map(function (f) {
      return '<li><span class="n">' + esc(f.n) + "</span><div><strong>" + esc(f.t) + "</strong><p>" + esc(f.d) + "</p></div></li>";
    }).join("");
    $("breathing").innerHTML = (A.breathing || []).map(function (b) { return "<li>" + esc(b) + "</li>"; }).join("");
    $("hooks").innerHTML = (A.hooks || []).map(function (h) {
      return '<li><button type="button" data-hook="' + esc(h) + '">' + esc(h) + "<em>복사</em></button></li>";
    }).join("");

    var L = D.legal || {};
    $("legalIntro").innerHTML = '<p style="margin:0;font-size:12.5px;color:var(--ink-2)">' + esc(L.intro || "") + "</p>";
    function dl(items) {
      return (items || []).map(function (x) {
        return "<dt>" + esc(x.t) + "</dt><dd>" + esc(x.d) + "</dd>";
      }).join("");
    }
    $("safeList").innerHTML = dl(L.safe);
    $("mustList").innerHTML = dl(L.must);
    $("swapList").innerHTML = (L.swaps || []).map(function (s) {
      return '<div class="swap"><span class="bad">' + esc(s.bad) + '</span>' +
        '<span class="good">' + esc(s.good) + "</span>" +
        '<span class="why">' + esc(s.why) + "</span></div>";
    }).join("");
    $("legalCheck").innerHTML = (L.checklist || []).map(function (c) { return "<li>" + esc(c) + "</li>"; }).join("");

    /* 계정 기록 - 유형 선택지 */
    $("acctType").innerHTML = '<option value="">유형 선택</option>' +
      (D.accountTypes || []).map(function (t) { return '<option value="' + esc(t.name) + '">' + esc(t.name) + "</option>"; }).join("") +
      '<option value="기타">기타</option>';
    renderAccounts();
  }

  /* 섹션 아코디언 (기본 닫힘) */
  function initSections() {
    var heads = document.querySelectorAll(".sec-head[data-sec]");
    Array.prototype.forEach.call(heads, function (h) {
      h.addEventListener("click", function () {
        var open = h.getAttribute("aria-expanded") === "true";
        h.setAttribute("aria-expanded", String(!open));
        var body = document.getElementById(h.getAttribute("aria-controls"));
        if (body) body.hidden = open;
      });
    });
  }

  /* 계정 유형 카드 아코디언 (기본 닫힘) */
  $("typeList").addEventListener("click", function (e) {
    var head = e.target.closest(".type-head");
    if (!head) return;
    var card = head.closest(".acct-type");
    if (!card) return;
    var open = head.getAttribute("aria-expanded") === "true";
    head.setAttribute("aria-expanded", String(!open));
    card.classList.toggle("open", !open);
    var body = card.querySelector(".type-body");
    if (body) body.hidden = open;
  });

  function renderAccounts() {
    var el = $("acctList");
    if (!state.accounts.length) { el.innerHTML = ""; return; }
    el.innerHTML = state.accounts.map(function (a) {
      return '<li data-id="' + esc(a.id) + '">' +
        "<div><span class=\"h\">@" + esc(a.handle) + "</span> " +
        (a.type ? '<span class="t">' + esc(a.type) + "</span>" : "") +
        (a.memo ? '<span class="m">' + esc(a.memo) + "</span>" : "") +
        "</div>" +
        '<button class="del" type="button" data-del="' + esc(a.id) + '" aria-label="삭제">×</button>' +
      "</li>";
    }).join("");
  }

  $("acctAdd").addEventListener("click", function () {
    var handle = ($("acctHandle").value || "").trim().replace(/^@+/, "");
    var type = $("acctType").value;
    var memo = ($("acctMemo").value || "").trim();
    if (!handle) { toast("핸들을 적어 주세요"); $("acctHandle").focus(); return; }
    state.accounts.unshift({ id: uid("a"), handle: handle, type: type, memo: memo });
    writeLS(LS.accounts, state.accounts);
    $("acctHandle").value = ""; $("acctType").value = ""; $("acctMemo").value = "";
    renderAccounts();
    toast("기록했어요");
  });
  $("acctList").addEventListener("click", function (e) {
    var btn = e.target.closest("[data-del]");
    if (!btn) return;
    var id = btn.getAttribute("data-del");
    state.accounts = state.accounts.filter(function (a) { return a.id !== id; });
    writeLS(LS.accounts, state.accounts);
    renderAccounts();
  });

  $("hooks").addEventListener("click", function (e) {
    var btn = e.target.closest("[data-hook]");
    if (!btn) return;
    copyText(btn.getAttribute("data-hook"), "후킹 문장을 복사했어요");
  });

  /* ═════════════════ 탭 2 : 아이디어 ═════════════════ */
  function ideaDraft(idea) {
    return [idea.hook, "", (idea.lines || []).join("\n"), "", idea.cta, "", (idea.tags || []).join(" ")]
      .join("\n").replace(/\n{4,}/g, "\n\n\n").trim();
  }

  function renderIdeaChips() {
    var cats = [{ id: "all", label: "전체" }].concat(D.ideaCats || []);
    $("ideaChips").innerHTML = cats.map(function (c) {
      return '<button type="button" data-cat="' + esc(c.id) + '"' +
        (state.ideaCat === c.id ? ' class="on"' : "") + ">" + esc(c.label) + "</button>";
    }).join("");
  }

  /* ⭐ 담은 아이디어 — data.js가 새 내용으로 바뀌어도 남도록 스냅샷으로 저장 */
  function ideaSource() {
    return state.ideaStarOnly ? state.savedIdeas : (D.ideas || []);
  }
  function ideaById(id) {
    var pick = function (arr) {
      return (arr || []).filter(function (x) { return x.id === id; })[0];
    };
    return pick(ideaSource()) || pick(D.ideas) || pick(state.savedIdeas) || null;
  }
  function ideaSavedIdx(id) {
    var at = -1;
    state.savedIdeas.forEach(function (s, i) { if (s.id === id) at = i; });
    return at;
  }
  function ideaSnapshot(i) {
    return {
      id: i.id, title: i.title, cat: i.cat, type: i.type, goal: i.goal,
      hook: i.hook, lines: (i.lines || []).slice(), cta: i.cta,
      tags: (i.tags || []).slice(), savedAt: new Date().toISOString()
    };
  }
  function toggleIdeaStar(id) {
    var at = ideaSavedIdx(id);
    if (at >= 0) {
      state.savedIdeas.splice(at, 1);
      writeLS(LS.savedIdeas, state.savedIdeas);
      toast("⭐ 담기를 풀었어요");
    } else {
      var idea = ideaById(id);
      if (!idea) return;
      state.savedIdeas.unshift(ideaSnapshot(idea));
      writeLS(LS.savedIdeas, state.savedIdeas);
      toast("⭐ 담아 뒀어요 — 데이터가 바뀌어도 남아요");
    }
    renderIdeas();
  }

  function renderIdeas() {
    var list = ideaSource().filter(function (i) {
      return state.ideaCat === "all" || i.cat === state.ideaCat;
    });
    $("ideaTotal").innerHTML = "<b>" + list.length + "</b>개";
    var hint = $("ideaHint");
    if (hint) hint.textContent = state.ideaStarOnly
      ? "이 기기에 저장된 목록 — 데이터가 새로 바뀌어도 그대로 남아요"
      : "숫자·한도는 보험사별로 다르니 게시 전 증권 확인";
    var empty = $("ideaEmpty");
    if (empty) {
      empty.hidden = list.length > 0;
      empty.textContent = state.ideaStarOnly
        ? (state.savedIdeas.length
          ? "이 분류에 담은 아이디어가 없어요. 다른 분류를 눌러 보세요."
          : "아직 담은 아이디어가 없어요. 카드의 ☆를 눌러 담아 보세요.")
        : "조건에 맞는 아이디어가 없어요.";
    }
    $("ideaList").innerHTML = list.map(function (i) {
      var catLabel = (D.ideaCats || []).filter(function (c) { return c.id === i.cat; }).map(function (c) { return c.label; })[0] || "";
      var open = !!state.ideaOpen[i.id];
      var saved = ideaSavedIdx(i.id) >= 0;
      var bid = "ideaBody-" + i.id;
      return '<article class="idea' + (open ? " open" : "") + '" data-id="' + esc(i.id) + '">' +
        '<div class="idea-head">' +
          '<button class="idea-toggle" type="button" aria-expanded="' + open + '" aria-controls="' + bid + '">' +
            '<span class="idea-ttl">' + esc(i.title) + "</span>" +
            '<span class="idea-meta">' +
              '<span class="tagb type">' + esc(i.type) + "</span>" +
              '<span class="tagb">' + esc(catLabel) + "</span>" +
              '<span class="tagb">' + esc(i.goal) + "</span>" +
            "</span>" +
          "</button>" +
          '<div class="idea-tools">' +
            '<button class="star' + (saved ? " on" : "") + '" type="button" data-star="' + esc(i.id) + '" aria-pressed="' + saved + '" aria-label="아이디어 담아 두기" title="⭐ 담아 두기">' +
              (saved ? "★" : "☆") + "</button>" +
            '<button class="mini icon" type="button" data-copy="' + esc(i.id) + '" aria-label="초안 복사" title="초안 복사">📋</button>' +
            '<span class="chev" aria-hidden="true"></span>' +
          "</div>" +
        "</div>" +
        '<div class="idea-body" id="' + bid + '"' + (open ? "" : " hidden") + '>' +
          '<div class="blk hook"><span class="lbl">첫 줄 후킹</span><p>' + esc(i.hook) + "</p></div>" +
          '<div class="blk"><span class="lbl">본문 스토리라인</span><ol>' +
            (i.lines || []).map(function (l) { return "<li>" + esc(l) + "</li>"; }).join("") +
          "</ol></div>" +
          '<div class="blk cta"><span class="lbl">댓글 유도 CTA</span><p>' + esc(i.cta) + "</p></div>" +
          '<div class="blk"><span class="lbl">해시태그</span><div class="tags">' +
            (i.tags || []).map(function (t) { return "<span>" + esc(t) + "</span>"; }).join("") +
          "</div></div>" +
          '<div class="row-btns" style="margin-top:2px">' +
            '<button class="btn btn-primary" type="button" data-copy="' + esc(i.id) + '">📋 초안 전체 복사</button>' +
            '<button class="btn btn-ghost" type="button" data-to="write">내 글감에 메모</button>' +
          "</div>" +
        "</div>" +
      "</article>";
    }).join("");
  }

  $("ideaChips").addEventListener("click", function (e) {
    var btn = e.target.closest("[data-cat]");
    if (!btn) return;
    state.ideaCat = btn.getAttribute("data-cat");
    renderIdeaChips();
    renderIdeas();
  });

  $("ideaList").addEventListener("click", function (e) {
    var st = e.target.closest("[data-star]");
    if (st) {
      toggleIdeaStar(st.getAttribute("data-star"));
      return;
    }
    var cp = e.target.closest("[data-copy]");
    if (cp) {
      var id = cp.getAttribute("data-copy");
      var idea = ideaById(id);
      if (idea) copyText(ideaDraft(idea), "초안을 복사했어요 — 스레드에 붙여넣으세요");
      return;
    }
    var go = e.target.closest("[data-to]");
    if (go) {
      var card = e.target.closest(".idea");
      var idea2 = card ? ideaById(card.getAttribute("data-id")) : null;
      showTab("write");
      prefillFromIdea(idea2);
      return;
    }
    var head = e.target.closest(".idea-head");
    if (head) toggleIdea(head.closest(".idea"));
  });

  $("ideaStarOnly").addEventListener("click", function () {
    state.ideaStarOnly = !state.ideaStarOnly;
    $("ideaStarOnly").setAttribute("aria-pressed", String(state.ideaStarOnly));
    renderIdeas();
  });

  function toggleIdea(card) {
    if (!card) return;
    var id = card.getAttribute("data-id");
    var open = !state.ideaOpen[id];
    state.ideaOpen[id] = open;
    card.classList.toggle("open", open);
    var btn = card.querySelector(".idea-toggle");
    var body = card.querySelector(".idea-body");
    if (btn) btn.setAttribute("aria-expanded", String(open));
    if (body) body.hidden = !open;
  }

  /* ═════════════════ 탭 3 : 아카이브 ═════════════════ */
  function mineToItem(d) {
    var extra = (d.hashtags || "").split(/\s+/).filter(function (t) { return t.charAt(0) === "#"; });
    var tags = uniq((d.cats || []).concat(extra));
    return {
      id: d.id, mine: true, type: d.type || (D.types || [])[0] || "사례·썰형",
      title: d.title || "(제목 없음)", tags: tags, body: d.body || "(본문 없음)",
      tip: "내가 쓴 글 · " + todayLabel(d.updated)
    };
  }

  function allItems() {
    var mine = state.drafts.map(mineToItem);
    return mine.concat(D.archive || []);
  }

  /* ⭐ 담은 글 — id 배열뿐 아니라 글 전문 스냅샷도 함께 남깁니다 */
  function saveArchiveSnap(item) {
    state.savedArchive = state.savedArchive.filter(function (s) { return s.id !== item.id; });
    state.savedArchive.unshift({
      id: item.id, mine: !!item.mine, type: item.type, title: item.title,
      tags: (item.tags || []).slice(), body: item.body, tip: item.tip || "",
      savedAt: new Date().toISOString()
    });
    writeLS(LS.savedArchive, state.savedArchive);
  }
  function dropArchiveSnap(id) {
    var before = state.savedArchive.length;
    state.savedArchive = state.savedArchive.filter(function (s) { return s.id !== id; });
    if (state.savedArchive.length !== before) writeLS(LS.savedArchive, state.savedArchive);
  }
  /* 예전 버전에서 id만 담아 둔 글도 스냅샷을 채워 둡니다 */
  function syncBookmarkSnaps() {
    var base = allItems();
    var have = {};
    state.savedArchive.forEach(function (s) { have[s.id] = 1; });
    var changed = false;
    state.bookmarks.forEach(function (id) {
      if (have[id]) return;
      var it = base.filter(function (x) { return x.id === id; })[0];
      if (!it) return;
      state.savedArchive.push({
        id: it.id, mine: !!it.mine, type: it.type, title: it.title,
        tags: (it.tags || []).slice(), body: it.body, tip: it.tip || "",
        savedAt: new Date().toISOString()
      });
      have[id] = 1;
      changed = true;
    });
    if (changed) writeLS(LS.savedArchive, state.savedArchive);
  }
  /* data.js에 아직 있는 글을 우선하고, 사라진 예전 저장 글은 스냅샷에서 되살립니다 */
  function archiveSource() {
    var base = allItems();
    if (!state.starOnly) return base;
    var have = {};
    base.forEach(function (it) { have[it.id] = 1; });
    return base.concat(state.savedArchive.filter(function (s) { return !have[s.id]; }));
  }

  function renderCatChips() {
    $("catChips").innerHTML = (D.categories || []).map(function (c) {
      return '<button type="button" data-tag="' + esc(c.tag) + '"' +
        (state.cats.indexOf(c.tag) >= 0 ? ' class="on"' : "") + ">" + esc(c.tag) + "</button>";
    }).join("");
    $("typeChips").innerHTML = [{ id: "", label: "전체 유형" }].concat((D.types || []).map(function (t) { return { id: t, label: t }; }))
      .map(function (t) {
        return '<button type="button" data-type="' + esc(t.id) + '"' +
          (state.type === t.id ? ' class="on"' : "") + ">" + esc(t.label) + "</button>";
      }).join("");
  }

  function renderArchive() {
    syncBookmarkSnaps();
    var items = archiveSource();
    var q = state.q.trim().toLowerCase();
    var shown = items.filter(function (it) {
      if (state.starOnly && state.bookmarks.indexOf(it.id) < 0) return false;
      if (state.type && it.type !== state.type) return false;
      if (state.cats.length && !state.cats.some(function (t) { return (it.tags || []).indexOf(t) >= 0; })) return false;
      if (q) {
        var hay = [it.title, it.body, (it.tags || []).join(" ")].join(" ").toLowerCase();
        if (hay.indexOf(q) < 0) return false;
      }
      return true;
    });

    $("archiveTotal").innerHTML = "<b>" + shown.length + "</b>개" +
      (shown.length !== items.length ? ' <span class="hint">/ 전체 ' + items.length + "개</span>" : "");
    $("archiveEmpty").hidden = shown.length > 0;
    $("archiveEmpty").textContent = state.starOnly && !state.savedArchive.length
      ? "아직 담아 둔 글이 없어요. 글의 ☆를 눌러 담아 보세요."
      : "조건에 맞는 글이 없어요. 검색어나 태그를 풀어 보세요.";

    $("archiveList").innerHTML = shown.map(function (it) {
      var starred = state.bookmarks.indexOf(it.id) >= 0;
      var open = !!state.expanded[it.id];
      var bid = "postBody-" + it.id;
      return '<article class="post' + (open ? " open" : "") + '" data-id="' + esc(it.id) + '">' +
        '<div class="post-head">' +
          '<button class="post-toggle" type="button" aria-expanded="' + open + '" aria-controls="' + bid + '">' +
            '<span class="post-title">' + esc(it.title) + "</span>" +
            '<span class="post-meta">' +
              '<span class="tagb type">' + esc(it.type) + "</span>" +
              (it.mine ? '<span class="tagb mine">내 글</span>' : "") +
              (it.tags || []).map(function (t) { return '<span class="tagb">' + esc(t) + "</span>"; }).join("") +
            "</span>" +
          "</button>" +
          '<div class="post-tools">' +
            '<button class="star' + (starred ? " on" : "") + '" type="button" data-act="star" aria-pressed="' + starred + '" aria-label="담아 두기">' +
              (starred ? "★" : "☆") + "</button>" +
            '<button class="mini icon" type="button" data-act="copy" aria-label="본문 복사" title="본문 복사">복사</button>' +
            '<span class="chev" aria-hidden="true"></span>' +
          "</div>" +
        "</div>" +
        '<div class="post-bodywrap" id="' + bid + '"' + (open ? "" : " hidden") + '>' +
          '<p class="post-body">' + esc(it.body) + "</p>" +
          (it.tip ? '<p class="post-tip">' + esc(it.tip) + "</p>" : "") +
          (it.mine ? '<div class="post-actions"><button class="mini" type="button" data-act="edit">수정</button></div>' : "") +
        "</div>" +
      "</article>";
    }).join("");
  }

  $("catChips").addEventListener("click", function (e) {
    var btn = e.target.closest("[data-tag]");
    if (!btn) return;
    var tag = btn.getAttribute("data-tag");
    var i = state.cats.indexOf(tag);
    if (i >= 0) state.cats.splice(i, 1); else state.cats.push(tag);
    renderCatChips();
    renderArchive();
  });

  $("typeChips").addEventListener("click", function (e) {
    var btn = e.target.closest("[data-type]");
    if (!btn) return;
    state.type = btn.getAttribute("data-type");
    renderCatChips();
    renderArchive();
  });

  $("q").addEventListener("input", function () {
    state.q = $("q").value;
    $("clearQ").hidden = !state.q;
    renderArchive();
  });
  $("clearQ").addEventListener("click", function () {
    $("q").value = ""; state.q = ""; $("clearQ").hidden = true; renderArchive(); $("q").focus();
  });

  $("starOnly").addEventListener("click", function () {
    state.starOnly = !state.starOnly;
    $("starOnly").setAttribute("aria-pressed", String(state.starOnly));
    renderArchive();
  });

  $("archiveList").addEventListener("click", function (e) {
    var btn = e.target.closest("[data-act]");
    var card = e.target.closest(".post");
    if (!card) return;
    var id = card.getAttribute("data-id");

    if (!btn) {
      if (e.target.closest(".post-head")) togglePost(card);
      return;
    }
    var act = btn.getAttribute("data-act");
    var item = archiveSource().filter(function (it) { return it.id === id; })[0];
    if (!item) return;

    if (act === "star") {
      var idx = state.bookmarks.indexOf(id);
      if (idx >= 0) {
        state.bookmarks.splice(idx, 1);
        dropArchiveSnap(id);
        toast("담기를 풀었어요");
      } else {
        state.bookmarks.push(id);
        saveArchiveSnap(item);
        toast("⭐ 담아 뒀어요 — 데이터가 바뀌어도 남아요");
      }
      writeLS(LS.bookmarks, state.bookmarks);
      renderArchive();
      return;
    }
    if (act === "copy") {
      copyText(item.body, "본문을 복사했어요");
      return;
    }
    if (act === "edit") {
      loadDraft(id);
      showTab("write");
      return;
    }
  });

  function togglePost(card) {
    if (!card) return;
    var id = card.getAttribute("data-id") || card.getAttribute("data-mid");
    var open = !state.expanded[id];
    state.expanded[id] = open;
    card.classList.toggle("open", open);
    var btn = card.querySelector(".post-toggle");
    var body = card.querySelector(".post-bodywrap");
    if (btn) btn.setAttribute("aria-expanded", String(open));
    if (body) body.hidden = !open;
  }

  /* ═════════════════ 탭 4 : 글감 메모 ═════════════════ */
  function renderDTags() {
    $("dTags").innerHTML = (D.categories || []).map(function (c) {
      return '<button type="button" data-dtag="' + esc(c.tag) + '"' +
        (state.dTags.indexOf(c.tag) >= 0 ? ' class="on"' : "") + ">" + esc(c.tag) + "</button>";
    }).join("");
  }

  $("dTags").addEventListener("click", function (e) {
    var btn = e.target.closest("[data-dtag]");
    if (!btn) return;
    var tag = btn.getAttribute("data-dtag");
    var i = state.dTags.indexOf(tag);
    if (i >= 0) state.dTags.splice(i, 1); else state.dTags.push(tag);
    renderDTags();
  });

  function updateCounter() {
    var len = ($("dBody").value || "").length;
    var bar = $("gaugeBar");
    var pct = Math.min(100, Math.round((len / 500) * 100));
    bar.style.width = pct + "%";
    bar.className = len > 500 ? "over" : (len > 430 ? "warn" : "");
    $("countTxt").textContent = len + "자";
    $("countTxt").className = len > 500 ? "over" : "";
    $("countHint").textContent = len > 500
      ? "500자 초과 — 잘라서 올리거나 답글로 이어 쓰세요"
      : "스레드 500자 기준 · " + Math.max(0, 500 - len) + "자 남음";
  }
  $("dBody").addEventListener("input", updateCounter);

  function prefillFromIdea(idea) {
    if (!idea) return;
    var bodyEl = $("dBody");
    if ((bodyEl.value || "").trim() && !state.editing) {
      toast("작성 중인 글이 있어서 그대로 뒀어요");
      return;
    }
    state.editing = null;
    $("editHint").hidden = true;
    $("dSave").textContent = "아카이브에 저장";
    $("dTitle").value = idea.title;
    bodyEl.value = idea.hook + "\n\n";
    $("dHashtags").value = (idea.tags || []).join(" ");
    state.dTags = (idea.tags || []).slice();
    renderDTags();
    updateCounter();
    $("dTitle").focus();
    toast("후킹 문장을 옮겨 뒀어요 — 이어서 쓰세요");
  }

  function resetForm() {
    state.editing = null;
    state.dTags = [];
    $("dTitle").value = "";
    $("dBody").value = "";
    $("dHashtags").value = "";
    $("dType").value = (D.types || [])[0] || "";
    $("editHint").hidden = true;
    $("dSave").textContent = "아카이브에 저장";
    renderDTags();
    updateCounter();
  }

  function loadDraft(id) {
    var d = state.drafts.filter(function (x) { return x.id === id; })[0];
    if (!d) return;
    state.editing = id;
    state.dTags = (d.cats || []).slice();
    $("dTitle").value = d.title || "";
    $("dBody").value = d.body || "";
    $("dHashtags").value = d.hashtags || "";
    $("dType").value = d.type || (D.types || [])[0] || "";
    $("editHint").hidden = false;
    $("dSave").textContent = "수정 저장";
    renderDTags();
    updateCounter();
    $("dTitle").focus();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function draftText(d) {
    return [(d.body || "").trim(), (d.hashtags || "").trim()].filter(Boolean).join("\n\n");
  }

  $("dSave").addEventListener("click", function () {
    var title = ($("dTitle").value || "").trim();
    var body = ($("dBody").value || "").trim();
    if (!title && !body) { toast("제목이나 본문을 먼저 적어 주세요"); $("dTitle").focus(); return; }
    var payload = {
      title: title || body.slice(0, 24),
      body: body,
      type: $("dType").value || (D.types || [])[0] || "",
      cats: state.dTags.slice(),
      hashtags: ($("dHashtags").value || "").trim(),
      updated: new Date().toISOString()
    };
    if (state.editing) {
      state.drafts = state.drafts.map(function (d) {
        if (d.id !== state.editing) return d;
        return Object.assign({}, d, payload);
      });
      writeLS(LS.drafts, state.drafts);
      toast("수정했어요");
    } else {
      payload.id = uid("d");
      state.drafts.unshift(payload);
      writeLS(LS.drafts, state.drafts);
      toast("아카이브에 저장했어요");
    }
    resetForm();
    renderMyList();
    renderArchive();
  });

  $("dCopy").addEventListener("click", function () {
    var txt = draftText({ body: $("dBody").value, hashtags: $("dHashtags").value });
    if (!txt) { toast("본문이 비어 있어요"); return; }
    copyText(txt, "초안을 복사했어요");
  });

  $("dReset").addEventListener("click", function () {
    resetForm();
    toast("새로 쓸 준비를 했어요");
    $("dTitle").focus();
  });

  function renderMyList() {
    var el = $("myList");
    $("myCount").textContent = state.drafts.length;
    $("myEmpty").hidden = state.drafts.length > 0;
    el.innerHTML = state.drafts.map(function (d) {
      var tags = uniq((d.cats || []).concat((d.hashtags || "").split(/\s+/).filter(function (t) { return t.charAt(0) === "#"; })));
      var armed = state.armed === d.id;
      var open = !!state.expanded[d.id];
      var bid = "myBody-" + d.id;
      return '<article class="post' + (open ? " open" : "") + '" data-mid="' + esc(d.id) + '">' +
        '<div class="post-head">' +
          '<button class="post-toggle" type="button" aria-expanded="' + open + '" aria-controls="' + bid + '">' +
            '<span class="post-title">' + esc(d.title || "(제목 없음)") + "</span>" +
            '<span class="post-meta">' +
              '<span class="tagb type">' + esc(d.type || "") + "</span>" +
              '<span class="tagb mine">' + todayLabel(d.updated) + "</span>" +
              tags.map(function (t) { return '<span class="tagb">' + esc(t) + "</span>"; }).join("") +
            "</span>" +
          "</button>" +
          '<div class="post-tools"><span class="chev" aria-hidden="true"></span></div>' +
        "</div>" +
        '<div class="post-bodywrap" id="' + bid + '"' + (open ? "" : " hidden") + '>' +
          '<p class="post-body">' + esc(d.body || "(본문 없음)") + "</p>" +
        "</div>" +
        '<div class="post-actions">' +
          '<button class="mini" type="button" data-mact="copy">복사</button>' +
          '<button class="mini" type="button" data-mact="edit">수정</button>' +
          '<button class="mini danger' + (armed ? " armed" : "") + '" type="button" data-mact="del">' +
            (armed ? "정말 삭제?" : "삭제") + "</button>" +
        "</div>" +
      "</article>";
    }).join("");
  }

  $("myList").addEventListener("click", function (e) {
    var btn = e.target.closest("[data-mact]");
    var card = e.target.closest("[data-mid]");
    if (!card) return;
    if (!btn) {
      if (e.target.closest(".post-head")) togglePost(card);
      return;
    }
    var id = card.getAttribute("data-mid");
    var d = state.drafts.filter(function (x) { return x.id === id; })[0];
    if (!d) return;
    var act = btn.getAttribute("data-mact");

    if (act === "copy") {
      var txt = draftText(d);
      if (!txt) { toast("본문이 비어 있어요"); return; }
      copyText(txt, "복사했어요");
      return;
    }
    if (act === "edit") { loadDraft(id); return; }
    if (act === "del") {
      if (state.armed !== id) {
        state.armed = id;
        clearTimeout(state.armedTimer);
        state.armedTimer = setTimeout(function () { state.armed = null; renderMyList(); }, 3200);
        renderMyList();
        return;
      }
      state.armed = null;
      clearTimeout(state.armedTimer);
      state.drafts = state.drafts.filter(function (x) { return x.id !== id; });
      state.bookmarks = state.bookmarks.filter(function (b) { return b !== id; });
      writeLS(LS.drafts, state.drafts);
      writeLS(LS.bookmarks, state.bookmarks);
      dropArchiveSnap(id);
      if (state.editing === id) resetForm();
      renderMyList();
      renderArchive();
      toast("삭제했어요");
    }
  });

  /* ═════════════════ 탭 전환 ═════════════════ */
  var TAB_IDS = ["analysis", "ideas", "archive", "write"];
  function showTab(name) {
    if (TAB_IDS.indexOf(name) < 0) name = "analysis";
    state.tab = name;
    var btns = $("tabs").querySelectorAll("button[data-tab]");
    Array.prototype.forEach.call(btns, function (b) {
      b.classList.toggle("on", b.getAttribute("data-tab") === name);
      b.setAttribute("aria-selected", String(b.getAttribute("data-tab") === name));
    });
    TAB_IDS.forEach(function (id) {
      $("tab-" + id).hidden = id !== name;
    });
    if (name === "archive") renderArchive();
    if (name === "write") { renderMyList(); renderDTags(); updateCounter(); }
    try { localStorage.setItem(LS.tab, name); } catch (e) {}
    window.scrollTo({ top: 0, behavior: "auto" });
  }

  $("tabs").addEventListener("click", function (e) {
    var btn = e.target.closest("[data-tab]");
    if (btn) showTab(btn.getAttribute("data-tab"));
  });

  /* ═════════════════ 시작 ═════════════════ */
  function init() {
    initSections();
    renderAnalysis();
    renderIdeaChips();
    renderIdeas();
    renderCatChips();
    renderDTags();
    $("dType").innerHTML = (D.types || []).map(function (t) { return '<option value="' + esc(t) + '">' + esc(t) + "</option>"; }).join("");
    $("updatedTxt").textContent = D.updated ? "기준일 " + D.updated : "";
    renderArchive();
    renderMyList();
    updateCounter();
    var last = null;
    try { last = localStorage.getItem(LS.tab); } catch (e) {}
    showTab(last && TAB_IDS.indexOf(last) >= 0 ? last : "analysis");

    if ("serviceWorker" in navigator) {
      window.addEventListener("load", function () {
        navigator.serviceWorker.register("./sw.js").catch(function () {});
      });
    }
  }
  init();
})();
