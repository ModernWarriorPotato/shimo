/* shimo™ store — app logic. Plain JS, no build step. */
(() => {
  "use strict";

  const CFG = window.SHIMO_CONFIG || {};
  const RAW = (window.SHIMO_CLIPS || []).filter(v => v.clips && v.clips.length);
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = matchMedia("(pointer: fine)").matches;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function hash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  /* ---------- products ---------- */
  const BADGES = ["SALE", "−99%", "NEW", "HOT", "SOLD OUT", "LAST 1", "¥€$", "LIMITED", "BUG", "−100%", "2 FOR 3"];
  const STOCK = [
    "Only 3 left!", "Only 1 left!!", "14 people have this in their cart", "In stock: NaN",
    "Ships in 3–5 business years", "Low stock (emotionally)", "Back in stock (again)", "Only −2 left",
  ];
  const SALE_PRICES = ["FREE", "$0.01", "$0.00", "$0.99", "$NaN", "¥0", "€0,00", "$1.49"];

  function categoryOf(title) {
    const t = title.toLowerCase();
    if (/\bep\b|mv|theme song|official video|feat\.|ft\./.test(t)) return "Music video";
    if (/opening|オープニング/.test(t)) return "Opening";
    if (/teaser/.test(t)) return "Teaser";
    if (/trailer/.test(t)) return "Trailer";
    if (/special video|retrospective|news flash/.test(t)) return "Special";
    return "Motion";
  }
  const fmtTime = s => s ? `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}` : "?";
  const fmtViews = n => !n ? "?" : n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, "") + "M" : n >= 1e3 ? Math.round(n / 1e3) + "K" : String(n);

  // Plain watch link to the video itself (never the playlist).
  const ytUrl = id => `https://www.youtube.com/watch?v=${encodeURIComponent(id)}`;

  const products = RAW.map((v, i) => {
    const h = hash(v.id);
    return {
      ...v,
      order: i,
      price: 49 + (h % 9500),
      sale: SALE_PRICES[h % SALE_PRICES.length],
      badge: h % 3 === 0 ? null : BADGES[(h >>> 3) % BADGES.length],
      stars: 3 + (h % 3),
      reviews: (h >>> 5) % 999,
      stock: STOCK[(h >>> 7) % STOCK.length],
      off: (h >>> 9) % 7,          // 1..4 → a small layout defect
      broken: (h >>> 11) % 13 === 0,
      category: categoryOf(v.title),
    };
  });
  const byId = Object.fromEntries(products.map(p => [p.id, p]));

  /* ---------- per-visit accent ---------- */
  document.documentElement.style.setProperty("--hue", String(Math.floor(rnd(0, 360))));

  /* ---------- boot screen ---------- */
  function boot() {
    // a random dimmed frame, a spinner and words that flicker past too fast to read
    const stills = products.flatMap(p => p.stills);
    if (stills.length) $("#boot-bg").src = pick(stills).src;
    const words = ["…", "loading", "読み込み中", "please wait", "wait", "ok", "don't close", "待って", "almost", "!!", "…"];
    const line = $("#boot-line");
    let n = 0;
    const tick = () => {
      line.textContent = words[n % words.length];
      if (++n > 11) { $("#boot").classList.add("gone"); return; }
      setTimeout(tick, rnd(70, 190));
    };
    tick();
  }

  /* ---------- announcement ---------- */
  function announce() {
    const msgs = [
      "FREE SHIPPING ON ALL FRAMES", "★ 2 PEOPLE ARE LOOKING AT THIS RIGHT NOW",
      "SALE ENDS IN 00:00:00", "蜈ｨ蜩√そ繝ｼ繝ｫ 100%", "NEW SEASON JUST DROPPED (ON THE FLOOR)",
      "USE CODE SHIMO FOR 0% OFF", "{{ announcement_text }}", "全品送料無料",
    ];
    $("#announce-track").innerHTML = [...msgs, ...msgs].map(m => `<span>${esc(m)}</span>`).join("");
    const junk = ["Welcome to our store", "Welcome to our store", "ようこそ", "Free returns*", "*not free",
      "ANNOUNCEMENT BAR TEXT", "test", "test2", "SALE SALE SALE SALE", "Shipping worldwide except everywhere"];
    $("#announce-track-2").innerHTML = [...junk, ...junk].map(m => `<span>${esc(m)}</span>`).join("");
  }

  /* ---------- lazy video ---------- */
  const io = new IntersectionObserver(entries => {
    for (const e of entries) {
      const v = e.target;
      if (e.isIntersecting) {
        if (!v.src && v.dataset.src) v.src = v.dataset.src;
        v.play().catch(() => {});
      } else if (!v.paused) v.pause();
    }
  }, { rootMargin: "200px" });

  function videoEl(src, { lazy = true, loop = true, cls = "" } = {}) {
    const v = document.createElement("video");
    v.muted = true; v.playsInline = true; v.loop = loop; v.preload = "none";
    v.setAttribute("muted", ""); v.setAttribute("playsinline", "");
    if (cls) v.className = cls;
    if (lazy) { v.dataset.src = src; io.observe(v); } else { v.src = src; v.autoplay = true; }
    return v;
  }

  /* ---------- hero reel ---------- */
  /* ---------- first screen: a pile of clips, stills, windows and words ---------- */
  function pile() {
    if (!products.length) return;
    const box = $("#pile-items");
    const W = box.clientWidth || innerWidth, H = box.clientHeight || innerHeight;
    const narrow = W < 700;
    const pool = [...products].sort(() => Math.random() - .5);
    // sizes as a share of the screen width; a couple of big ones, the rest small
    const sizes = narrow ? [.86, .6, .5, .44, .38, .3] : [.5, .34, .28, .22, .2, .16, .14, .11];
    const kinds = ["video", "still", "window", "video", "still", "video", "caption", "still"];
    // each tile gets its own cell of a coarse grid (in random order), so the pile
    // stays messy but still covers the whole screen instead of clumping in one spot
    const cols = narrow ? 2 : 4, rows = Math.ceil(sizes.length / cols);
    const cells = sizes.map((_, i) => i).sort(() => Math.random() - .5);
    const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);
    sizes.forEach((s, i) => {
      const p = pool[i % pool.length];
      const w = s * W, h = w * 9 / 16;
      const cx = (cells[i] % cols + rnd(.15, .85)) / cols * W;
      const cy = (Math.floor(cells[i] / cols) + rnd(.15, .85)) / rows * H;
      const x = clamp(cx - w / 2, -0.04 * W, W - w * 0.92), y = clamp(cy - h / 2, 0, Math.max(10, H - h - 40));
      const el = document.createElement("div");
      el.className = `pile-item k-${kinds[i % kinds.length]}`;
      Object.assign(el.style, { left: (x / W * 100) + "%", top: (y / H * 100) + "%", width: (s * 100) + "%", zIndex: String(1 + Math.floor(rnd(0, 9))) });
      el.dataset.id = p.id;
      const kind = kinds[i % kinds.length];
      if (kind === "still") {
        const img = document.createElement("img");
        img.src = pick(p.stills).src; img.alt = "";
        el.appendChild(img);
        smearable(img, el);
      } else {
        if (kind === "window") {
          el.insertAdjacentHTML("beforeend", `<div class="win-bar"><span>${esc(p.id)}_final_FINAL(2).mp4</span><i>_ □ ×</i></div>`);
        }
        el.appendChild(videoEl(pick(p.clips).src, { lazy: false }));
        if (kind === "caption") el.insertAdjacentHTML("beforeend", `<div class="pile-cap">${esc(p.title)}</div>`);
      }
      box.appendChild(el);
    });

    // words scattered over the pile
    const FR = [
      ["ok so", "f-hand"], ["client projects<3", "f-times"], ["dont scroll", "f-mono"], ["最新", "f-big"],
      ["(this is not a store)", "f-small"], ["new!!", "f-impact"], ["shimo", "f-logo"], ["ここはどこ", "f-mono"],
      ["2.6 sec", "f-small"], ["?", "f-big"], ["click things", "f-hand"], ["SALE", "f-impact"],
    ];
    FR.sort(() => Math.random() - .5).slice(0, narrow ? 7 : 11).forEach(([t, cls]) => {
      const el = document.createElement("div");
      el.className = `pile-word ${cls}`;
      el.textContent = t;
      Object.assign(el.style, { left: rnd(2, 82) + "%", top: rnd(4, 86) + "%" });
      box.appendChild(el);
    });

    inkPile(box, narrow);

    box.addEventListener("click", e => {
      const it = e.target.closest(".pile-item");
      if (it) openQuick(it.dataset.id);
    });
    pileYou();
  }

  // shimo's own look on the first screen: ink panels, red streaks, slammed type, tape damage
  function inkPile(box, narrow) {
    const word = (cls, html, x, y) => {
      const el = document.createElement("div");
      el.className = "pile-word " + cls;
      el.innerHTML = html;
      Object.assign(el.style, { left: x + "%", top: y + "%" });
      box.appendChild(el);
    };
    // slammed type block: different words, look, size and place on every visit
    const SLAM = [
      ["I MOVE", "PICTURES", "and that's it"], ["I MOVE", "PICTURES", "and that's it"],
      ["NOT A", "STORE", "never was"], ["2.6 SEC", "OF IT", "that's all you get"],
      ["MOTION", "ONLY", "no refunds"],
    ];
    const lines = pick(SLAM);
    const slam = document.createElement("div");
    slam.className = `pile-word f-slam sv${Math.floor(rnd(0, 6))}`;
    slam.innerHTML = lines.map(t => `<b style="margin-left:${Math.round(rnd(0, 46))}px">${esc(t)}</b>`).join("");
    slam.style.setProperty("--k", rnd(narrow ? .55 : .7, narrow ? .85 : 1.35).toFixed(2));
    box.appendChild(slam);
    // "not a store" sometimes glitches into admitting the truth
    if (lines[1] === "STORE" && !reduced) {
      const parts = $$("b", slam);
      const truth = ["OK IT'S", "A STORE", ""];
      const flip = () => {
        slam.classList.add("glitch-shift");
        parts.forEach((el, k) => { el.textContent = truth[k]; el.hidden = !truth[k]; });
        setTimeout(() => {
          parts.forEach((el, k) => { el.textContent = lines[k]; el.hidden = false; });
          slam.classList.remove("glitch-shift");
        }, rnd(500, 1100));
        setTimeout(flip, rnd(6000, 15000));
      };
      setTimeout(flip, rnd(3000, 7000));
    }
    // place it after it has a size, so it stays inside the first screen
    const sw = slam.offsetWidth, sh = slam.offsetHeight;
    const bw = box.clientWidth || innerWidth, bh = box.clientHeight || innerHeight;
    Object.assign(slam.style, {
      left: rnd(0, Math.max(1, bw - sw)) / bw * 100 + "%",
      top: rnd(0, Math.max(1, bh - sh - 30)) / bh * 100 + "%",
    });
    word("f-sfx", pick(["ドドド", "ゴゴゴ", "ザッ"]), rnd(4, 70), rnd(10, 80));

    const pileEl = box.parentElement;
    if (reduced) return;
    const damage = () => {
      pileEl.classList.add("tear");
      setTimeout(() => pileEl.classList.remove("tear"), 400);
      setTimeout(damage, rnd(12000, 28000));
    };
    setTimeout(damage, rnd(3000, 6000));
  }

  // small "we know who you are" line in the corner of the first screen
  function pileYou() {
    const el = $("#pile-you");
    let tz = "?";
    try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { /* old browser */ }
    const plat = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || "?";
    const draw = () => {
      el.innerHTML = `<b>you are here:</b> ${esc(tz)} · ${new Date().toLocaleTimeString()}<br>${esc(plat)} · ${screen.width}×${screen.height} · ${esc(navigator.language || "?")}`;
    };
    draw(); setInterval(draw, 1000);
  }

  /* ---------- rotating slogans ---------- */
  function slogans() {
    const box = $("#slogans");
    const list = [
      "not a store", "ok it's a store", "client projects<3", "pls don't buy anything", "最新作", "where am i",
      "everything −100%", "moving pictures", "これは何", "why are you still here", "2019–2026", "hi",
    ];
    let i = Math.floor(rnd(0, list.length));
    const show = () => {
      box.textContent = list[i++ % list.length];
      box.className = "slogans f" + (i % 4);
      setTimeout(show, rnd(1400, 3200));
    };
    show();
  }

  /* ---------- pixel smear on stills (drag a column of pixels across the image) ---------- */
  function smearable(img, host) {
    const cv = document.createElement("canvas");
    cv.className = "smear";
    host.appendChild(cv);
    const ctx = cv.getContext("2d");
    let active = false, raf = 0;
    const vertical = Math.random() < .5;

    // source rectangle that matches object-fit: cover
    const cover = () => {
      const iw = img.naturalWidth, ih = img.naturalHeight, cw = cv.width, ch = cv.height;
      const s = Math.max(cw / iw, ch / ih);
      const sw = cw / s, sh = ch / s;
      return { sx: (iw - sw) / 2, sy: (ih - sh) / 2, s };
    };
    const draw = (fx, fy, dir) => {
      if (!img.complete || !img.naturalWidth) return;
      const r = host.getBoundingClientRect();
      if (cv.width !== Math.round(r.width) || cv.height !== Math.round(r.height)) {
        cv.width = Math.round(r.width); cv.height = Math.round(r.height);
      }
      const { sx, sy, s } = cover();
      const cw = cv.width, ch = cv.height;
      ctx.drawImage(img, sx, sy, cw / s, ch / s, 0, 0, cw, ch);
      if (vertical) {
        const y = Math.max(0, Math.min(ch - 1, fy * ch));
        const srcY = sy + y / s;
        if (dir > 0) ctx.drawImage(img, sx, srcY, cw / s, 1 / s, 0, y, cw, ch - y);
        else ctx.drawImage(img, sx, srcY, cw / s, 1 / s, 0, 0, cw, y);
      } else {
        const x = Math.max(0, Math.min(cw - 1, fx * cw));
        const srcX = sx + x / s;
        if (dir > 0) ctx.drawImage(img, srcX, sy, 1 / s, ch / s, x, 0, cw - x, ch);
        else ctx.drawImage(img, srcX, sy, 1 / s, ch / s, 0, 0, x, ch);
      }
    };
    const dir = Math.random() < .5 ? 1 : -1;
    host.addEventListener("mousemove", e => {
      const r = host.getBoundingClientRect();
      const fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => { draw(fx, fy, dir); cv.classList.add("on"); active = true; });
    });
    host.addEventListener("mouseleave", () => { cv.classList.remove("on"); active = false; });
    // on its own, every now and then, a short smear sweeps across (so phones see it too)
    host._autoSmear = () => {
      if (active || reduced) return;
      let t = 0; const from = Math.random(), to = Math.random();
      cv.classList.add("on");
      const step = () => {
        t += 0.04;
        const f = from + (to - from) * t;
        draw(f, f, dir);
        if (t < 1) requestAnimationFrame(step); else setTimeout(() => cv.classList.remove("on"), 300);
      };
      step();
    };
  }
  function autoSmears() {
    if (reduced) return;
    const loop = () => {
      const hosts = $$(".pile-item, .strip-track figure").filter(h => h._autoSmear);
      const visible = hosts.filter(h => { const r = h.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; });
      if (visible.length) pick(visible)._autoSmear();
      setTimeout(loop, rnd(1800, 4200));
    };
    setTimeout(loop, 2500);
  }

  /* ---------- grid ---------- */
  let shown = CFG.initialProducts || 12;
  let sortMode = "featured";
  let copies = [];

  function sorted() {
    const list = [...products];
    const pin = CFG.pinned || [];
    const rank = p => { const i = pin.indexOf(p.id); return i < 0 ? pin.length + p.order : i; };
    if (sortMode === "featured") list.sort((a, b) => rank(a) - rank(b));
    if (sortMode === "price-asc") list.sort((a, b) => a.price - b.price);
    if (sortMode === "price-desc") list.sort((a, b) => b.price - a.price);
    if (sortMode === "chaos") list.sort(() => Math.random() - .5);
    return list;
  }

  function cardHtml(p, suffix = "") {
    const badgeCls = p.badge === "SOLD OUT" ? "sold" : p.badge === "BUG" || p.badge === "¥€$" ? "weird" : "";
    return `
      <div class="card-media">
        ${p.badge ? `<span class="card-badge ${badgeCls}">${esc(p.badge)}</span>` : ""}
        <a class="card-add" href="${ytUrl(p.id)}" target="_blank" rel="noopener">ADD TO CART</a>
      </div>
      <div class="card-vendor">${esc(p.channel || "shimo")} · ${esc(p.category)}</div>
      <div class="card-title">${esc(p.title)}${suffix}</div>
      <div class="card-price"><s>$${p.price.toLocaleString("en-US")}.00</s><b>${esc(p.sale)}</b></div>
      <div class="card-stars">${"★".repeat(p.stars)}${"☆".repeat(5 - p.stars)}<span>(${p.reviews})</span></div>
      <div class="card-stock">${esc(p.stock)}</div>`;
  }

  function makeCard(p, suffix = "") {
    const el = document.createElement("article");
    const MESS = ["", "", "", "", "big", "stretched", "fried", "tiny", "spill", "tall", "", ""];
    const mess = MESS[hash(p.id + suffix + "m") % MESS.length];
    el.className = "card" + (p.off >= 1 && p.off <= 4 ? ` off-${p.off}` : "") + (p.broken ? " broken" : "") + (mess ? ` m-${mess}` : "");
    el.dataset.id = p.id;
    el.innerHTML = cardHtml(p, suffix);
    const media = $(".card-media", el);
    media.prepend(videoEl(p.clips[0].src));
    if (p.clips[1] && finePointer) {
      let alt = null;
      el.addEventListener("mouseenter", () => {
        if (!alt) { alt = videoEl(p.clips[1].src, { lazy: false, cls: "alt" }); media.insertBefore(alt, media.children[1]); }
        alt.currentTime = 0; alt.play().catch(() => {});
      });
      el.addEventListener("mouseleave", () => alt && alt.pause());
    }
    return el;
  }

  function renderGrid() {
    const grid = $("#grid");
    $$("video", grid).forEach(v => io.unobserve(v));
    grid.innerHTML = "";
    const list = sorted();
    list.slice(0, shown).forEach((p, i) => {
      grid.appendChild(makeCard(p));
      if (CFG.spamRows && i % 7 === 4) grid.appendChild(spamRow(i));
    });
    copies.forEach(([id, n]) => grid.appendChild(makeCard(byId[id], " (copy)".repeat(n))));
    $("#product-count").textContent = String(Math.min(shown, list.length) + copies.length);
    const btn = $("#load-more");
    btn.textContent = shown >= list.length ? (copies.length ? "Load even more" : "That's all. Load more anyway?") : "Load more";
  }

  const SPAM = [
    ["!!! FREE RENDER FARM !!!", "click here", "lime"],
    ["Hot singles keyframes in your area", "MEET NOW", "pink"],
    ["YOU HAVE (1) NEW MESSAGE", "open", "blue"],
    ["Download More RAM for After Effects", "DOWNLOAD", "yellow"],
    ["Cheap video editing. Fast. Quality. 24/7", "MORE INFO", "red"],
    ["ad space available — 300x50 — contact", "", "gray"],
    ["CONGRATULATIONS you are winner", "CLAIM", "lime"],
  ];
  function spamRow(i) {
    const s = SPAM[(i * 3 + hash(String(i))) % SPAM.length];
    const el = document.createElement("div");
    el.className = `spam-row spam-${s[2]} spam-v${i % 3}`;
    const p = products[(i * 5) % products.length];
    el.innerHTML = `<span class="spam-tag">sponsored</span><b>${esc(s[0])}</b>${s[1] ? `<a href="${ytUrl(p.id)}" target="_blank" rel="noopener">${esc(s[1])} &gt;&gt;</a>` : ""}`;
    if (i % 2 === 0) el.prepend(videoEl(pick(p.clips).src));
    return el;
  }

  function grid() {
    renderGrid();
    $("#sort-select").addEventListener("change", e => { sortMode = e.target.value; renderGrid(); });
    $("#load-more").addEventListener("click", () => {
      if (shown < products.length) { shown += 8; renderGrid(); return; }
      // out of stock → the store starts duplicating itself
      for (let i = 0; i < 4; i++) copies.push([pick(products).id, 1 + Math.floor(copies.length / 4)]);
      renderGrid();
    });
    $("#grid").addEventListener("click", e => {
      if (e.target.closest(".card-add, .spam-row")) return;
      const card = e.target.closest(".card");
      if (card) openQuick(card.dataset.id);
    });
  }

  /* ---------- lookbook ---------- */
  function lookbook() {
    const stills = products.flatMap(p => p.stills.map(s => ({ id: p.id, src: s.src })));
    stills.sort(() => Math.random() - .5);
    const fill = (track, list) => {
      // doubled for a seamless loop; each still sits in a figure so it can be smeared
      for (const s of [...list, ...list]) {
        const fig = document.createElement("figure");
        fig.dataset.id = s.id;
        const img = document.createElement("img");
        img.loading = "lazy"; img.src = s.src; img.alt = "";
        fig.appendChild(img);
        track.appendChild(fig);
        if (finePointer) smearable(img, fig);
      }
      track.addEventListener("click", e => { const f = e.target.closest("figure"); if (f) openQuick(f.dataset.id); });
    };
    fill($("#strip-track"), stills);
    fill($("#strip-track-2"), [...stills].reverse().slice(0, 30));
  }

  /* ---------- quick view ---------- */
  function openQuick(id) {
    const p = byId[id];
    if (!p) return;
    const media = $("#qv-media");
    $$("video", media).forEach(v => v.pause());
    media.innerHTML = "";
    const items = [...p.clips.map((c, i) => ({ kind: "clip", src: c.src, label: `Sample ${i + 1}` })),
                   ...p.stills.map((s, i) => ({ kind: "still", src: s.src, label: `Still ${i + 1}` }))];
    const show = i => {
      $$("video", media).forEach(v => v.pause());
      media.innerHTML = "";
      const it = items[i];
      if (it.kind === "clip") media.appendChild(videoEl(it.src, { lazy: false }));
      else media.insertAdjacentHTML("beforeend", `<img src="${it.src}" alt="">`);
      media.insertAdjacentHTML("beforeend", `<div class="qv-sticker">ONLY<br>TODAY</div>`);
      // the rest of the samples stack underneath, like a product gallery
      items.forEach((o, j) => {
        if (j === i || o.kind !== "clip") return;
        media.appendChild(videoEl(o.src, { lazy: false }));
      });
      // a broken "sample" that never loaded, sitting under the real ones
      media.insertAdjacentHTML("beforeend", `<div class="broken-img qv-broken">🖼 sample_${items.length + 1}.gif (0 KB)</div>`);
      $$("#qv-thumbs span").forEach((s, j) => s.classList.toggle("on", j === i));
    };
    $("#qv-thumbs").innerHTML = items.map((it, i) => `<span data-i="${i}">[${it.label}]</span>`).join("");
    $("#qv-vendor").textContent = `${p.channel || "shimo"} · ${p.category}`;
    $("#qv-title").textContent = p.title;
    $("#qv-price").innerHTML = `<s>$${p.price.toLocaleString("en-US")}.00</s><b>${esc(p.sale)}</b>`;
    $("#qv-stock").textContent = p.stock;
    const rows = [
      ["Type", esc(p.category)],
      ["Original length", fmtTime(p.duration)],
      ["Seen by", `${fmtViews(p.views)} people`],
      ["Shipping", "Instant, to your eyes"],
      ["SKU", `<span class="tpl">{{ product.sku }}</span>`],
    ];
    $("#qv-add").href = ytUrl(p.id);
    $("#qv-add-raw").href = ytUrl(p.id);
    $("#qv-table").innerHTML = rows.map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join("");
    $("#qv-wintitle").textContent = `product_quickview.php?id=${p.id}&ref=undefined — shimo™ st0re`;
    $("#qv-status").textContent = pick(["Done", "Done, but with errors on page", "Opening page… (1 item remaining)", "Done ✓"]);
    // "customers also bought": a few other works, tiny and uneven
    const others = products.filter(o => o.id !== p.id).sort(() => Math.random() - .5).slice(0, 4);
    const also = $("#qv-also");
    $$("video", also).forEach(v => io.unobserve(v));
    also.innerHTML = "";
    others.forEach(o => {
      const a = document.createElement("div");
      a.className = "qv-also-item";
      a.dataset.id = o.id;
      a.appendChild(videoEl(o.clips[0].src));
      a.insertAdjacentHTML("beforeend", `<span>${esc(o.title.slice(0, 22))}…</span>`);
      also.appendChild(a);
    });
    also.onclick = e => { const a = e.target.closest(".qv-also-item"); if (a) openQuick(a.dataset.id); };
    show(0);
    $("#qv-thumbs").onclick = e => { const s = e.target.closest("span"); if (s) show(+s.dataset.i); };
    openLayer($("#quickview"));
  }

  /* ---------- layers (modal + drawer) ---------- */
  function openLayer(el) { el.hidden = false; document.body.classList.add("locked"); }
  function closeLayer(el) {
    el.hidden = true;
    $$("video", el).forEach(v => v.pause());
    document.body.classList.remove("locked");
  }
  function layers() {
    const qv = $("#quickview");
    qv.addEventListener("click", e => { if (e.target.closest("[data-close]")) closeLayer(qv); });
    addEventListener("keydown", e => { if (e.key === "Escape") closeLayer(qv); });
  }

  /* ---------- toasts ---------- */
  function toast(html, product) {
    const t = document.createElement("div");
    t.className = "toast";
    if (product) t.appendChild(videoEl(product.clips[0].src, { lazy: false }));
    t.insertAdjacentHTML("beforeend", `<div>${html}</div>`);
    if (product) t.addEventListener("click", () => openQuick(product.id));
    $("#toasts").appendChild(t);
    setTimeout(() => { t.style.transition = "opacity .4s"; t.style.opacity = "0"; }, 4200);
    setTimeout(() => t.remove(), 4700);
  }
  function toastCenter(text) {
    const t = document.createElement("div");
    t.className = "toast center";
    t.textContent = text;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 2400);
  }
  function socialProof() {
    if (!CFG.socialProofToasts || !products.length) return;
    const cities = ["Tokyo", "Shanghai", "Seoul", "Berlin", "a basement", "Moscow", "Ohio", "the timeline", "Lisbon", "your house"];
    const verbs = ["just bought", "just stole", "is looking at", "added to cart", "refunded", "rendered"];
    const loop = () => {
      const p = pick(products);
      toast(`Someone in <b>${pick(cities)}</b> ${pick(verbs)}<br>${esc(p.title.slice(0, 48))}<div class="t-small">${Math.floor(rnd(1, 59))} ${pick(["seconds", "minutes", "years"])} ago</div>`, p);
      setTimeout(loop, rnd(16000, 26000));
    };
    setTimeout(loop, 9000);
  }
  function linkToasts() {
    document.addEventListener("click", e => {
      const a = e.target.closest("[data-toast]");
      if (a) { e.preventDefault(); toastCenter(a.dataset.toast); }
    });
    $("#search-btn").addEventListener("click", () => toastCenter("Search is on vacation. Try scrolling."));
    $(".burger").addEventListener("click", () => toastCenter("The menu fell behind the sofa."));
  }

  /* ---------- fake ads ---------- */
  function ads() {
    if (!CFG.fakeAds || !products.length) return;
    const box = $("#ads");
    const railCopy = [
      ["HOT KEYFRAMES", "in YOUR area", "Single frames want to meet you", "CLICK HERE"],
      ["DOWNLOAD MORE FPS", "100% free", "Doctors hate this one easing curve", "DOWNLOAD"],
      ["YOU WON!!", "an animation", "Claim your 2.6-second prize now", "CLAIM"],
    ];
    const rail = side => {
      const c = pick(railCopy), p = pick(products);
      const ad = document.createElement("div");
      ad.className = `ad ad-rail ${side}`;
      ad.innerHTML = `<span class="ad-label">Advertisement</span><button class="ad-x" aria-label="close ad">×</button>
        <div class="ad-top">${c[0]}<br><small style="font-size:13px;font-weight:400;text-transform:none">${c[1]}</small></div>`;
      ad.appendChild(videoEl(pick(p.clips).src, { lazy: false }));
      ad.insertAdjacentHTML("beforeend", `<div class="ad-mid">${c[2]}</div><div class="ad-btn">${c[3]} ▶</div>`);
      ad.dataset.id = p.id;
      box.appendChild(ad);
      return ad;
    };
    const banner = () => {
      const p = pick(products);
      const ad = document.createElement("div");
      ad.className = "ad ad-banner hidden";
      ad.dataset.id = p.id;
      const lines = [
        "<b>CONGRATULATIONS!</b><br>You are the 1,000,000th viewer of this reel",
        "<b>Your PC has 3 unrendered timelines</b><br>Watch this clip to fix them instantly",
        "<b>Animators HATE him</b><br>Local editor discovers one weird trick (it's keyframes)",
      ];
      ad.innerHTML = `<span class="ad-label">Ad · 1 of 1</span><button class="ad-x" aria-label="close ad">×</button>`;
      ad.appendChild(videoEl(pick(p.clips).src, { lazy: false }));
      ad.insertAdjacentHTML("beforeend", `<div class="ad-text">${pick(lines)}</div><div class="ad-btn">CLAIM ▶</div>`);
      box.appendChild(ad);
      return ad;
    };
    // ads that slide in from the screen edges, more of them over time
    const SIDE = [
      ["Hot keyframes in your area", "3 frames are waiting to meet you", "MEET", "s-pink"],
      ["Download more FPS", "100% free, no virus (probably)", "DOWNLOAD", ""],
      ["YOU WON AN ANIMATION", "Claim your prize in 2.6 seconds", "CLAIM", "s-yellow"],
      ["(1) new message", "shimo sent you a clip", "OPEN", "s-blue"],
      ["Cheap editing", "Fast. Quality. Call now", "MORE INFO", "s-dark"],
      ["Animators hate this trick", "local editor discovers keyframes", "WATCH", ""],
      ["Free render farm", "limited offer, act now", "GET", "s-dark"],
      ["Single timelines near you", "", "CHAT", "s-pink s-small"],
      ["Your codec is outdated", "update now to watch shimo", "UPDATE", "s-blue s-small"],
    ];
    const sideAd = () => {
      if ($$(".ad-side:not(.hidden)", box).length >= 3) return;
      const c = pick(SIDE), p = pick(products), side = Math.random() < .5 ? "left" : "right";
      const ad = document.createElement("div");
      ad.className = `ad ad-side ${side} ${c[3]} hidden`;
      ad.style.setProperty("--y", `${Math.floor(rnd(12, 62))}%`);
      ad.dataset.id = p.id;
      ad.innerHTML = `<span class="ad-label">Ad</span><button class="ad-x" aria-label="close ad">×</button><div class="ad-head">${esc(c[0])}</div>`;
      ad.appendChild(videoEl(pick(p.clips).src, { lazy: false }));
      ad.insertAdjacentHTML("beforeend", `${c[1] ? `<div class="ad-sub">${esc(c[1])}</div>` : ""}<div class="ad-btn">${esc(c[2])} ▶</div>`);
      box.appendChild(ad);
      requestAnimationFrame(() => requestAnimationFrame(() => ad.classList.remove("hidden")));
    };
    const sideLoop = () => { sideAd(); setTimeout(sideLoop, rnd(14000, 26000)); };
    setTimeout(sideLoop, 11000);

    const els = [rail("left"), rail("right")];
    const ban = banner();
    setTimeout(() => ban.classList.remove("hidden"), 6000);

    // closing an ad is never quite that easy
    box.addEventListener("click", e => {
      const ad = e.target.closest(".ad");
      if (!ad) return;
      if (e.target.closest(".ad-x")) {
        const tries = +(ad.dataset.tries || 0) + 1;
        ad.dataset.tries = String(tries);
        if (tries === 1) {
          ad.style.translate = `${rnd(-30, 30)}px ${rnd(-40, 40)}px`;
          return;
        }
        ad.classList.add("hidden");
        if (ad.classList.contains("ad-side")) {
          // side ads leave for good; detach them once they have slid away
          $$("video", ad).forEach(v => v.pause());
          setTimeout(() => box.removeChild(ad), 700);
          return;
        }
        setTimeout(() => { ad.dataset.tries = "0"; ad.style.translate = ""; ad.classList.remove("hidden"); }, rnd(40000, 70000));
        return;
      }
      openQuick(ad.dataset.id || pick(products).id);
    });
    void els;
  }

  /* ---------- random glitches ---------- */
  function glitches() {
    if (reduced) return;
    const loop = () => {
      const pool = [...$$(".card"), ...$$(".section-head h2"), ...$$(".pile-item"), ...$$(".pile-word"), $(".logo"), $("#slogans")]
        .filter(el => { const r = el.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; });
      const el = pool.length && pick(pool);
      if (el) {
        el.classList.add("glitch-shift", "glitch");
        setTimeout(() => el.classList.remove("glitch-shift", "glitch"), 240);
      }
      setTimeout(loop, rnd(2200, 6000));
    };
    setTimeout(loop, 3000);
  }

  /* ---------- visitor info ---------- */
  function visitor() {
    const dl = $("#visitor-list");
    const t0 = Date.now();
    let tz = "?";
    try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { /* old browser */ }
    const platform = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || "?";
    const render = () => {
      const secs = Math.floor((Date.now() - t0) / 1000);
      const rows = [
        ["local time", new Date().toLocaleTimeString()],
        ["timezone", tz],
        ["language", navigator.language || "?"],
        ["platform", platform],
        ["screen", `${screen.width}×${screen.height} @${devicePixelRatio}x`],
        ["window", `${innerWidth}×${innerHeight}`],
        ["time on site", `${secs}s (too long)`],
        ["delivery ETA", "never"],
        ["status", secs % 7 === 0 ? "縺ゅ↑縺溘・縺薙％" : "being watched"],
      ];
      dl.innerHTML = rows.map(r => `<dt>${r[0]}</dt><dd>${esc(r[1])}</dd>`).join("");
    };
    render();
    setInterval(render, 1000);
  }

  /* ---------- reviews ---------- */
  function reviews() {
    const list = [
      ["★★★★★", "good product fast shipping A+++", "verified buyer"],
      ["★★★★★", "Very goood quality!!! will buy again", "Maria K."],
      ["★☆☆☆☆", "i did not receive my order", "john"],
      ["★★★★★", "動きがすごい", "名無し"],
      ["★★★★☆", "縺吶＃縺・ｼ√♀縺吶☆繧√〒縺・", "蜷咲┌縺・"],
      ["★★★★★", "test review please ignore", "admin"],
      ["★★★★★", "nice", "user8812"],
      ["★★★★★", "asdfghjkl", "asdf"],
      ["★★★★★", "{{ review.body }}", "{{ review.author }}"],
    ];
    $("#review-list").innerHTML = list.map(r => `<div class="review"><div class="stars">${r[0]}</div><p>${esc(r[1])}</p><div class="who">— ${esc(r[2])}</div></div>`).join("");
  }

  /* ---------- general trash ---------- */
  function trash() {
    // retro hit counter that only ever goes up by odd amounts
    const hc = $("#hit-counter");
    let hits = 137 + Math.floor(rnd(0, 40));
    const bump = () => { hits += Math.floor(rnd(1, 7)) * 2 + 1; hc.textContent = String(hits).padStart(6, "0"); };
    bump(); setInterval(bump, 4100);
    // a few random blocks keep their "debug" outlines from development
    const blocks = $$(".section-head, .about-card, .review, .card, .trust td");
    for (let k = 0; k < 4 && blocks.length; k++) pick(blocks).classList.add("debug");
    $(".nav-dup").addEventListener("click", e => { e.preventDefault(); location.hash = "#shop"; });
  }

  /* ---------- init ---------- */
  boot(); announce(); pile(); slogans(); grid(); lookbook(); layers(); linkToasts();
  ads(); socialProof(); glitches(); visitor(); reviews(); trash(); autoSmears();
})();
