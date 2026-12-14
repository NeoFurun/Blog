(function () {
  "use strict";

  const STORAGE_KEYS = {
    THEME: "shiguang_theme_v1",
    HAHA_BONUS: "shiguang_haha_counts_v1",
    HAHA_POPPED: "shiguang_haha_popped_v1",
    ICON_POSITIONS: "dylan_icon_positions_v1",
    WINDOW_LAYOUTS: "dylan_window_layouts_v1"
  };

  const WINDOW_BOUNDS = {
    MIN_WIDTH: 360,
    MIN_HEIGHT: 280,
    TASKBAR_HEIGHT: 38
  };

  const PAGE_SIZE = {
    HOME_STORIES: 3,
    HOME_MOMENTS: 4,
    STORIES: 4,
    MOMENTS: 5
  };

  const GISCUS_CONFIG = {
    repo: "NeoFurun/Blog",
    repoId: "R_kgDOWRTcyw",
    category: "General",
    categoryId: "DIC_kwDOWRTcy84DNcgP",
    lang: "zh-CN"
  };

  const FORUM_BOARDS = [
    { key: "general", label: "💬 综合吹水", term: "dylan-forum-general" },
    { key: "ideas", label: "💡 建站建议", term: "dylan-forum-ideas" },
    { key: "bugs", label: "🐛 捉虫反馈", term: "dylan-forum-bugs" }
  ];

  const APPS = {
    blog: { id: "blog", label: "Blog主页", icon: "📰", width: 920, height: 640 },
    stories: { id: "stories", label: "我的故事", icon: "📂", width: 780, height: 620 },
    moments: { id: "moments", label: "碎碎念.txt", icon: "📝", width: 680, height: 560 },
    tags: { id: "tags", label: "标签目录", icon: "🏷️", width: 760, height: 580 },
    forum: { id: "forum", label: "论坛.exe", icon: "💬", width: 760, height: 600 },
    about: { id: "about", label: "关于我.exe", icon: "ℹ️", width: 520, height: 320 }
  };

  const state = {
    data: null,
    remoteHaha: {},
    inFlightHaha: {},
    windows: {},
    windowOrder: [],
    activeWindowId: null,
    topZIndex: 60,
    windowLayouts: null
  };

  const els = {
    desktopShell: document.getElementById("desktop-shell"),
    windowsLayer: document.getElementById("windows-layer"),
    taskbarWindows: document.getElementById("taskbar-windows"),
    progressWrap: document.getElementById("reading-progress"),
    progressBar: document.getElementById("reading-progress-bar"),
    themeToggle: document.getElementById("theme-toggle"),
    startThemeBtn: document.getElementById("start-theme-btn"),
    startButton: document.getElementById("start-button"),
    startMenu: document.getElementById("start-menu"),
    trayClock: document.getElementById("tray-clock"),
    selectionBox: document.getElementById("desktop-selection-box"),
    contextMenu: document.getElementById("win98-context-menu"),
    coverAvatar: document.getElementById("cover-avatar"),
    coverName: document.getElementById("cover-name"),
    coverIntro: document.getElementById("cover-intro"),
    lightboxModal: document.getElementById("lightbox-modal"),
    lightboxImg: document.getElementById("lightbox-img"),
    lightboxCaption: document.getElementById("lightbox-caption")
  };

  function isMobileViewport() {
    return window.innerWidth <= 768;
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function readStorageJson(key, fallback) {
    try {
      const raw = window.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function writeStorageJson(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch (_) {
      // 忽略受限存储错误
    }
  }

  function getMergedStories() {
    return (state.data && state.data.stories) || [];
  }

  function getMergedMoments() {
    return (state.data && state.data.moments) || [];
  }

  function normalizeParagraphs(story) {
    if (Array.isArray(story.paragraphs)) {
      return story.paragraphs.filter(Boolean);
    }
    if (typeof story.paragraphs === "string") {
      return story.paragraphs.split(/\n\s*\n/).map(function (p) { return p.trim(); }).filter(Boolean);
    }
    return [];
  }

  function getStoryExcerpt(story) {
    if (story.excerpt && String(story.excerpt).trim()) {
      return String(story.excerpt).trim();
    }
    const first = normalizeParagraphs(story)[0] || "";
    const chars = Array.from(first);
    return chars.length > 72 ? chars.slice(0, 72).join("") + "……" : first;
  }

  function getHahaEndpoint() {
    const raw = state.data && state.data.site && state.data.site.hahaApiUrl;
    return String(raw || "").trim().replace(/\/+$/, "");
  }

  function getHahaCount(id, initialCount) {
    const endpoint = getHahaEndpoint();
    if (endpoint && Object.prototype.hasOwnProperty.call(state.remoteHaha, id)) {
      return Number(initialCount || 0) + Number(state.remoteHaha[id] || 0);
    }
    const bonusMap = readStorageJson(STORAGE_KEYS.HAHA_BONUS, {});
    return Number(initialCount || 0) + Number(bonusMap[id] || 0);
  }

  function isHahaPopped(id) {
    const poppedMap = readStorageJson(STORAGE_KEYS.HAHA_POPPED, {});
    return Boolean(poppedMap[id]);
  }

  function syncHahaButtonDom(id, count, popped) {
    document.querySelectorAll('[data-haha-id="' + CSS.escape(id) + '"]').forEach(function (btn) {
      const countEl = btn.querySelector(".haha-count");
      if (countEl) countEl.textContent = "(" + count + ")";
      const iconSpan = btn.querySelector('span[aria-hidden="true"]');
      if (iconSpan) iconSpan.textContent = popped ? "✓" : "😂";
      btn.classList.toggle("is-popped", popped);
      btn.setAttribute("aria-pressed", popped ? "true" : "false");
      btn.title = popped ? "再次点击可取消哈哈 +1" : "哈哈 +1";
    });
  }

  async function syncRemoteHahaCounts() {
    const endpoint = getHahaEndpoint();
    if (!endpoint || !state.data) return;

    const ids = [];
    getMergedStories().forEach(function (s, idx) {
      ids.push(s.id || ("story-" + idx));
    });
    getMergedMoments().forEach(function (m, idx) {
      ids.push(m.id || ("moment-" + idx));
    });
    if (!ids.length) return;

    try {
      const res = await fetch(endpoint + "/counts?ids=" + encodeURIComponent(ids.join(",")) + "&t=" + Date.now(), {
        cache: "no-store"
      });
      if (!res.ok) return;
      const payload = await res.json();
      if (!payload || !payload.counts) return;

      Object.keys(payload.counts).forEach(function (id) {
        state.remoteHaha[id] = Math.max(0, Number(payload.counts[id] || 0));
      });

      document.querySelectorAll("[data-haha-id]").forEach(function (btn) {
        const id = btn.getAttribute("data-haha-id");
        const base = Number(btn.getAttribute("data-haha-base") || 0);
        if (Object.prototype.hasOwnProperty.call(state.remoteHaha, id)) {
          const countEl = btn.querySelector(".haha-count");
          if (countEl) countEl.textContent = "(" + (base + state.remoteHaha[id]) + ")";
        }
      });
    } catch (_) {
      setActiveWindowStatus("⚠️ 云端计数暂不可达（当前仅本地显示）");
    }
  }

  function toggleHaha(id, initialCount) {
    const bonusMap = readStorageJson(STORAGE_KEYS.HAHA_BONUS, {});
    const poppedMap = readStorageJson(STORAGE_KEYS.HAHA_POPPED, {});
    const willPop = !Boolean(poppedMap[id]);
    const endpoint = getHahaEndpoint();

    if (willPop) {
      bonusMap[id] = 1;
      poppedMap[id] = true;
    } else {
      delete bonusMap[id];
      delete poppedMap[id];
    }
    writeStorageJson(STORAGE_KEYS.HAHA_BONUS, bonusMap);
    writeStorageJson(STORAGE_KEYS.HAHA_POPPED, poppedMap);

    let nextTotal;
    if (endpoint) {
      const prevRemote = Number(state.remoteHaha[id] || 0);
      const optimisticRemote = Math.max(0, prevRemote + (willPop ? 1 : -1));
      state.remoteHaha[id] = optimisticRemote;
      nextTotal = Number(initialCount || 0) + optimisticRemote;
    } else {
      nextTotal = Number(initialCount || 0) + Number(bonusMap[id] || 0);
    }

    return {
      count: nextTotal,
      popped: willPop
    };
  }

  async function pushRemoteHahaToggle(id, initialCount, delta) {
    const endpoint = getHahaEndpoint();
    if (!endpoint) return;
    state.inFlightHaha[id] = true;
    try {
      const res = await fetch(endpoint + "/toggle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: id, delta: delta })
      });
      if (!res.ok) {
        setActiveWindowStatus("⚠️ 云端计数写入失败（HTTP " + res.status + "）");
        return;
      }
      const payload = await res.json();
      if (payload && typeof payload.count === "number") {
        state.remoteHaha[id] = Math.max(0, payload.count);
        syncHahaButtonDom(id, Number(initialCount || 0) + state.remoteHaha[id], isHahaPopped(id));
        setActiveWindowStatus("✓ 已同步云端计数（" + state.remoteHaha[id] + "）");
      }
    } catch (_) {
      setActiveWindowStatus("⚠️ 无法连接云端计数（若为国内直连，workers.dev 可能被拦截）");
    } finally {
      delete state.inFlightHaha[id];
    }
  }

  function getGiscusTheme() {
    return document.documentElement.getAttribute("data-theme") === "night" ? "dark_dimmed" : "light";
  }

  function syncGiscusTheme() {
    const theme = getGiscusTheme();
    document.querySelectorAll("iframe.giscus-frame").forEach(function (frame) {
      if (frame.contentWindow) {
        frame.contentWindow.postMessage(
          { giscus: { setConfig: { theme: theme } } },
          "https://giscus.app"
        );
      }
    });
  }

  function mountGiscus(containerEl, term) {
    if (!containerEl) return;
    containerEl.innerHTML = "";

    const script = document.createElement("script");
    script.src = "https://giscus.app/client.js";
    script.async = true;
    script.crossOrigin = "anonymous";
    script.setAttribute("data-repo", GISCUS_CONFIG.repo);
    script.setAttribute("data-repo-id", GISCUS_CONFIG.repoId);
    script.setAttribute("data-category", GISCUS_CONFIG.category);
    script.setAttribute("data-category-id", GISCUS_CONFIG.categoryId);
    script.setAttribute("data-mapping", "specific");
    script.setAttribute("data-term", term);
    script.setAttribute("data-strict", "0");
    script.setAttribute("data-reactions-enabled", "1");
    script.setAttribute("data-emit-metadata", "0");
    script.setAttribute("data-input-position", "top");
    script.setAttribute("data-theme", getGiscusTheme());
    script.setAttribute("data-lang", GISCUS_CONFIG.lang);
    containerEl.appendChild(script);
  }

  function applyTheme(theme) {
    const nextTheme = theme === "night" ? "night" : "day";
    document.documentElement.setAttribute("data-theme", nextTheme);
    const iconEl = els.themeToggle.querySelector(".theme-icon");
    const labelEl = els.themeToggle.querySelector(".theme-label");
    if (nextTheme === "night") {
      iconEl.textContent = "🖥️";
      labelEl.textContent = "经典";
      if (els.startThemeBtn) els.startThemeBtn.textContent = "🖥️ 切换经典蓝绿桌面";
    } else {
      iconEl.textContent = "🌙";
      labelEl.textContent = "夜间";
      if (els.startThemeBtn) els.startThemeBtn.textContent = "🌙 切换夜间护眼桌面";
    }
    try {
      window.localStorage.setItem(STORAGE_KEYS.THEME, nextTheme);
    } catch (_) {
      // 忽略
    }
    syncGiscusTheme();
  }

  function toggleTheme() {
    const current = document.documentElement.getAttribute("data-theme");
    applyTheme(current === "night" ? "day" : "night");
  }

  function initTheme() {
    let saved = "day";
    try {
      saved = window.localStorage.getItem(STORAGE_KEYS.THEME) || "day";
    } catch (_) {
      saved = "day";
    }
    applyTheme(saved);
    els.themeToggle.addEventListener("click", toggleTheme);
    if (els.startThemeBtn) {
      els.startThemeBtn.addEventListener("click", function () {
        toggleTheme();
        closeStartMenu();
      });
    }
  }

  function updateClock() {
    if (!els.trayClock) return;
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    els.trayClock.textContent = hh + ":" + mm;
  }

  function closeStartMenu() {
    if (!els.startMenu || els.startMenu.hidden) return;
    els.startMenu.hidden = true;
    els.startButton.setAttribute("aria-expanded", "false");
  }

  function toggleStartMenu() {
    const willOpen = els.startMenu.hidden;
    els.startMenu.hidden = !willOpen;
    els.startButton.setAttribute("aria-expanded", willOpen ? "true" : "false");
  }

  function getAllTags() {
    const set = new Set((state.data && state.data.presetTags) || []);
    getMergedStories().forEach(function (s) {
      (s.tags || []).forEach(function (t) { set.add(t); });
    });
    getMergedMoments().forEach(function (m) {
      (m.tags || []).forEach(function (t) { set.add(t); });
    });
    return Array.from(set);
  }

  function renderTagChips(tags, options) {
    const opts = options || {};
    return (tags || []).map(function (tag) {
      if (opts.interactiveFilter) {
        const activeClass = opts.activeTag === tag ? " is-active" : "";
        return (
          '<button type="button" class="tag-chip' + activeClass + '" data-filter-tag="' + escapeHtml(tag) + '">' +
          "#" + escapeHtml(tag) +
          "</button>"
        );
      }
      return (
        '<a href="#/tags/' + encodeURIComponent(tag) + '" class="tag-chip">' +
        "#" + escapeHtml(tag) +
        "</a>"
      );
    }).join("");
  }

  function renderHahaButton(itemId, initialCount) {
    const count = getHahaCount(itemId, initialCount);
    const popped = isHahaPopped(itemId);
    const poppedClass = popped ? " is-popped" : "";
    const titleAttr = popped ? "再次点击可取消哈哈 +1" : "哈哈 +1";
    return (
      '<span class="haha-wrap">' +
      '<button type="button" class="win98-btn haha-btn mono' + poppedClass + '" data-haha-id="' + escapeHtml(itemId) + '" data-haha-base="' + Number(initialCount || 0) + '" aria-pressed="' + (popped ? "true" : "false") + '" title="' + titleAttr + '">' +
      '<span aria-hidden="true">' + (popped ? "✓" : "😂") + "</span>" +
      "<span>哈哈 +1</span>" +
      '<span class="haha-count">(' + count + ")</span>" +
      "</button>" +
      "</span>"
    );
  }

  function renderPolaroid(media) {
    if (!media || !media.src) return "";
    return (
      '<figure class="polaroid" data-lightbox-src="' + escapeHtml(media.src) + '" data-lightbox-alt="' + escapeHtml(media.alt || "") + '" data-lightbox-caption="' + escapeHtml(media.caption || "") + '" tabindex="0" role="button" aria-label="点击打开图片查看器：' + escapeHtml(media.caption || media.alt || "配图") + '">' +
      '<img src="' + escapeHtml(media.src) + '" alt="' + escapeHtml(media.alt || "") + '" class="polaroid-img" loading="lazy" />' +
      (media.caption ? '<figcaption class="polaroid-caption mono">' + escapeHtml(media.caption) + " · [点击放大]</figcaption>" : "") +
      "</figure>"
    );
  }

  function renderStoryCard(story, index) {
    const storyId = story.id || ("story-" + index);
    const code = "STORY_" + String(index + 1).padStart(2, "0") + ".TXT";
    return (
      '<article class="retro-card">' +
      '<div class="story-meta mono">' +
      '<span class="meta-pill">' + code + "</span>" +
      "<span>" + escapeHtml(story.date || "") + "</span>" +
      "<span>·</span>" +
      "<span>" + escapeHtml(story.readTime || "2 分钟阅读") + "</span>" +
      "</div>" +
      '<h3 class="story-title"><a href="#/story/' + encodeURIComponent(storyId) + '">' + escapeHtml(story.title) + "</a></h3>" +
      renderPolaroid(story.cover) +
      '<p class="story-excerpt">' + escapeHtml(getStoryExcerpt(story)) + "</p>" +
      '<div class="card-footer">' +
      '<div class="tag-list">' + renderTagChips(story.tags) + "</div>" +
      '<div class="action-row">' +
      renderHahaButton(storyId, story.initialHaha) +
      '<a href="#/story/' + encodeURIComponent(storyId) + '" class="win98-btn win98-btn--primary">打开故事 →</a>' +
      "</div>" +
      "</div>" +
      "</article>"
    );
  }

  function renderMomentCard(moment, index) {
    const momentId = moment.id || ("moment-" + (index || 0));
    return (
      '<article class="retro-card moment-item">' +
      '<div class="moment-date mono">🕒 ' + escapeHtml(moment.date) + "</div>" +
      '<p class="moment-text">' + escapeHtml(moment.content) + "</p>" +
      renderPolaroid(moment.photo) +
      '<div class="card-footer">' +
      '<div class="tag-list">' + renderTagChips(moment.tags) + "</div>" +
      '<div class="action-row">' +
      renderHahaButton(momentId, moment.initialHaha) +
      "</div>" +
      "</div>" +
      "</article>"
    );
  }

  function filterItemsByTag(items, tag) {
    if (!tag || tag === "全部") return items;
    return items.filter(function (item) {
      return (item.tags || []).includes(tag);
    });
  }

  function getPaginationPages(currentPage, totalPages) {
    if (totalPages <= 5) {
      const all = [];
      for (let i = 1; i <= totalPages; i += 1) all.push(i);
      return all;
    }

    const pages = new Set([1, totalPages, currentPage - 1, currentPage, currentPage + 1]);
    if (currentPage <= 2) {
      pages.add(2);
      pages.add(3);
    }
    if (currentPage >= totalPages - 1) {
      pages.add(totalPages - 2);
      pages.add(totalPages - 1);
    }

    const sorted = Array.from(pages)
      .filter(function (p) { return p >= 1 && p <= totalPages; })
      .sort(function (a, b) { return a - b; });

    const result = [];
    for (let idx = 0; idx < sorted.length; idx += 1) {
      const page = sorted[idx];
      if (idx > 0) {
        const prev = sorted[idx - 1];
        if (page - prev === 2) {
          result.push(prev + 1);
        } else if (page - prev > 2) {
          result.push("...");
        }
      }
      result.push(page);
    }
    return result;
  }

  function renderPaginationBar(baseHash, currentPage, totalPages, totalItems, unitLabel) {
    if (totalPages <= 1) return "";

    function pageHref(pageNum) {
      return pageNum <= 1 ? baseHash : baseHash + "/page/" + pageNum;
    }

    const prevHtml = currentPage > 1
      ? '<a href="' + pageHref(currentPage - 1) + '" class="win98-btn pagination-btn">◀ 上一页</a>'
      : '<span class="win98-btn pagination-btn is-disabled" aria-disabled="true">◀ 上一页</span>';

    const nextHtml = currentPage < totalPages
      ? '<a href="' + pageHref(currentPage + 1) + '" class="win98-btn pagination-btn">下一页 ▶</a>'
      : '<span class="win98-btn pagination-btn is-disabled" aria-disabled="true">下一页 ▶</span>';

    const numHtml = getPaginationPages(currentPage, totalPages).map(function (item) {
      if (item === "...") {
        return '<span class="pagination-ellipsis mono" aria-hidden="true">...</span>';
      }
      const activeClass = item === currentPage ? " is-active" : "";
      return (
        '<a href="' + pageHref(item) + '" class="win98-btn pagination-btn mono' + activeClass + '"' +
        (item === currentPage ? ' aria-current="page"' : "") +
        ">第 " + item + " 页</a>"
      );
    }).join("");

    return (
      '<nav class="retro-pagination" aria-label="分页导航">' +
      '<div class="pagination-controls">' + prevHtml + numHtml + nextHtml + "</div>" +
      '<div class="pagination-info mono">第 ' + currentPage + " / " + totalPages + " 页 · 共 " + totalItems + " " + unitLabel + "</div>" +
      "</nav>"
    );
  }

  function setWindowMeta(winState, title, address, statusMsg) {
    winState.titleEl.textContent = title;
    winState.addressEl.textContent = address;
    if (statusMsg) winState.statusEl.textContent = statusMsg;
  }

  function setActiveWindowStatus(msg) {
    const active = state.activeWindowId && state.windows[state.activeWindowId];
    if (active && active.statusEl) {
      active.statusEl.textContent = msg;
    }
  }

  function renderBlogIntoWindow(winState) {
    const site = state.data.site;
    const author = site.author;
    const allTags = getAllTags();
    const activeTag = winState.params.tag || "全部";
    const allMatchingStories = filterItemsByTag(getMergedStories(), activeTag);
    const allMatchingMoments = filterItemsByTag(getMergedMoments(), activeTag);

    const isUnfiltered = activeTag === "全部";
    const stories = isUnfiltered ? allMatchingStories.slice(0, PAGE_SIZE.HOME_STORIES) : allMatchingStories;
    const moments = isUnfiltered ? allMatchingMoments.slice(0, PAGE_SIZE.HOME_MOMENTS) : allMatchingMoments;

    setWindowMeta(
      winState,
      site.name + " - Blog 精选 [Retro OS 98]",
      "C:\\Dylan\\blog\\index.html",
      "就绪 · 共 " + allMatchingStories.length + " 篇故事，" + allMatchingMoments.length + " 条碎碎念"
    );

    const filterButtons =
      '<button type="button" class="tag-chip' + (activeTag === "全部" ? " is-active" : "") + '" data-filter-tag="全部">全部</button>' +
      renderTagChips(allTags, { interactiveFilter: true, activeTag: activeTag });

    const storiesMoreBar = isUnfiltered && allMatchingStories.length > stories.length
      ? '<div class="home-more-box">' +
        '<span class="mono">共 ' + allMatchingStories.length + " 篇长故事</span>" +
        '<a href="#/stories" class="win98-btn">翻看全部故事 →</a>' +
        "</div>"
      : "";

    const momentsMoreBar = isUnfiltered && allMatchingMoments.length > moments.length
      ? '<div class="home-more-box">' +
        '<span class="mono">共 ' + allMatchingMoments.length + " 条碎碎念</span>" +
        '<a href="#/moments" class="win98-btn">查看完整时间线 →</a>' +
        "</div>"
      : "";

    const storiesHtml = stories.length
      ? stories.map(function (s, idx) { return renderStoryCard(s, idx); }).join("") + storiesMoreBar
      : '<div class="empty-state">' + (isUnfiltered ? "暂无长故事。" : "该标签下暂无长故事，可点击“全部”重置筛选。") + "</div>";

    const momentsHtml = moments.length
      ? '<div class="moments-timeline">' + moments.map(renderMomentCard).join("") + "</div>" + momentsMoreBar
      : '<div class="empty-state">' + (isUnfiltered ? "暂无碎碎念。" : "该标签下暂无碎碎念。") + "</div>";

    const moodHtml = author.mood
      ? '<div class="mood-pill">' + escapeHtml(author.mood) + "</div>"
      : "";

    winState.bodyEl.innerHTML =
      '<div class="view-fade">' +
      '<section class="profile-banner" aria-label="博主名片">' +
      '<div class="profile-left">' +
      '<img src="' + escapeHtml(author.avatar) + '" alt="' + escapeHtml(author.name) + '" class="profile-avatar" width="68" height="68" />' +
      "<div>" +
      '<div class="profile-title-row">' +
      '<h1 class="profile-name">' + escapeHtml(site.name) + "</h1>" +
      '<span class="profile-motto">' + escapeHtml(site.subtitle) + "</span>" +
      "</div>" +
      '<p class="profile-bio">' + escapeHtml(author.bio) + "</p>" +
      "</div>" +
      "</div>" +
      moodHtml +
      "</section>" +

      '<section class="filter-bar" aria-label="标签即时筛选">' +
      '<span class="filter-label mono">🏷️ 标签筛选:</span>' +
      filterButtons +
      "</section>" +

      '<div class="home-grid">' +
      "<section>" +
      '<div class="section-head">' +
      '<h2 class="section-title">📂 精选长故事</h2>' +
      '<a href="#/stories" class="section-more mono">查看全部 (' + allMatchingStories.length + ") →</a>" +
      "</div>" +
      '<div class="card-stack">' + storiesHtml + "</div>" +
      "</section>" +

      "<section>" +
      '<div class="section-head">' +
      '<h2 class="section-title">📝 最新碎碎念</h2>' +
      '<a href="#/moments" class="section-more mono">查看全部 (' + allMatchingMoments.length + ") →</a>" +
      "</div>" +
      momentsHtml +
      "</section>" +
      "</div>" +
      "</div>";
  }

  function renderStoriesIntoWindow(winState) {
    const params = winState.params || {};
    if (params.mode === "detail" && params.storyId) {
      const stories = getMergedStories();
      const storyIndex = stories.findIndex(function (s, idx) {
        return (s.id || ("story-" + idx)) === params.storyId;
      });
      const story = storyIndex >= 0 ? stories[storyIndex] : null;

      if (!story) {
        setWindowMeta(winState, "错误 - 未找到故事", "C:\\Dylan\\stories\\404.txt", "找不到指定故事");
        winState.bodyEl.innerHTML =
          '<div class="view-fade story-detail-wrap">' +
          '<div class="back-row"><a href="#/stories" class="win98-btn">← 返回我的故事</a></div>' +
          '<div class="empty-state">找不到该故事文件，可能已被移动或删除。</div>' +
          "</div>";
        return;
      }

      const resolvedId = story.id || ("story-" + storyIndex);
      setWindowMeta(
        winState,
        story.title + " - 记事本阅读器",
        "C:\\Dylan\\stories\\" + resolvedId + ".txt",
        "正在阅读长故事"
      );

      const paragraphsHtml = normalizeParagraphs(story).map(function (p) {
        return "<p>" + escapeHtml(p) + "</p>";
      }).join("");

      const postscriptHtml = story.postscript
        ? '<aside class="postscript-box">' +
          '<div class="postscript-label mono">📌 后记 / 彩蛋便签</div>' +
          '<p class="postscript-text">' + escapeHtml(story.postscript) + "</p>" +
          "</aside>"
        : "";

      winState.bodyEl.innerHTML =
        '<div class="view-fade story-detail-wrap">' +
        '<div class="back-row"><a href="#/stories" class="win98-btn">← 返回我的故事</a></div>' +
        '<article class="story-article">' +
        '<div class="story-meta mono">' +
        '<span class="meta-pill">STORY_' + String(storyIndex + 1).padStart(2, "0") + ".TXT</span>" +
        "<span>" + escapeHtml(story.date || "") + "</span>" +
        "<span>·</span>" +
        "<span>" + escapeHtml(story.readTime || "2 分钟阅读") + "</span>" +
        "</div>" +
        '<h1 class="article-title">' + escapeHtml(story.title) + "</h1>" +
        renderPolaroid(story.cover) +
        '<div class="article-body">' + paragraphsHtml + "</div>" +
        postscriptHtml +
        '<div class="card-footer">' +
        '<div class="tag-list">' + renderTagChips(story.tags) + "</div>" +
        '<div class="action-row">' + renderHahaButton(resolvedId, story.initialHaha) + "</div>" +
        "</div>" +
        "</article>" +
        '<section class="giscus-section" aria-label="文章评论区">' +
        '<div class="giscus-head">' +
        '<h2 class="giscus-title">💬 评论区</h2>' +
        '<a href="https://github.com/' + GISCUS_CONFIG.repo + '/discussions" target="_blank" rel="noopener noreferrer" class="win98-btn">在 GitHub 查看 →</a>' +
        "</div>" +
        '<p class="giscus-note">登录 GitHub 账号即可留言互动。</p>' +
        '<div class="giscus-mount" data-giscus-mount></div>' +
        "</section>" +
        "</div>";

      mountGiscus(winState.bodyEl.querySelector("[data-giscus-mount]"), "story-" + resolvedId);
      return;
    }

    const stories = getMergedStories();
    const totalPages = Math.max(1, Math.ceil(stories.length / PAGE_SIZE.STORIES));
    const currentPage = Math.min(totalPages, Math.max(1, Number(params.page) || 1));
    const startIdx = (currentPage - 1) * PAGE_SIZE.STORIES;
    const pagedStories = stories.slice(startIdx, startIdx + PAGE_SIZE.STORIES);

    setWindowMeta(
      winState,
      "我的故事 - Dylan",
      "C:\\Dylan\\stories\\" + (currentPage > 1 ? "page_" + currentPage + "\\" : ""),
      "我的故事 · 第 " + currentPage + " / " + totalPages + " 页"
    );

    const cardsHtml = pagedStories.length
      ? '<div class="card-stack">' + pagedStories.map(function (s, idx) {
          return renderStoryCard(s, startIdx + idx);
        }).join("") + "</div>"
      : '<div class="empty-state">暂无长故事。</div>';

    winState.bodyEl.innerHTML =
      '<div class="view-fade">' +
      '<section class="page-header-box">' +
      '<h1 class="page-title">📂 我的故事</h1>' +
      "</section>" +
      cardsHtml +
      renderPaginationBar("#/stories", currentPage, totalPages, stories.length, "篇") +
      "</div>";
  }

  function renderMomentsIntoWindow(winState) {
    const moments = getMergedMoments();
    const totalPages = Math.max(1, Math.ceil(moments.length / PAGE_SIZE.MOMENTS));
    const currentPage = Math.min(totalPages, Math.max(1, Number(winState.params.page) || 1));
    const startIdx = (currentPage - 1) * PAGE_SIZE.MOMENTS;
    const pagedMoments = moments.slice(startIdx, startIdx + PAGE_SIZE.MOMENTS);

    setWindowMeta(
      winState,
      "碎碎念.txt - Dylan",
      "C:\\Dylan\\碎碎念.txt" + (currentPage > 1 ? " [Page " + currentPage + "]" : ""),
      "碎碎念.txt · 第 " + currentPage + " / " + totalPages + " 页"
    );

    const momentsListHtml = pagedMoments.length
      ? '<div class="moments-timeline">' + pagedMoments.map(function (m, idx) {
          return renderMomentCard(m, startIdx + idx);
        }).join("") + "</div>"
      : '<div class="empty-state">暂无碎碎念。</div>';

    winState.bodyEl.innerHTML =
      '<div class="view-fade">' +
      '<section class="page-header-box">' +
      '<h1 class="page-title">📝 碎碎念.txt</h1>' +
      "</section>" +
      momentsListHtml +
      renderPaginationBar("#/moments", currentPage, totalPages, moments.length, "条") +
      "</div>";
  }

  function renderTagsIntoWindow(winState) {
    const allTags = getAllTags();
    const activeTag = winState.params.tag || "全部";
    winState.params.tag = activeTag;

    const allStories = getMergedStories();
    const allMoments = getMergedMoments();
    const stories = filterItemsByTag(allStories, activeTag);
    const moments = filterItemsByTag(allMoments, activeTag);

    setWindowMeta(
      winState,
      "标签目录 - " + activeTag,
      "C:\\Dylan\\tags\\" + (activeTag === "全部" ? "" : activeTag),
      "标签筛选：" + activeTag + "（命中 " + (stories.length + moments.length) + " 项）"
    );

    const tagButtons =
      '<button type="button" class="tag-chip' + (activeTag === "全部" ? " is-active" : "") + '" data-tags-page-tag="全部">全部</button>' +
      allTags.map(function (tag) {
        const count =
          allStories.filter(function (s) { return (s.tags || []).includes(tag); }).length +
          allMoments.filter(function (m) { return (m.tags || []).includes(tag); }).length;
        const activeClass = activeTag === tag ? " is-active" : "";
        return (
          '<button type="button" class="tag-chip' + activeClass + '" data-tags-page-tag="' + escapeHtml(tag) + '">' +
          "#" + escapeHtml(tag) + " (" + count + ")" +
          "</button>"
        );
      }).join("");

    const storySection = stories.length
      ? '<section style="margin-bottom: 20px;">' +
        '<div class="section-head"><h2 class="section-title">📂 长故事 (' + stories.length + ")</h2></div>" +
        '<div class="card-stack">' + stories.map(renderStoryCard).join("") + "</div>" +
        "</section>"
      : "";

    const momentSection = moments.length
      ? "<section>" +
        '<div class="section-head"><h2 class="section-title">📝 碎碎念 (' + moments.length + ")</h2></div>" +
        '<div class="moments-timeline">' + moments.map(renderMomentCard).join("") + "</div>" +
        "</section>"
      : "";

    const emptyHtml = (!stories.length && !moments.length)
      ? '<div class="empty-state">当前标签目录下暂无内容，点击“全部”即可恢复浏览。</div>'
      : "";

    winState.bodyEl.innerHTML =
      '<div class="view-fade">' +
      '<section class="page-header-box">' +
      '<h1 class="page-title">🏷️ 标签目录</h1>' +
      "</section>" +
      '<section class="filter-bar">' + tagButtons + "</section>" +
      storySection +
      momentSection +
      emptyHtml +
      "</div>";
  }

  function renderForumIntoWindow(winState) {
    const boardKey = winState.params.board || "general";
    const activeBoard = FORUM_BOARDS.find(function (b) { return b.key === boardKey; }) || FORUM_BOARDS[0];
    winState.params.board = activeBoard.key;

    setWindowMeta(
      winState,
      "论坛.exe - " + activeBoard.label,
      "C:\\Dylan\\forum\\" + activeBoard.key + ".exe",
      "GitHub Discussions 论坛 · " + activeBoard.label
    );

    const tabsHtml = FORUM_BOARDS.map(function (b) {
      const href = b.key === "general" ? "#/forum" : "#/forum/" + b.key;
      const activeClass = b.key === activeBoard.key ? " is-active" : "";
      return '<a href="' + href + '" class="win98-btn' + activeClass + '">' + escapeHtml(b.label) + "</a>";
    }).join("");

    winState.bodyEl.innerHTML =
      '<div class="view-fade">' +
      '<section class="page-header-box">' +
      '<div class="giscus-head" style="margin-bottom:0;">' +
      '<h1 class="page-title">💬 论坛.exe</h1>' +
      '<a href="https://github.com/' + GISCUS_CONFIG.repo + '/discussions" target="_blank" rel="noopener noreferrer" class="win98-btn">打开 GitHub Discussions →</a>' +
      "</div>" +
      "</section>" +
      '<div class="forum-tabs" role="tablist" aria-label="论坛板块">' + tabsHtml + "</div>" +
      '<section class="giscus-section" style="margin-top:0;">' +
      '<p class="giscus-note">使用 GitHub 账号登录即可发帖、回复或点赞，所有讨论托管于 ' + escapeHtml(GISCUS_CONFIG.repo) + " Discussions。</p>" +
      '<div class="giscus-mount" data-giscus-mount></div>' +
      "</section>" +
      "</div>";

    mountGiscus(winState.bodyEl.querySelector("[data-giscus-mount]"), activeBoard.term);
  }

  function renderAboutIntoWindow(winState) {
    const site = state.data.site;
    const author = site.author;
    setWindowMeta(
      winState,
      "关于我.exe - " + author.name,
      "C:\\Dylan\\关于我.exe",
      author.name
    );

    const locationLine = author.location
      ? '<p class="mono" style="margin:0 0 6px; font-size:0.82rem; color:var(--text-muted);">' + escapeHtml(author.location) + "</p>"
      : "";

    winState.bodyEl.innerHTML =
      '<div class="view-fade about-article">' +
      '<div class="sys-prop-grid">' +
      '<img src="' + escapeHtml(author.avatar) + '" alt="' + escapeHtml(author.name) + '" width="88" height="88" style="border:2px solid var(--bevel-dark);" />' +
      "<div>" +
      '<h1 class="page-title">' + escapeHtml(author.name) + "</h1>" +
      locationLine +
      '<p style="margin:0 0 6px;">' + escapeHtml(site.description) + "</p>" +
      '<p style="margin:0; color:var(--text-muted);">' + escapeHtml(author.bio) + "</p>" +
      "</div>" +
      "</div>" +
      "</div>";
  }

  function renderWindowContent(winState) {
    if (!state.data || !winState) return;
    if (winState.id === "blog") {
      renderBlogIntoWindow(winState);
    } else if (winState.id === "stories") {
      renderStoriesIntoWindow(winState);
    } else if (winState.id === "moments") {
      renderMomentsIntoWindow(winState);
    } else if (winState.id === "tags") {
      renderTagsIntoWindow(winState);
    } else if (winState.id === "forum") {
      renderForumIntoWindow(winState);
    } else if (winState.id === "about") {
      renderAboutIntoWindow(winState);
    }
    syncWindowProgress(winState);
  }

  function getWindowLayoutsMap() {
    if (!state.windowLayouts) {
      state.windowLayouts = readStorageJson(STORAGE_KEYS.WINDOW_LAYOUTS, {});
    }
    return state.windowLayouts;
  }

  function clampWindowRect(rect) {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const minW = Math.min(WINDOW_BOUNDS.MIN_WIDTH, vw);
    const minH = Math.min(WINDOW_BOUNDS.MIN_HEIGHT, Math.max(200, vh - WINDOW_BOUNDS.TASKBAR_HEIGHT));
    const maxW = Math.max(minW, vw);
    const maxH = Math.max(minH, vh - WINDOW_BOUNDS.TASKBAR_HEIGHT);
    const width = Math.min(maxW, Math.max(minW, Math.round(rect.width)));
    const height = Math.min(maxH, Math.max(minH, Math.round(rect.height)));
    const maxLeft = Math.max(0, vw - 140);
    const maxTop = Math.max(0, vh - 78);
    const left = Math.min(maxLeft, Math.max(0, Math.round(rect.left)));
    const top = Math.min(maxTop, Math.max(0, Math.round(rect.top)));
    return { left: left, top: top, width: width, height: height };
  }

  function saveWindowLayout(winState) {
    if (!winState || !winState.rect || isMobileViewport()) return;
    const layouts = getWindowLayoutsMap();
    layouts[winState.id] = {
      left: Math.round(winState.rect.left),
      top: Math.round(winState.rect.top),
      width: Math.round(winState.rect.width),
      height: Math.round(winState.rect.height)
    };
    writeStorageJson(STORAGE_KEYS.WINDOW_LAYOUTS, layouts);
  }

  function computeInitialWindowRect(appId) {
    const saved = getWindowLayoutsMap()[appId];
    if (
      saved &&
      Number.isFinite(saved.left) &&
      Number.isFinite(saved.top) &&
      Number.isFinite(saved.width) &&
      Number.isFinite(saved.height)
    ) {
      return isMobileViewport() ? Object.assign({}, saved) : clampWindowRect(saved);
    }

    const app = APPS[appId] || APPS.blog;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const openCount = state.windowOrder.length;
    const maxW = Math.max(320, vw - 144);
    const maxH = Math.max(240, vh - 68);
    const width = Math.min(app.width, maxW);
    const height = Math.min(app.height, maxH);

    const cascadeX = (openCount % 5) * 28;
    const cascadeY = (openCount % 5) * 24;
    const rawLeft = 128 + cascadeX;
    const rawTop = 18 + cascadeY;
    const left = Math.max(108, Math.min(rawLeft, Math.max(108, vw - width - 14)));
    const top = Math.max(10, Math.min(rawTop, Math.max(10, vh - height - 46)));

    return { left: Math.round(left), top: Math.round(top), width: Math.round(width), height: Math.round(height) };
  }

  function applyWindowRect(winState) {
    if (!winState || !winState.el) return;
    if (winState.isMaximized) {
      winState.el.style.left = "";
      winState.el.style.top = "";
      winState.el.style.width = "";
      winState.el.style.height = "";
      return;
    }
    winState.el.style.left = winState.rect.left + "px";
    winState.el.style.top = winState.rect.top + "px";
    winState.el.style.width = winState.rect.width + "px";
    winState.el.style.height = winState.rect.height + "px";
  }

  function syncWindowProgress(winState) {
    if (!winState) return;
    const isStoryDetail = winState.id === "stories" && winState.params && winState.params.mode === "detail";
    if (!isStoryDetail) {
      if (winState.progressEl) {
        winState.progressEl.classList.remove("is-active");
        winState.progressBarEl.style.width = "0%";
      }
      return;
    }

    if (winState.progressEl) {
      winState.progressEl.classList.add("is-active");
      const body = winState.bodyEl;
      const maxScroll = body.scrollHeight - body.clientHeight;
      const pct = maxScroll <= 0 ? 100 : Math.min(100, Math.max(0, (body.scrollTop / maxScroll) * 100));
      winState.progressBarEl.style.width = pct.toFixed(1) + "%";
    }
  }

  function updateGlobalMobileProgress() {
    const isCover = document.body.classList.contains("is-cover-route");
    const activeWin = state.activeWindowId && state.windows[state.activeWindowId];
    const isMobileStoryDetail =
      isMobileViewport() &&
      !isCover &&
      activeWin &&
      !activeWin.isMinimized &&
      activeWin.id === "stories" &&
      activeWin.params &&
      activeWin.params.mode === "detail";

    if (!isMobileStoryDetail) {
      els.progressWrap.classList.remove("is-active");
      els.progressBar.style.width = "0%";
      return;
    }

    els.progressWrap.classList.add("is-active");
    const doc = document.documentElement;
    const scrollTop = window.scrollY || doc.scrollTop || 0;
    const maxScroll = doc.scrollHeight - window.innerHeight;
    const pct = maxScroll <= 0 ? 100 : Math.min(100, Math.max(0, (scrollTop / maxScroll) * 100));
    els.progressBar.style.width = pct.toFixed(1) + "%";
  }

  function renderTaskbarTabs() {
    if (!els.taskbarWindows) return;
    els.taskbarWindows.innerHTML = state.windowOrder.map(function (appId) {
      const win = state.windows[appId];
      if (!win) return "";
      const app = APPS[appId] || APPS.blog;
      const isActive = appId === state.activeWindowId && !win.isMinimized;
      const label = win.titleEl ? win.titleEl.textContent : app.label;
      return (
        '<button type="button" class="taskbar-tab' + (isActive ? " is-active" : "") + '" data-taskbar-app="' + escapeHtml(appId) + '" aria-pressed="' + (isActive ? "true" : "false") + '" title="' + escapeHtml(label) + '">' +
        '<span aria-hidden="true">' + app.icon + "</span>" +
        '<span class="taskbar-tab-label">' + escapeHtml(label) + "</span>" +
        "</button>"
      );
    }).join("");
  }

  function syncDesktopWindowFocus() {
    let topId = null;
    let topZ = -1;
    state.windowOrder.forEach(function (appId) {
      const win = state.windows[appId];
      if (!win || win.isMinimized) return;
      if (win.zIndex >= topZ) {
        topZ = win.zIndex;
        topId = appId;
      }
    });
    state.activeWindowId = topId;

    state.windowOrder.forEach(function (appId) {
      const win = state.windows[appId];
      if (!win) return;
      const isActive = appId === topId && !win.isMinimized;
      win.el.classList.toggle("is-window-active", isActive);
      win.el.classList.toggle("is-minimized", win.isMinimized);
      win.el.classList.toggle("is-maximized", win.isMaximized);
      win.el.style.zIndex = String(win.zIndex);
      if (win.btnMaximize) {
        win.btnMaximize.textContent = win.isMaximized ? "❐" : "□";
        win.btnMaximize.title = win.isMaximized ? "向下还原窗口" : "最大化窗口";
        win.btnMaximize.setAttribute("aria-pressed", win.isMaximized ? "true" : "false");
      }
      applyWindowRect(win);
    });

    document.querySelectorAll(".desktop-icon[data-route]").forEach(function (iconEl) {
      const route = iconEl.getAttribute("data-route");
      iconEl.classList.toggle("is-active", route === topId);
    });

    renderTaskbarTabs();
    updateGlobalMobileProgress();
  }

  function focusWindow(appId) {
    const win = state.windows[appId];
    if (!win) return;
    win.isMinimized = false;
    state.topZIndex += 1;
    win.zIndex = state.topZIndex;
    syncDesktopWindowFocus();
    if (isMobileViewport()) {
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  }

  function minimizeWindow(appId) {
    const win = state.windows[appId];
    if (!win) return;
    win.isMinimized = true;
    syncDesktopWindowFocus();
  }

  function toggleMaximizeWindow(appId) {
    const win = state.windows[appId];
    if (!win) return;
    win.isMinimized = false;
    win.isMaximized = !win.isMaximized;
    state.topZIndex += 1;
    win.zIndex = state.topZIndex;
    syncDesktopWindowFocus();
  }

  function closeWindow(appId) {
    const win = state.windows[appId];
    if (!win) return;
    saveWindowLayout(win);
    if (win.el && win.el.parentNode) {
      win.el.parentNode.removeChild(win.el);
    }
    delete state.windows[appId];
    state.windowOrder = state.windowOrder.filter(function (id) { return id !== appId; });
    syncDesktopWindowFocus();
  }

  function createWindowElement(appId) {
    const app = APPS[appId] || APPS.blog;
    const section = document.createElement("section");
    section.className = "win98-window os-window";
    section.setAttribute("data-app-id", appId);
    section.setAttribute("aria-label", app.label);

    section.innerHTML =
      '<div class="win98-titlebar">' +
      '<div class="win98-title-left">' +
      '<img src="./assets/images/favicon.svg" alt="" class="win98-title-icon" width="16" height="16" />' +
      '<span class="win98-title-text">' + escapeHtml(app.label) + "</span>" +
      "</div>" +
      '<div class="win98-title-controls">' +
      '<button type="button" class="win98-ctrl-btn btn-win-minimize" title="最小化到任务栏" aria-label="最小化窗口">_</button>' +
      '<button type="button" class="win98-ctrl-btn btn-win-maximize" title="最大化窗口" aria-label="最大化或还原窗口" aria-pressed="false">□</button>' +
      '<button type="button" class="win98-ctrl-btn win98-ctrl-close btn-win-close" title="关闭窗口" aria-label="关闭窗口">×</button>' +
      "</div>" +
      "</div>" +
      '<div class="win98-menubar" role="navigation" aria-label="窗口菜单">' +
      '<a href="#/blog" class="menu-item' + (appId === "blog" ? " is-active" : "") + '"><u>B</u>log(B)</a>' +
      '<a href="#/stories" class="menu-item' + (appId === "stories" ? " is-active" : "") + '">长<u>故</u>事(S)</a>' +
      '<a href="#/moments" class="menu-item' + (appId === "moments" ? " is-active" : "") + '"><u>碎</u>碎念(M)</a>' +
      '<a href="#/tags" class="menu-item' + (appId === "tags" ? " is-active" : "") + '"><u>标</u>签(T)</a>' +
      '<a href="#/forum" class="menu-item' + (appId === "forum" ? " is-active" : "") + '"><u>论</u>坛(F)</a>' +
      '<a href="#/about" class="menu-item' + (appId === "about" ? " is-active" : "") + '"><u>关</u>于(A)</a>' +
      '<a href="#/" class="menu-item"><u>封</u>面(H)</a>' +
      "</div>" +
      '<div class="win98-addressbar">' +
      '<span class="address-label">地址(<u>D</u>)</span>' +
      '<div class="address-input mono">C:\\Dylan\\</div>' +
      '<a href="#/blog" class="win98-btn address-go-btn">Blog 主页</a>' +
      "</div>" +
      '<div class="window-reading-progress" aria-hidden="true">' +
      '<div class="window-reading-progress-bar"></div>' +
      "</div>" +
      '<div class="win98-body" tabindex="-1"></div>' +
      '<footer class="win98-statusbar">' +
      '<div class="status-cell status-cell--main">就绪</div>' +
      '<div class="status-cell">Dylan</div>' +
      '<div class="status-cell">Retro OS 98</div>' +
      "</footer>" +
      '<div class="win-resize-handle win-resize-n" data-resize-dir="n" aria-hidden="true"></div>' +
      '<div class="win-resize-handle win-resize-s" data-resize-dir="s" aria-hidden="true"></div>' +
      '<div class="win-resize-handle win-resize-w" data-resize-dir="w" aria-hidden="true"></div>' +
      '<div class="win-resize-handle win-resize-e" data-resize-dir="e" aria-hidden="true"></div>' +
      '<div class="win-resize-handle win-resize-nw" data-resize-dir="nw" aria-hidden="true"></div>' +
      '<div class="win-resize-handle win-resize-ne" data-resize-dir="ne" aria-hidden="true"></div>' +
      '<div class="win-resize-handle win-resize-sw" data-resize-dir="sw" aria-hidden="true"></div>' +
      '<div class="win-resize-handle win-resize-se" data-resize-dir="se" title="拖拽缩放窗口大小" aria-hidden="true"></div>';

    const winState = {
      id: appId,
      el: section,
      titlebarEl: section.querySelector(".win98-titlebar"),
      titleEl: section.querySelector(".win98-title-text"),
      addressEl: section.querySelector(".address-input"),
      statusEl: section.querySelector(".status-cell--main"),
      progressEl: section.querySelector(".window-reading-progress"),
      progressBarEl: section.querySelector(".window-reading-progress-bar"),
      bodyEl: section.querySelector(".win98-body"),
      btnMinimize: section.querySelector(".btn-win-minimize"),
      btnMaximize: section.querySelector(".btn-win-maximize"),
      btnClose: section.querySelector(".btn-win-close"),
      isMinimized: false,
      isMaximized: false,
      zIndex: ++state.topZIndex,
      rect: computeInitialWindowRect(appId),
      params: {}
    };

    section.addEventListener("mousedown", function () {
      if (state.activeWindowId !== appId) {
        focusWindow(appId);
      }
    });

    winState.btnMinimize.addEventListener("click", function (e) {
      e.stopPropagation();
      minimizeWindow(appId);
    });

    winState.btnMaximize.addEventListener("click", function (e) {
      e.stopPropagation();
      toggleMaximizeWindow(appId);
    });

    winState.btnClose.addEventListener("click", function (e) {
      e.stopPropagation();
      closeWindow(appId);
    });

    winState.titlebarEl.addEventListener("dblclick", function (e) {
      if (e.target.closest(".win98-title-controls")) return;
      toggleMaximizeWindow(appId);
    });

    // 标题栏拖动（桌面端非最大化状态）
    winState.titlebarEl.addEventListener("mousedown", function (e) {
      if (e.button !== 0 || isMobileViewport() || winState.isMaximized) return;
      if (e.target.closest(".win98-title-controls")) return;

      e.preventDefault();
      focusWindow(appId);

      const startX = e.clientX;
      const startY = e.clientY;
      const startLeft = winState.rect.left;
      const startTop = winState.rect.top;
      document.body.classList.add("is-dragging-window");

      function onDragMove(moveEvent) {
        const dx = moveEvent.clientX - startX;
        const dy = moveEvent.clientY - startY;
        const maxLeft = Math.max(0, window.innerWidth - 140);
        const maxTop = Math.max(0, window.innerHeight - 78);
        winState.rect.left = Math.min(maxLeft, Math.max(0, Math.round(startLeft + dx)));
        winState.rect.top = Math.min(maxTop, Math.max(0, Math.round(startTop + dy)));
        applyWindowRect(winState);
      }

      function onDragUp() {
        document.body.classList.remove("is-dragging-window");
        document.removeEventListener("mousemove", onDragMove);
        document.removeEventListener("mouseup", onDragUp);
        saveWindowLayout(winState);
      }

      document.addEventListener("mousemove", onDragMove);
      document.addEventListener("mouseup", onDragUp);
    });

    // 八向边缘及右下角缩放（桌面端非最大化状态）
    section.querySelectorAll(".win-resize-handle").forEach(function (handle) {
      handle.addEventListener("mousedown", function (e) {
        if (e.button !== 0 || isMobileViewport() || winState.isMaximized) return;
        e.preventDefault();
        e.stopPropagation();
        focusWindow(appId);

        const dir = handle.getAttribute("data-resize-dir") || "";
        const startX = e.clientX;
        const startY = e.clientY;
        const startRect = {
          left: winState.rect.left,
          top: winState.rect.top,
          width: winState.rect.width,
          height: winState.rect.height
        };
        const MIN_W = WINDOW_BOUNDS.MIN_WIDTH;
        const MIN_H = WINDOW_BOUNDS.MIN_HEIGHT;
        const maxDesktopW = window.innerWidth;
        const maxDesktopH = Math.max(MIN_H, window.innerHeight - WINDOW_BOUNDS.TASKBAR_HEIGHT);
        document.body.classList.add("is-dragging-window");

        function onResizeMove(moveEvent) {
          const dx = moveEvent.clientX - startX;
          const dy = moveEvent.clientY - startY;
          let nextLeft = startRect.left;
          let nextTop = startRect.top;
          let nextW = startRect.width;
          let nextH = startRect.height;

          if (dir.indexOf("e") !== -1) {
            const maxW = Math.max(MIN_W, maxDesktopW - startRect.left);
            nextW = Math.min(maxW, Math.max(MIN_W, Math.round(startRect.width + dx)));
          }
          if (dir.indexOf("w") !== -1) {
            const rightEdge = startRect.left + startRect.width;
            const maxLeft = rightEdge - MIN_W;
            nextLeft = Math.min(maxLeft, Math.max(0, Math.round(startRect.left + dx)));
            nextW = rightEdge - nextLeft;
          }
          if (dir.indexOf("s") !== -1) {
            const maxH = Math.max(MIN_H, maxDesktopH - startRect.top);
            nextH = Math.min(maxH, Math.max(MIN_H, Math.round(startRect.height + dy)));
          }
          if (dir.indexOf("n") !== -1) {
            const bottomEdge = startRect.top + startRect.height;
            const maxTop = bottomEdge - MIN_H;
            nextTop = Math.min(maxTop, Math.max(0, Math.round(startRect.top + dy)));
            nextH = bottomEdge - nextTop;
          }

          winState.rect.left = nextLeft;
          winState.rect.top = nextTop;
          winState.rect.width = nextW;
          winState.rect.height = nextH;
          applyWindowRect(winState);
          syncWindowProgress(winState);
        }

        function onResizeUp() {
          document.body.classList.remove("is-dragging-window");
          document.removeEventListener("mousemove", onResizeMove);
          document.removeEventListener("mouseup", onResizeUp);
          saveWindowLayout(winState);
        }

        document.addEventListener("mousemove", onResizeMove);
        document.addEventListener("mouseup", onResizeUp);
      });
    });

    winState.bodyEl.addEventListener("scroll", function () {
      syncWindowProgress(winState);
    }, { passive: true });

    bindWindowBodyInteractions(winState);
    return winState;
  }

  function openAppWindow(appId, params, options) {
    const opts = options || {};
    enterDesktopMode();
    if (!APPS[appId]) appId = "blog";

    let win = state.windows[appId];
    const isNew = !win;
    let shouldRender = isNew;

    if (isNew) {
      win = createWindowElement(appId);
      state.windows[appId] = win;
      state.windowOrder.push(appId);
      els.windowsLayer.appendChild(win.el);
    }

    if (params && Object.keys(params).length > 0) {
      const prevJson = JSON.stringify(win.params || {});
      const nextJson = JSON.stringify(params);
      if (prevJson !== nextJson) {
        win.params = Object.assign({}, params);
        shouldRender = true;
      }
    } else if (isNew) {
      win.params = getDefaultParams(appId);
      shouldRender = true;
    }

    if (opts.forceRender) {
      shouldRender = true;
    }

    if (shouldRender && state.data) {
      renderWindowContent(win);
      win.bodyEl.scrollTop = 0;
      syncWindowProgress(win);
      syncRemoteHahaCounts();
    }

    focusWindow(appId);
    renderTaskbarTabs();
    return win;
  }

  function getDefaultParams(appId) {
    if (appId === "blog") return { tag: "全部" };
    if (appId === "stories") return { mode: "list", page: 1, storyId: null };
    if (appId === "moments") return { page: 1 };
    if (appId === "tags") return { tag: "全部" };
    if (appId === "forum") return { board: "general" };
    return {};
  }

  function navigateHashTarget(rawHash) {
    const clean = String(rawHash || "#/").replace(/^#/, "");
    if (clean === "" || clean === "/") {
      updateActiveCoverState();
      return;
    }

    enterDesktopMode();

    if (clean === "/blog") {
      openAppWindow("blog");
    } else if (clean === "/stories" || clean.startsWith("/stories/page/")) {
      const pageNum = clean.startsWith("/stories/page/") ? parseInt(clean.slice("/stories/page/".length), 10) : 1;
      openAppWindow("stories", { mode: "list", page: pageNum || 1, storyId: null });
    } else if (clean.startsWith("/story/")) {
      const storyId = decodeURIComponent(clean.slice("/story/".length));
      openAppWindow("stories", { mode: "detail", storyId: storyId, page: 1 });
    } else if (clean === "/moments" || clean.startsWith("/moments/page/")) {
      const pageNum = clean.startsWith("/moments/page/") ? parseInt(clean.slice("/moments/page/".length), 10) : 1;
      openAppWindow("moments", { page: pageNum || 1 });
    } else if (clean === "/tags" || clean.startsWith("/tags/")) {
      const tag = clean.startsWith("/tags/") ? decodeURIComponent(clean.slice("/tags/".length)) : "全部";
      openAppWindow("tags", { tag: tag || "全部" });
    } else if (clean === "/forum" || clean.startsWith("/forum/")) {
      const boardKey = clean.startsWith("/forum/") ? clean.slice("/forum/".length) : "general";
      openAppWindow("forum", { board: boardKey || "general" });
    } else if (clean === "/about") {
      openAppWindow("about");
    } else {
      updateActiveCoverState();
      return;
    }

    if (window.location.hash !== rawHash) {
      try {
        window.history.replaceState(null, "", rawHash);
      } catch (_) {
        // 忽略
      }
    }
  }

  function updateActiveCoverState() {
    renderCoverPage();
    if (window.location.hash !== "#/" && window.location.hash !== "") {
      try {
        window.history.replaceState(null, "", "#/");
      } catch (_) {
        // 忽略
      }
    }
  }

  function renderCoverPage() {
    closeStartMenu();
    closeContextMenu();
    document.body.classList.add("is-cover-route");
    if (state.data && state.data.site) {
      const site = state.data.site;
      const author = site.author || {};
      if (els.coverAvatar && author.avatar) {
        els.coverAvatar.src = author.avatar;
        els.coverAvatar.alt = author.name || site.name;
      }
      if (els.coverName) {
        els.coverName.textContent = site.name || "Dylan";
      }
      if (els.coverIntro) {
        els.coverIntro.textContent = author.bio || site.subtitle || "";
      }
    }
    updateGlobalMobileProgress();
  }

  function enterDesktopMode() {
    const wasCover = document.body.classList.contains("is-cover-route");
    document.body.classList.remove("is-cover-route");
    if (wasCover) {
      applySavedIconPositions();
    }
  }

  function renderRoute() {
    if (!state.data) return;
    closeStartMenu();

    const rawHash = window.location.hash || "#/";
    const clean = rawHash.replace(/^#/, "");

    if (clean === "" || clean === "/") {
      renderCoverPage();
      window.scrollTo({ top: 0, behavior: "instant" });
      return;
    }

    navigateHashTarget(rawHash);
    if (isMobileViewport()) {
      window.scrollTo({ top: 0, behavior: "instant" });
    }
    syncRemoteHahaCounts();
  }

  function bindWindowBodyInteractions(winState) {
    winState.el.addEventListener("click", function (e) {
      const link = e.target.closest("a[href^='#/']");
      if (link && !link.hasAttribute("target")) {
        e.preventDefault();
        navigateHashTarget(link.getAttribute("href"));
        return;
      }

      const homeFilterBtn = e.target.closest("[data-filter-tag]");
      if (homeFilterBtn && winState.id === "blog") {
        winState.params.tag = homeFilterBtn.getAttribute("data-filter-tag") || "全部";
        renderBlogIntoWindow(winState);
        return;
      }

      const tagsPageBtn = e.target.closest("[data-tags-page-tag]");
      if (tagsPageBtn && winState.id === "tags") {
        const nextTag = tagsPageBtn.getAttribute("data-tags-page-tag") || "全部";
        winState.params.tag = nextTag;
        renderTagsIntoWindow(winState);
        const targetHash = nextTag === "全部" ? "#/tags" : "#/tags/" + encodeURIComponent(nextTag);
        try {
          window.history.replaceState(null, "", targetHash);
        } catch (_) {
          // 忽略
        }
        return;
      }

      const hahaBtn = e.target.closest("[data-haha-id]");
      if (hahaBtn) {
        const id = hahaBtn.getAttribute("data-haha-id");
        if (state.inFlightHaha[id]) return;
        const base = Number(hahaBtn.getAttribute("data-haha-base") || 0);
        const result = toggleHaha(id, base);
        syncHahaButtonDom(id, result.count, result.popped);
        if (result.popped) {
          spawnHahaFloat(hahaBtn);
        }
        pushRemoteHahaToggle(id, base, result.popped ? 1 : -1);
        return;
      }

      const polaroid = e.target.closest("[data-lightbox-src]");
      if (polaroid) {
        openLightbox(
          polaroid.getAttribute("data-lightbox-src"),
          polaroid.getAttribute("data-lightbox-alt"),
          polaroid.getAttribute("data-lightbox-caption")
        );
      }
    });

    winState.el.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") {
        const polaroid = e.target.closest("[data-lightbox-src]");
        if (polaroid) {
          e.preventDefault();
          openLightbox(
            polaroid.getAttribute("data-lightbox-src"),
            polaroid.getAttribute("data-lightbox-alt"),
            polaroid.getAttribute("data-lightbox-caption")
          );
        }
      }
    });
  }

  function openLightbox(src, alt, caption) {
    els.lightboxImg.src = src;
    els.lightboxImg.alt = alt || "";
    els.lightboxCaption.textContent = caption || alt || "";
    els.lightboxModal.hidden = false;
    document.body.style.overflow = "hidden";
  }

  function closeLightbox() {
    if (els.lightboxModal.hidden) return;
    els.lightboxModal.hidden = true;
    els.lightboxImg.src = "";
    document.body.style.overflow = "";
  }

  function spawnHahaFloat(btn) {
    const wrap = btn.closest(".haha-wrap");
    if (!wrap) return;
    const floater = document.createElement("span");
    floater.className = "haha-float mono";
    floater.textContent = "+1 😂";
    wrap.appendChild(floater);
    window.setTimeout(function () {
      floater.remove();
    }, 900);
  }

  function getDesktopIcons() {
    return Array.from(document.querySelectorAll(".desktop-icon"));
  }

  function applySavedIconPositions() {
    if (isMobileViewport()) return;
    const posMap = readStorageJson(STORAGE_KEYS.ICON_POSITIONS, {});
    const keys = Object.keys(posMap);
    if (!keys.length) return;
    getDesktopIcons().forEach(function (icon) {
      const route = icon.getAttribute("data-route");
      const pos = posMap[route];
      if (pos && typeof pos.left === "number" && typeof pos.top === "number") {
        icon.classList.add("is-custom-pos");
        icon.style.left = pos.left + "px";
        icon.style.top = pos.top + "px";
      }
    });
  }

  function resetAllIconPositions() {
    try {
      window.localStorage.removeItem(STORAGE_KEYS.ICON_POSITIONS);
    } catch (_) {
      // 忽略
    }
    getDesktopIcons().forEach(function (icon) {
      icon.classList.remove("is-custom-pos", "is-dragging", "is-selected");
      icon.style.left = "";
      icon.style.top = "";
    });
    setActiveWindowStatus("已重新排列桌面图标");
  }

  function resetSingleIconPosition(route) {
    const posMap = readStorageJson(STORAGE_KEYS.ICON_POSITIONS, {});
    delete posMap[route];
    if (!Object.keys(posMap).length) {
      resetAllIconPositions();
      return;
    }
    const icons = getDesktopIcons();
    const target = icons.find(function (ic) { return ic.getAttribute("data-route") === route; });
    const index = icons.indexOf(target);
    if (target) {
      const shellRect = els.desktopShell ? els.desktopShell.getBoundingClientRect() : { left: 0 };
      const defaultLeft = Math.max(12, Math.round(shellRect.left + 16));
      const defaultTop = 16 + Math.max(0, index) * 84;
      posMap[route] = { left: defaultLeft, top: defaultTop };
      target.classList.add("is-custom-pos");
      target.style.left = defaultLeft + "px";
      target.style.top = defaultTop + "px";
      writeStorageJson(STORAGE_KEYS.ICON_POSITIONS, posMap);
    }
    setActiveWindowStatus("已重置图标位置");
  }

  function closeContextMenu() {
    if (!els.contextMenu || els.contextMenu.hidden) return;
    els.contextMenu.hidden = true;
    els.contextMenu.innerHTML = "";
  }

  function triggerDesktopIconBlink() {
    const iconsWrap = document.querySelector(".desktop-icons");
    if (!iconsWrap) return;
    iconsWrap.classList.remove("is-desktop-refreshing");
    void iconsWrap.offsetWidth;
    iconsWrap.classList.add("is-desktop-refreshing");
    window.setTimeout(function () {
      iconsWrap.classList.remove("is-desktop-refreshing");
    }, 240);
  }

  async function refreshDesktopData() {
    triggerDesktopIconBlink();
    try {
      const response = await fetch("./data/content.json?t=" + Date.now(), { cache: "no-store" });
      if (response.ok) {
        state.data = await response.json();
        state.windowOrder.forEach(function (appId) {
          const win = state.windows[appId];
          if (win) renderWindowContent(win);
        });
        syncRemoteHahaCounts();
        setActiveWindowStatus("桌面已刷新");
      }
    } catch (_) {
      state.windowOrder.forEach(function (appId) {
        const win = state.windows[appId];
        if (win) renderWindowContent(win);
      });
    }
  }

  function openContextMenu(clientX, clientY, items) {
    if (!els.contextMenu) return;
    closeStartMenu();

    els.contextMenu.innerHTML = items.map(function (item, idx) {
      if (item.divider) {
        return '<div class="context-divider"></div>';
      }
      return (
        '<button type="button" class="context-item" role="menuitem" data-ctx-index="' + idx + '">' +
        escapeHtml(item.label) +
        "</button>"
      );
    }).join("");

    els.contextMenu.hidden = false;
    const menuRect = els.contextMenu.getBoundingClientRect();
    const maxX = Math.max(6, window.innerWidth - menuRect.width - 8);
    const maxY = Math.max(6, window.innerHeight - menuRect.height - 44);
    els.contextMenu.style.left = Math.min(clientX, maxX) + "px";
    els.contextMenu.style.top = Math.min(clientY, maxY) + "px";

    els.contextMenu.onclick = function (e) {
      const btn = e.target.closest("[data-ctx-index]");
      if (!btn) return;
      const idx = Number(btn.getAttribute("data-ctx-index"));
      const action = items[idx] && items[idx].action;
      closeContextMenu();
      if (typeof action === "function") action();
    };
  }

  function initDesktopDragAndSelect() {
    let suppressNextClick = false;

    document.addEventListener("dragstart", function (e) {
      if (e.target.closest(".desktop-icon")) {
        e.preventDefault();
      }
    });

    getDesktopIcons().forEach(function (icon) {
      icon.addEventListener("mousedown", function (e) {
        if (e.button !== 0 || isMobileViewport()) return;

        const startX = e.clientX;
        const startY = e.clientY;
        const rect = icon.getBoundingClientRect();
        const offsetX = startX - rect.left;
        const offsetY = startY - rect.top;
        let hasDragged = false;

        function onMouseMove(moveEvent) {
          const dx = moveEvent.clientX - startX;
          const dy = moveEvent.clientY - startY;
          if (!hasDragged && Math.hypot(dx, dy) < 6) return;

          if (!hasDragged) {
            hasDragged = true;
            suppressNextClick = true;
            const posMap = readStorageJson(STORAGE_KEYS.ICON_POSITIONS, {});
            const snapshots = [];
            getDesktopIcons().forEach(function (other) {
              if (!other.classList.contains("is-custom-pos")) {
                const r = other.getBoundingClientRect();
                snapshots.push({
                  el: other,
                  routeKey: other.getAttribute("data-route"),
                  left: Math.round(r.left),
                  top: Math.round(r.top)
                });
              }
            });
            snapshots.forEach(function (snap) {
              posMap[snap.routeKey] = { left: snap.left, top: snap.top };
              snap.el.classList.add("is-custom-pos");
              snap.el.style.left = snap.left + "px";
              snap.el.style.top = snap.top + "px";
            });
            writeStorageJson(STORAGE_KEYS.ICON_POSITIONS, posMap);
            icon.classList.add("is-dragging");
          }

          const maxLeft = Math.max(6, window.innerWidth - 96);
          const maxTop = Math.max(6, window.innerHeight - 110);
          const nextLeft = Math.min(maxLeft, Math.max(6, Math.round(moveEvent.clientX - offsetX)));
          const nextTop = Math.min(maxTop, Math.max(6, Math.round(moveEvent.clientY - offsetY)));
          icon.style.left = nextLeft + "px";
          icon.style.top = nextTop + "px";
        }

        function onMouseUp() {
          document.removeEventListener("mousemove", onMouseMove);
          document.removeEventListener("mouseup", onMouseUp);
          if (hasDragged) {
            icon.classList.remove("is-dragging");
            const posMap = readStorageJson(STORAGE_KEYS.ICON_POSITIONS, {});
            const routeKey = icon.getAttribute("data-route");
            posMap[routeKey] = {
              left: parseInt(icon.style.left, 10) || 0,
              top: parseInt(icon.style.top, 10) || 0
            };
            writeStorageJson(STORAGE_KEYS.ICON_POSITIONS, posMap);
            window.setTimeout(function () {
              suppressNextClick = false;
            }, 60);
          }
        }

        document.addEventListener("mousemove", onMouseMove);
        document.addEventListener("mouseup", onMouseUp);
      });

      // 桌面端：单击选中高亮，双击打开独立窗口（「返回封面」可直接回封面）；移动端：轻触单击打开
      icon.addEventListener("click", function (e) {
        if (suppressNextClick) {
          e.preventDefault();
          e.stopImmediatePropagation();
          return;
        }
        const appId = icon.getAttribute("data-app");
        if (isMobileViewport()) {
          e.preventDefault();
          if (appId === "cover") {
            updateActiveCoverState();
          } else {
            openAppWindow(appId);
          }
          return;
        }
        if (appId === "cover") {
          e.preventDefault();
          updateActiveCoverState();
          return;
        }
        e.preventDefault();
        getDesktopIcons().forEach(function (ic) {
          ic.classList.toggle("is-selected", ic === icon);
        });
      });

      icon.addEventListener("dblclick", function (e) {
        if (isMobileViewport()) return;
        e.preventDefault();
        const appId = icon.getAttribute("data-app");
        if (appId === "cover") {
          updateActiveCoverState();
        } else {
          openAppWindow(appId);
        }
      });
    });

    // 空白桌面左键拖动虚线矩形框选
    document.addEventListener("mousedown", function (e) {
      if (document.body.classList.contains("is-cover-route")) return;
      if (e.button !== 0) return;
      if (e.target.closest("#win98-context-menu")) return;
      closeContextMenu();

      const isBlankDesktop =
        !e.target.closest(".os-window") &&
        !e.target.closest(".desktop-icon") &&
        !e.target.closest(".win98-taskbar") &&
        !e.target.closest("#start-menu") &&
        !e.target.closest(".lightbox-modal");

      if (!isBlankDesktop) {
        if (!e.target.closest(".desktop-icon")) {
          getDesktopIcons().forEach(function (ic) { ic.classList.remove("is-selected"); });
        }
        return;
      }

      const startX = e.clientX;
      const startY = e.clientY;
      let isSelecting = false;

      function onSelectMove(moveEvent) {
        const dx = moveEvent.clientX - startX;
        const dy = moveEvent.clientY - startY;
        if (!isSelecting && Math.hypot(dx, dy) < 5) return;

        if (!isSelecting) {
          isSelecting = true;
          document.body.classList.add("is-desktop-selecting");
          els.selectionBox.hidden = false;
        }

        const left = Math.min(startX, moveEvent.clientX);
        const top = Math.min(startY, moveEvent.clientY);
        const width = Math.abs(moveEvent.clientX - startX);
        const height = Math.abs(moveEvent.clientY - startY);

        els.selectionBox.style.left = left + "px";
        els.selectionBox.style.top = top + "px";
        els.selectionBox.style.width = width + "px";
        els.selectionBox.style.height = height + "px";

        const boxRight = left + width;
        const boxBottom = top + height;
        getDesktopIcons().forEach(function (ic) {
          const r = ic.getBoundingClientRect();
          const hit = !(r.right < left || r.left > boxRight || r.bottom < top || r.top > boxBottom);
          ic.classList.toggle("is-selected", hit);
        });
      }

      function onSelectUp() {
        document.removeEventListener("mousemove", onSelectMove);
        document.removeEventListener("mouseup", onSelectUp);
        if (isSelecting) {
          document.body.classList.remove("is-desktop-selecting");
          els.selectionBox.hidden = true;
          els.selectionBox.style.width = "0px";
          els.selectionBox.style.height = "0px";
        } else {
          getDesktopIcons().forEach(function (ic) { ic.classList.remove("is-selected"); });
        }
      }

      document.addEventListener("mousemove", onSelectMove);
      document.addEventListener("mouseup", onSelectUp);
    });

    // 桌面 & 图标右键菜单
    document.addEventListener("contextmenu", function (e) {
      if (document.body.classList.contains("is-cover-route")) return;
      const icon = e.target.closest(".desktop-icon");
      if (icon) {
        e.preventDefault();
        const route = icon.getAttribute("data-route");
        const appId = icon.getAttribute("data-app");
        openContextMenu(e.clientX, e.clientY, [
          {
            label: "📂 打开",
            action: function () {
              if (appId === "cover") {
                updateActiveCoverState();
              } else {
                openAppWindow(appId);
              }
            }
          },
          {
            label: "🔄 重置此图标位置",
            action: function () {
              resetSingleIconPosition(route);
            }
          },
          { divider: true },
          {
            label: "📐 排列全部图标",
            action: resetAllIconPositions
          }
        ]);
        return;
      }

      const isBlankDesktop =
        !e.target.closest(".os-window") &&
        !e.target.closest(".win98-taskbar") &&
        !e.target.closest("#start-menu") &&
        !e.target.closest(".lightbox-modal");

      if (isBlankDesktop) {
        e.preventDefault();
        const isNight = document.documentElement.getAttribute("data-theme") === "night";
        const menuItems = [
          {
            label: "🔄 刷新",
            action: refreshDesktopData
          },
          {
            label: "📐 排列图标",
            action: resetAllIconPositions
          },
          { divider: true },
          {
            label: isNight ? "🖥️ 切换经典蓝绿桌面" : "🌙 切换护眼桌面",
            action: toggleTheme
          },
          {
            label: "ℹ️ 关于 Dylan",
            action: function () {
              openAppWindow("about");
            }
          }
        ];

        if (!state.activeWindowId) {
          menuItems.unshift(
            {
              label: "🪟 打开 Blog 主页",
              action: function () {
                openAppWindow("blog");
              }
            },
            { divider: true }
          );
        }

        openContextMenu(e.clientX, e.clientY, menuItems);
      }
    });
  }

  function bindGlobalEvents() {
    window.addEventListener("hashchange", renderRoute);
    window.addEventListener("scroll", updateGlobalMobileProgress, { passive: true });
    window.addEventListener("resize", function () {
      updateGlobalMobileProgress();
      syncDesktopWindowFocus();
    }, { passive: true });

    els.startButton.addEventListener("click", function (e) {
      e.stopPropagation();
      toggleStartMenu();
    });

    const coverEnterBtn = document.getElementById("cover-enter-btn");
    if (coverEnterBtn) {
      coverEnterBtn.addEventListener("click", function (e) {
        e.preventDefault();
        navigateHashTarget("#/blog");
      });
    }

    if (els.taskbarWindows) {
      els.taskbarWindows.addEventListener("click", function (e) {
        const tab = e.target.closest("[data-taskbar-app]");
        if (!tab) return;
        const appId = tab.getAttribute("data-taskbar-app");
        const win = state.windows[appId];
        if (!win) return;
        if (win.isMinimized) {
          focusWindow(appId);
        } else if (state.activeWindowId === appId) {
          minimizeWindow(appId);
        } else {
          focusWindow(appId);
        }
      });
    }

    document.querySelectorAll(".start-item[href]").forEach(function (link) {
      link.addEventListener("click", function (e) {
        e.preventDefault();
        closeStartMenu();
        navigateHashTarget(link.getAttribute("href"));
      });
    });

    document.addEventListener("click", function (e) {
      if (!els.startMenu.hidden && !e.target.closest("#start-menu") && !e.target.closest("#start-button")) {
        closeStartMenu();
      }
      if (els.contextMenu && !els.contextMenu.hidden && !e.target.closest("#win98-context-menu")) {
        closeContextMenu();
      }
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        closeLightbox();
        closeStartMenu();
        closeContextMenu();
      }
    });

    els.lightboxModal.addEventListener("click", function (e) {
      if (e.target.hasAttribute("data-lightbox-close")) {
        closeLightbox();
      }
    });
  }

  async function init() {
    initTheme();
    const initialClean = (window.location.hash || "#/").replace(/^#/, "");
    if (initialClean !== "" && initialClean !== "/") {
      document.body.classList.remove("is-cover-route");
      applySavedIconPositions();
    }
    updateClock();
    window.setInterval(updateClock, 15000);
    initDesktopDragAndSelect();
    bindGlobalEvents();
    try {
      const response = await fetch("./data/content.json?t=" + Date.now(), { cache: "no-store" });
      if (!response.ok) {
        throw new Error("HTTP " + response.status);
      }
      state.data = await response.json();
      renderRoute();
    } catch (err) {
      if (els.windowsLayer) {
        els.windowsLayer.innerHTML =
          '<div class="empty-state">读取博客数据失败，请通过静态服务器访问（' +
          escapeHtml(err.message) +
          "）。</div>";
      }
    }
  }

  init();
})();
