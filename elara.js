/* Elara: standalone (no framework) version for the static resume site.
   Drop this file next to index.html, upload the four images to /elara/, add
   <script src="elara.js" defer></script> before </body>. */
   (function () {
    "use strict";
  
    /* ================= SETTINGS: edit these ================= */
    var CONFIG = {
      API_URL: "https://intpkci2hzqrvykqdtkio2thry0ogmmy.lambda-url.us-east-2.on.aws/",
      IMG_BASE: "elara/", // folder holding elara-idle.webp, elara-greeting.webp, elara-thinking.webp, elara-talking.webp, elara-celebrating.webp
      SITE: "https://jesoyer.com", // site-relative links from Elara (like /projects) open here
      // Links she writes as [label](address) only become clickable if the host is listed here.
      ALLOWED_HOSTS: [
        "jesoyer.com",
        "www.jesoyer.com",
        "github.com",
        "clerk-calculator-juej13j7i-jesusoyers-projects.vercel.app"
      ],
      // Pages on jesoyer.com she may link to.
      ROUTES: ["/", "/projects", "/off-the-clock"],
      ROUTE_PREFIXES: ["/off-the-clock/"],
      GREETING: "Hi, I'm Elara! Ask me anything about Jesus's experience and projects.",
      MAX_CHARS: 500
    };
    /* ======================================================== */
  
    if (!CONFIG.API_URL || window.__elaraLoaded) return;
    window.__elaraLoaded = true;
  
    var AV_DEFAULT = 112, AV_MIN = 80, AV_MAX = 300, AV_RATIO = 1.08, EDGE = 8;
    var PANEL_DEF = { w: 340, h: 470 }, PANEL_MIN = { w: 300, h: 260 }, PANEL_MAX_W = 640;
    var POSES = ["idle", "greeting", "thinking", "talking", "celebrating"]; // files: elara-<name>.webp
    var CHIPS = ["Tell me about Jesus", "What is Clerk's Corner?", "What's the Cloud Resume Challenge?"];
  
    var reduced = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  
    function clamp(n, lo, hi) { return Math.min(Math.max(n, lo), Math.max(lo, hi)); }
    function hOf(w) { return Math.round(w * AV_RATIO); }
    function get(kind, key) {
      try { return (kind === "local" ? window.localStorage : window.sessionStorage).getItem(key); } catch (e) { return null; }
    }
    function put(kind, key, val) {
      try { (kind === "local" ? window.localStorage : window.sessionStorage).setItem(key, val); } catch (e) { /* blocked: fine */ }
    }
  
    /* ---------- safe link handling ---------- */
    function isSitePage(path) {
      var clean = path.split(/[?#]/)[0];
      if (CONFIG.ROUTES.indexOf(clean) !== -1) return true;
      return CONFIG.ROUTE_PREFIXES.some(function (p) { return clean.indexOf(p) === 0 && clean.length > p.length; });
    }
    function safeHref(raw) {
      if (raw.charAt(0) === "/" && raw.charAt(1) !== "/") return isSitePage(raw) ? CONFIG.SITE + raw : null;
      try {
        var u = new URL(raw);
        if ((u.protocol === "https:" || u.protocol === "http:") && CONFIG.ALLOWED_HOSTS.indexOf(u.hostname) !== -1) return u.toString();
      } catch (e) { /* invalid */ }
      return null;
    }
    function parseSegments(text) {
      var out = [], re = /\[([^\]]{1,80})\]\(([^)\s]{1,300})\)/g, last = 0, m;
      while ((m = re.exec(text))) {
        if (m.index > last) out.push({ text: text.slice(last, m.index) });
        var href = safeHref(m[2]);
        out.push(href ? { text: m[1], href: href } : { text: m[1] });
        last = m.index + m[0].length;
      }
      if (last < text.length) out.push({ text: text.slice(last) });
      return out;
    }
    function renderSegs(el, segs, limit) {
      el.textContent = "";
      var left = limit == null ? Infinity : limit;
      segs.forEach(function (s) {
        if (left <= 0) return;
        var t = s.text.slice(0, left);
        left -= t.length;
        if (s.href) {
          var a = document.createElement("a");
          a.href = s.href; a.target = "_blank"; a.rel = "noopener noreferrer";
          a.className = "elara-a"; a.textContent = t;
          el.appendChild(a);
        } else {
          el.appendChild(document.createTextNode(t));
        }
      });
    }
  
    /* ---------- styles ---------- */
    var css = [
      ".elara-av{position:fixed;z-index:2147483000;cursor:grab;touch-action:none;user-select:none;-webkit-user-select:none;outline-offset:4px}",
      ".elara-av.is-dragging{cursor:grabbing}",
      ".elara-inner{position:relative;width:100%;height:100%;filter:drop-shadow(0 0 1.5px rgba(255,244,230,.95)) drop-shadow(0 0 10px rgba(240,138,36,.35)) drop-shadow(0 6px 8px rgba(0,0,0,.4));transform-origin:50% 100%}",
      ".elara-img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;transition:opacity .22s ease;pointer-events:none}",
      ".elara-inner.is-idle{animation:elara-float 3.2s ease-in-out infinite}",
      ".elara-inner.is-talk{animation:elara-talk .5s ease-in-out infinite alternate}",
      ".elara-inner.is-think{animation:elara-wiggle 1.1s ease-in-out infinite}",
      ".elara-av.is-dragging .elara-inner{animation:none;transform:scale(1.06) rotate(-3deg)}",
      "@keyframes elara-float{0%,100%{transform:translateY(0)}50%{transform:translateY(-7px)}}",
      "@keyframes elara-talk{from{transform:translateY(0) scale(1)}to{transform:translateY(-4px) scale(1.04)}}",
      "@keyframes elara-wiggle{0%,100%{transform:rotate(-3deg)}50%{transform:rotate(3deg)}}",
      ".elara-sp{position:absolute;color:#f08a24;font-style:normal;font-size:16px;animation:elara-twinkle 1s ease-in-out infinite;pointer-events:none;display:none}",
      ".elara-sp.on{display:block}",
      ".elara-sp1{left:-4px;top:8px}.elara-sp2{right:-2px;top:0;animation-delay:.3s}.elara-sp3{right:6px;top:40px;animation-delay:.6s;font-size:12px}",
      "@keyframes elara-twinkle{0%,100%{opacity:0;transform:scale(.4)}50%{opacity:1;transform:scale(1.15)}}",
      ".elara-btn-round{position:absolute;width:24px;height:24px;border-radius:50%;border:2px solid #1b1816;background:#f08a24;color:#1b1816;line-height:1;cursor:pointer;opacity:0;transition:opacity .15s;display:flex;align-items:center;justify-content:center;padding:0;font:700 15px/1 sans-serif}",
      ".elara-hide{top:-6px;right:-6px}",
      ".elara-resize{bottom:-6px;right:-6px;cursor:nwse-resize;touch-action:none}",
      ".elara-av:hover .elara-btn-round,.elara-av:focus-within .elara-btn-round,.elara-btn-round:focus{opacity:1}",
      "@media (hover:none){.elara-btn-round{opacity:.9}}",
      ".elara-bubble{position:fixed;z-index:2147483001;width:230px;box-sizing:border-box;background:#26221f;color:#f5efe6;border:2px solid #f08a24;border-radius:14px;padding:10px 28px 10px 12px;font:14px/1.35 system-ui,sans-serif;box-shadow:0 6px 18px rgba(0,0,0,.4);animation:elara-pop .25s ease-out}",
      ".elara-x{position:absolute;top:2px;right:6px;border:0;background:none;font-size:18px;color:#f08a24;cursor:pointer}",
      "@keyframes elara-pop{from{opacity:0;transform:translateY(6px) scale(.95)}to{opacity:1;transform:none}}",
      ".elara-wrap{position:fixed;z-index:2147483002}",
      ".elara-panel{position:absolute;inset:0;display:flex;flex-direction:column;background:#26221f;color:#f5efe6;border:1px solid #3f3933;border-radius:16px;overflow:hidden;box-shadow:0 14px 40px rgba(0,0,0,.55);animation:elara-pop .2s ease-out;font:14px/1.4 system-ui,sans-serif}",
      ".elara-grip{position:absolute;width:26px;height:26px;border-radius:50%;border:2px solid #1b1816;background:#f08a24;color:#1b1816;display:flex;align-items:center;justify-content:center;padding:0;touch-action:none;z-index:2;box-shadow:0 2px 8px rgba(0,0,0,.4);cursor:nwse-resize;font:700 12px/1 sans-serif}",
      ".elara-grip.tl{top:-9px;left:-9px;cursor:nwse-resize}.elara-grip.bl{bottom:-9px;left:-9px;cursor:nesw-resize}",
      ".elara-head{display:flex;align-items:center;gap:10px;padding:10px 12px;background:#1b1816;color:#f5efe6;border-bottom:2px solid #f08a24}",
      ".elara-face{width:38px;height:38px;border-radius:50%;object-fit:cover;object-position:50% 14%;background:#f7dfc2;border:2px solid #f08a24}",
      ".elara-title{flex:1;display:flex;flex-direction:column;line-height:1.15}.elara-title span{font-size:12px;opacity:.85}",
      ".elara-link,.elara-close{background:none;border:0;color:#f5efe6;cursor:pointer}",
      ".elara-link{font-size:12px;text-decoration:underline}.elara-close{font-size:22px;line-height:1}",
      ".elara-list{flex:1;overflow-y:auto;padding:12px;display:flex;flex-direction:column;gap:8px}",
      ".elara-msg{max-width:86%;padding:8px 11px;border-radius:14px;white-space:pre-wrap;word-wrap:break-word}",
      ".elara-bot{align-self:flex-start;background:#302b27;border:1px solid #3f3933}",
      ".elara-me{align-self:flex-end;background:#f08a24;color:#1b1816}",
      ".elara-a{color:#f0a05c;text-decoration:underline;font-weight:600}.elara-a:hover{color:#ffc48a}",
      ".elara-chips{display:flex;flex-direction:column;gap:6px;align-items:flex-start}",
      ".elara-chips button{background:transparent;border:1px solid #f08a24;color:#f0a05c;border-radius:999px;padding:6px 12px;font-size:13px;cursor:pointer}",
      ".elara-chips button:hover{background:rgba(232,117,26,.15)}",
      ".elara-error{color:#ff8a80;font-size:13px}",
      ".elara-form{display:flex;gap:8px;padding:10px 12px 4px;border-top:1px solid #3f3933}",
      ".elara-form input{flex:1;min-width:0;border:1px solid #3f3933;border-radius:10px;padding:8px 10px;font-size:14px;background:#1b1816;color:#f5efe6}",
      ".elara-form input::placeholder{color:#b8afa5}.elara-form input:focus{outline:2px solid #f08a24;border-color:transparent}",
      ".elara-form button{background:#f08a24;color:#1b1816;font-weight:600;border:0;border-radius:10px;padding:8px 14px;font-size:14px;cursor:pointer}",
      ".elara-form button:disabled{opacity:.5;cursor:default}",
      ".elara-note{margin:0;padding:2px 12px 8px;font-size:11px;color:#b8afa5}",
      ".elara-tab{position:fixed;right:16px;bottom:16px;z-index:2147483000;background:#f08a24;color:#1b1816;border:0;border-radius:999px;padding:8px 14px;font:600 14px system-ui,sans-serif;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.4)}",
      ".elara-hidden{display:none!important}",
      "@media (prefers-reduced-motion:reduce){.elara-inner,.elara-bubble,.elara-panel{animation:none!important}.elara-img{transition:none}.elara-sp{animation:none;opacity:1}}"
    ].join("\n");
    var style = document.createElement("style");
    style.textContent = css;
    document.head.appendChild(style);
  
    /* ---------- element helper ---------- */
    function el(tag, cls, text, attrs) {
      var n = document.createElement(tag);
      if (cls) n.className = cls;
      if (text != null) n.textContent = text;
      if (attrs) Object.keys(attrs).forEach(function (k) { n.setAttribute(k, attrs[k]); });
      return n;
    }
  
    /* ---------- state ---------- */
    var S = {
      pos: { x: 0, y: 0 }, avW: AV_DEFAULT, panel: { w: PANEL_DEF.w, h: PANEL_DEF.h },
      open: false, hidden: false, loading: false, typing: false, burst: null,
      messages: [], timers: []
    };
  
    function later(fn, ms) { var id = setTimeout(fn, ms); S.timers.push(id); return id; }
  
    /* restore saved size/position */
    (function restore() {
      try {
        var sz = JSON.parse(get("local", "elara-size") || "null");
        if (sz) {
          if (typeof sz.av === "number") S.avW = clamp(sz.av, AV_MIN, AV_MAX);
          if (typeof sz.w === "number" && typeof sz.h === "number") S.panel = { w: sz.w, h: sz.h };
        }
      } catch (e) { /* ignore */ }
      S.pos = { x: window.innerWidth - S.avW - 16, y: window.innerHeight - hOf(S.avW) - 16 };
      try {
        var p = JSON.parse(get("local", "elara-pos") || "null");
        if (p && typeof p.x === "number" && typeof p.y === "number") S.pos = p;
      } catch (e) { /* ignore */ }
      S.hidden = get("session", "elara-hidden") === "1";
    })();
  
    function clampPos(p, w) {
      return { x: clamp(p.x, EDGE, window.innerWidth - w - EDGE), y: clamp(p.y, EDGE, window.innerHeight - hOf(w) - EDGE) };
    }
    S.pos = clampPos(S.pos, S.avW);
    function saveSize() { put("local", "elara-size", JSON.stringify({ av: S.avW, w: S.panel.w, h: S.panel.h })); }
    function savePos() { put("local", "elara-pos", JSON.stringify(S.pos)); }
  
    /* ---------- build the DOM ---------- */
    var av = el("div", "elara-av", null, {
      role: "button", tabindex: "0",
      "aria-label": "Elara, Jesus's AI assistant. Press Enter to chat, arrow keys to move her, plus and minus to resize."
    });
    var inner = el("div", "elara-inner is-idle");
    var imgs = {};
    POSES.forEach(function (p) {
      var i = el("img", "elara-img", null, { src: CONFIG.IMG_BASE + "elara-" + p + ".webp", alt: "", draggable: "false" });
      i.style.opacity = p === "idle" ? "1" : "0";
      imgs[p] = i; inner.appendChild(i);
    });
    var sparkles = [1, 2, 3].map(function (n) { var s = el("i", "elara-sp elara-sp" + n, "✦"); inner.appendChild(s); return s; });
    av.appendChild(inner);
    var hideBtn = el("button", "elara-btn-round elara-hide", "×", { type: "button", "aria-label": "Hide Elara", "data-nodrag": "1" });
    var resizeBtn = el("button", "elara-btn-round elara-resize", "↘", { type: "button", "aria-label": "Drag to resize Elara", title: "Drag to resize", "data-nodrag": "1" });
    av.appendChild(hideBtn); av.appendChild(resizeBtn);
  
    var bubble = el("div", "elara-bubble elara-hidden", null, { role: "status" });
    var bubbleText = el("span"); var bubbleX = el("button", "elara-x", "×", { type: "button", "aria-label": "Dismiss" });
    bubble.appendChild(bubbleText); bubble.appendChild(bubbleX);
  
    var wrap = el("div", "elara-wrap elara-hidden");
    var panel = el("div", "elara-panel", null, { role: "dialog", "aria-label": "Chat with Elara" });
    var head = el("div", "elara-head");
    var face = el("img", "elara-face", null, { src: CONFIG.IMG_BASE + "elara-idle.webp", alt: "" });
    var title = el("div", "elara-title"); title.appendChild(el("strong", null, "Elara")); title.appendChild(el("span", null, "Jesus's AI assistant"));
    var clearBtn = el("button", "elara-link", "Clear", { type: "button" });
    var closeBtn = el("button", "elara-close", "×", { type: "button", "aria-label": "Close chat" });
    [face, title, clearBtn, closeBtn].forEach(function (n) { head.appendChild(n); });
    var list = el("div", "elara-list", null, { "aria-live": "polite" });
    var form = el("form", "elara-form");
    var input = el("input", null, null, { type: "text", placeholder: "Ask Elara…", "aria-label": "Your question", maxlength: String(CONFIG.MAX_CHARS) });
    var sendBtn = el("button", null, "Send", { type: "submit" });
    form.appendChild(input); form.appendChild(sendBtn);
    var note = el("p", "elara-note", "AI-generated and may be imperfect. Please don't share sensitive info.");
    [head, list, form, note].forEach(function (n) { panel.appendChild(n); });
    var grip = el("button", "elara-grip tl", "↖", { type: "button", "aria-label": "Drag to resize chat window", title: "Drag to resize" });
    wrap.appendChild(panel); wrap.appendChild(grip);
  
    var tab = el("button", "elara-tab elara-hidden", "✦ Elara", { type: "button", "aria-label": "Bring Elara back" });
  
    [bubble, wrap, av, tab].forEach(function (n) { document.body.appendChild(n); });
  
    /* ---------- chat list ---------- */
    function addBubble(role, text) {
      var d = el("div", "elara-msg " + (role === "user" ? "elara-me" : "elara-bot"));
      if (role === "user") d.textContent = text; else renderSegs(d, parseSegments(text));
      list.appendChild(d); list.scrollTop = list.scrollHeight; return d;
    }
    var chipsBox = null, dotsEl = null, errEl = null;
  
    function resetList() {
      list.textContent = "";
      addBubble("assistant", "Hi, I'm Elara, Jesus's AI assistant. Ask me about his projects, his background, or what he's looking for next.");
      chipsBox = el("div", "elara-chips");
      CHIPS.forEach(function (c) {
        var b = el("button", null, c, { type: "button" });
        b.addEventListener("click", function () { send(c); });
        chipsBox.appendChild(b);
      });
      list.appendChild(chipsBox);
    }
  
    /* ---------- pose + layout ---------- */
    function currentPose() {
      if (S.loading) return "thinking";
      if (S.burst) return S.burst;
      return S.typing ? "talking" : "idle";
    }
    function render() {
      var pose = currentPose();
      POSES.forEach(function (p) { imgs[p].style.opacity = pose === p ? "1" : "0"; });
      inner.className = "elara-inner " + (pose === "thinking" ? "is-think" : (pose === "talking" ? "is-talk" : "is-idle"));
      var spark = S.loading || pose === "celebrating";
      sparkles.forEach(function (s) { s.classList.toggle("on", spark); });
      sendBtn.disabled = S.loading;
      input.disabled = S.loading;
    }
    function burst(p, ms) {
      S.burst = p; render();
      later(function () { if (S.burst === p) { S.burst = null; render(); } }, ms);
    }
  
    function layout() {
      var vw = window.innerWidth, vh = window.innerHeight, avH = hOf(S.avW);
      tab.classList.toggle("elara-hidden", !S.hidden);
      av.classList.toggle("elara-hidden", S.hidden);
      if (S.hidden) { wrap.classList.add("elara-hidden"); bubble.classList.add("elara-hidden"); return; }
      av.style.left = S.pos.x + "px"; av.style.top = S.pos.y + "px";
      av.style.width = S.avW + "px"; av.style.height = avH + "px";
  
      var small = vw < 520;
      wrap.classList.toggle("elara-hidden", !S.open);
      if (S.open) {
        var roomAbove = S.pos.y - 16, roomBelow = vh - (S.pos.y + avH) - 16;
        var wantH = clamp(S.panel.h, PANEL_MIN.h, vh - 32);
        var above = roomAbove >= Math.min(wantH, 360) || roomAbove >= roomBelow;
        var ph = Math.max(200, Math.min(wantH, above ? roomAbove : roomBelow));
        var pw = clamp(S.panel.w, PANEL_MIN.w, Math.min(PANEL_MAX_W, vw - 24));
        if (small) {
          wrap.style.left = "12px"; wrap.style.right = "12px"; wrap.style.top = "auto";
          wrap.style.bottom = "12px"; wrap.style.width = "auto"; wrap.style.height = Math.min(wantH, vh * 0.72) + "px";
          grip.style.display = "none";
        } else {
          var right = clamp(S.pos.x + S.avW, pw + 12, vw - 12);
          wrap.style.right = "auto"; wrap.style.bottom = "auto";
          wrap.style.left = (right - pw) + "px";
          wrap.style.top = (above ? S.pos.y - ph - 8 : S.pos.y + avH + 8) + "px";
          wrap.style.width = pw + "px"; wrap.style.height = ph + "px";
          grip.style.display = ""; grip.className = "elara-grip " + (above ? "tl" : "bl");
          grip.textContent = above ? "↖" : "↙";
          wrap.dataset.above = above ? "1" : "0";
        }
      }
      if (!S.open && !bubble.classList.contains("elara-hidden")) {
        var bl = clamp(S.pos.x + S.avW / 2 - 115, 8, vw - 238);
        bubble.style.left = bl + "px";
        if (S.pos.y < 150) { bubble.style.top = (S.pos.y + avH + 6) + "px"; bubble.style.bottom = "auto"; }
        else { bubble.style.bottom = (vh - S.pos.y + 6) + "px"; bubble.style.top = "auto"; }
      }
    }
  
    function showBubble(text, ms) {
      bubbleText.textContent = text; bubble.classList.remove("elara-hidden"); layout();
      later(function () { if (bubbleText.textContent === text) bubble.classList.add("elara-hidden"); }, ms || 7000);
    }
    function hideBubble() { bubble.classList.add("elara-hidden"); }
  
    function openChat() {
      S.open = true; hideBubble(); layout(); burst("greeting", 1600);
      later(function () { input.focus(); }, 50);
    }
    function closeChat() { S.open = false; layout(); }
  
    /* ---------- sending ---------- */
    function setError(msg) {
      if (errEl) { errEl.remove(); errEl = null; }
      if (msg) { errEl = el("div", "elara-error", msg); list.appendChild(errEl); list.scrollTop = list.scrollHeight; }
    }
    function typeReply(text) {
      var d = el("div", "elara-msg elara-bot"); list.appendChild(d);
      var segs = parseSegments(text), total = segs.reduce(function (a, s) { return a + s.text.length; }, 0);
      var n = reduced ? total : 0;
      S.typing = true; render();
      (function step() {
        renderSegs(d, segs, n); list.scrollTop = list.scrollHeight;
        if (n >= total) { S.typing = false; render(); burst("celebrating", 2200); return; }
        n = Math.min(total, n + 2); later(step, 22);
      })();
    }
    function send(text) {
      text = (text || "").trim();
      if (!text || S.loading) return;
      if (chipsBox) { chipsBox.remove(); chipsBox = null; }
      setError(null);
      var history = S.messages.slice(-10);
      S.messages.push({ role: "user", content: text });
      addBubble("user", text);
      S.loading = true; render();
      dotsEl = el("div", "elara-msg elara-bot", "Thinking…"); list.appendChild(dotsEl); list.scrollTop = list.scrollHeight;
  
      var ctl = new AbortController(), to = setTimeout(function () { ctl.abort(); }, 45000);
      fetch(CONFIG.API_URL, {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ message: text, history: history }), signal: ctl.signal
      }).then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, j: j }; });
      }).then(function (res) {
        if (!res.ok || typeof res.j.reply !== "string") throw new Error("bad response");
        S.messages.push({ role: "assistant", content: res.j.reply });
        if (dotsEl) { dotsEl.remove(); dotsEl = null; }
        S.loading = false; render(); typeReply(res.j.reply);
      }).catch(function () {
        if (dotsEl) { dotsEl.remove(); dotsEl = null; }
        S.messages.pop(); // drop the unanswered question so the history stays valid
        S.loading = false; render();
        setError("Sorry, I couldn't reach the server. Please try again in a moment.");
      }).then(function () { clearTimeout(to); input.focus(); });
    }
  
    form.addEventListener("submit", function (e) { e.preventDefault(); var t = input.value; input.value = ""; send(t); });
    clearBtn.addEventListener("click", function () { S.messages = []; S.typing = false; setError(null); resetList(); render(); });
    closeBtn.addEventListener("click", closeChat);
    bubbleX.addEventListener("click", hideBubble);
    window.addEventListener("keydown", function (e) { if (e.key === "Escape" && S.open) closeChat(); });
  
    /* ---------- dragging Elara ---------- */
    var drag = null;
    av.addEventListener("pointerdown", function (e) {
      if (e.target.closest("[data-nodrag]")) return;
      av.setPointerCapture(e.pointerId);
      drag = { sx: e.clientX, sy: e.clientY, ox: S.pos.x, oy: S.pos.y, moved: false };
    });
    av.addEventListener("pointermove", function (e) {
      if (!drag) return;
      var dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
      if (!drag.moved && Math.hypot(dx, dy) < 5) return;
      if (!drag.moved) { drag.moved = true; av.classList.add("is-dragging"); hideBubble(); }
      S.pos = clampPos({ x: drag.ox + dx, y: drag.oy + dy }, S.avW); layout();
    });
    function endDrag(e) {
      if (!drag) return;
      var d = drag; drag = null;
      try { av.releasePointerCapture(e.pointerId); } catch (x) { /* ignore */ }
      av.classList.remove("is-dragging");
      if (d.moved) { savePos(); burst("celebrating", 900); } else if (S.open) closeChat(); else openChat();
    }
    av.addEventListener("pointerup", endDrag);
    av.addEventListener("pointercancel", endDrag);
  
    /* ---------- resizing Elara ---------- */
    function setAv(w) {
      S.avW = clamp(Math.round(w), AV_MIN, AV_MAX); S.pos = clampPos(S.pos, S.avW); layout(); saveSize(); savePos();
    }
    var avR = null;
    resizeBtn.addEventListener("pointerdown", function (e) { e.preventDefault(); resizeBtn.setPointerCapture(e.pointerId); avR = { sx: e.clientX, sy: e.clientY, w0: S.avW }; });
    resizeBtn.addEventListener("pointermove", function (e) {
      if (!avR) return;
      setAv(avR.w0 + ((e.clientX - avR.sx) + (e.clientY - avR.sy) * AV_RATIO) / (1 + AV_RATIO * AV_RATIO));
    });
    function endAvR(e) { avR = null; try { resizeBtn.releasePointerCapture(e.pointerId); } catch (x) { /* ignore */ } }
    resizeBtn.addEventListener("pointerup", endAvR);
    resizeBtn.addEventListener("pointercancel", endAvR);
  
    /* keyboard: Enter/Space opens, arrows move, +/- resize */
    av.addEventListener("keydown", function (e) {
      var step = e.shiftKey ? 60 : 20, mv = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
      if (mv) { e.preventDefault(); S.pos = clampPos({ x: S.pos.x + mv[0], y: S.pos.y + mv[1] }, S.avW); layout(); savePos(); }
      else if (e.key === "+" || e.key === "=") { e.preventDefault(); setAv(S.avW + 12); }
      else if (e.key === "-" || e.key === "_") { e.preventDefault(); setAv(S.avW - 12); }
      else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (S.open) closeChat(); else openChat(); }
    });
  
    /* ---------- resizing the chat window ---------- */
    var pr = null;
    grip.addEventListener("pointerdown", function (e) {
      e.preventDefault(); grip.setPointerCapture(e.pointerId);
      pr = { sx: e.clientX, sy: e.clientY, w0: S.panel.w, h0: S.panel.h, above: wrap.dataset.above !== "0" };
    });
    grip.addEventListener("pointermove", function (e) {
      if (!pr) return;
      var w = clamp(pr.w0 + (pr.sx - e.clientX), PANEL_MIN.w, Math.min(PANEL_MAX_W, window.innerWidth - 24));
      var dh = pr.above ? pr.sy - e.clientY : e.clientY - pr.sy;
      S.panel = { w: w, h: clamp(pr.h0 + dh, PANEL_MIN.h, window.innerHeight - 32) }; layout();
    });
    function endPr(e) { if (pr) { saveSize(); } pr = null; try { grip.releasePointerCapture(e.pointerId); } catch (x) { /* ignore */ } }
    grip.addEventListener("pointerup", endPr);
    grip.addEventListener("pointercancel", endPr);
  
    /* ---------- hide / restore ---------- */
    hideBtn.addEventListener("click", function () { S.hidden = true; S.open = false; put("session", "elara-hidden", "1"); layout(); });
    tab.addEventListener("click", function () { S.hidden = false; put("session", "elara-hidden", "0"); layout(); burst("greeting", 2000); });
  
    window.addEventListener("resize", function () { S.pos = clampPos(S.pos, S.avW); layout(); });
  
    /* ---------- start ---------- */
    resetList(); render(); layout();
    if (!S.hidden && get("session", "elara-greeted") !== "1") {
      put("session", "elara-greeted", "1");
      later(function () { burst("greeting", 5000); showBubble(CONFIG.GREETING, 8000); }, 1200);
    }
  })();