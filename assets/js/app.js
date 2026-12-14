(function () {
  "use strict";

  const STORAGE_KEYS = {
    THEME: "shiguang_theme_v1",
    HAHA_BONUS: "shiguang_haha_counts_v1",
    HAHA_POPPED: "shiguang_haha_popped_v1",
    ICON_POSITIONS: "dylan_icon_positions_v1"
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

  const state = {
    data: null,
    homeTag: "全部",
    tagsPageSelected: "全部",
    isMinimized: false,
    isMaximized: false,
    isClosed: false,
    remoteHaha: {},
    inFlightHaha: {}
  };

  const els = {
    desktopShell: document.getElementById("desktop-shell"),
    mainWindow: document.getElementById("main-os-window"),
    titlebar: document.getElementById("main-titlebar"),
    btnMinimize: document.getElementById("btn-minimize"),
    btnMaximize: document.getElementById("btn-maximize"),
    btnClose: document.getElementById("btn-close"),
    taskbarTab: document.getElementById("taskbar-active-tab"),
    main: document.getElementById("app-main"),
    progressWrap: document.getElementById("reading-progress"),
    progressBar: document.getElementById("reading-progress-bar"),
    themeToggle: document.getElementById("theme-toggle"),
    startThemeBtn: document.getElementById("start-theme-btn"),
    startButton: document.getElementById("start-button"),
    startMenu: document.getElementById("start-menu"),
    windowTitleText: document.getElementById("window-title-text"),
    addressText: document.getElementById("os-address-text"),
    statusMsg: document.getElementById("status-bar-msg"),
    taskbarTabLabel: document.getElementById("taskbar-tab-label"),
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
    return first.length > 72 ? first.slice(0, 72) + "……" : first;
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
      const res = await fetch(endpoint + "/counts?ids=" + encodeURIComponent(ids.join(",")), {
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
      if (els.statusMsg) {
        els.statusMsg.textContent = "⚠️ 云端计数暂不可达（当前仅本地显示）";
      }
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
        if (els.statusMsg) {
          els.statusMsg.textContent = "⚠️ 云端计数写入失败（HTTP " + res.status + "）";
        }
        return;
      }
      const payload = await res.json();
      if (payload && typeof payload.count === "number") {
        state.remoteHaha[id] = Math.max(0, payload.count);
        syncHahaButtonDom(id, Number(initialCount || 0) + state.remoteHaha[id], isHahaPopped(id));
        if (els.statusMsg) {
          els.statusMsg.textContent = "✓ 已同步云端计数（" + state.remoteHaha[id] + "）";
        }
      }
    } catch (_) {
      if (els.statusMsg) {
        els.statusMsg.textContent = "⚠️ 无法连接云端计数（若为国内直连，workers.dev 可能被拦截）";
      }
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

  function renderMomentCard(moment) {
    return (
      '<article class="retro-card moment-item">' +
      '<div class="moment-date mono">🕒 ' + escapeHtml(moment.date) + "</div>" +
      '<p class="moment-text">' + escapeHtml(moment.content) + "</p>" +
      renderPolaroid(moment.photo) +
      '<div class="card-footer">' +
      '<div class="tag-list">' + renderTagChips(moment.tags) + "</div>" +
      '<div class="action-row">' +
      renderHahaButton(moment.id, moment.initialHaha) +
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

  function setWindowChrome(title, address, tabLabel, statusMsg) {
    if (els.windowTitleText) els.windowTitleText.textContent = title;
    if (els.addressText) els.addressText.textContent = address;
    if (els.taskbarTabLabel) els.taskbarTabLabel.textContent = tabLabel;
    if (els.statusMsg && statusMsg) els.statusMsg.textContent = statusMsg;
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
    updateReadingProgress();
  }

  function enterDesktopMode() {
    const wasCover = document.body.classList.contains("is-cover-route");
    document.body.classList.remove("is-cover-route");
    if (wasCover) {
      applySavedIconPositions();
    }
  }

  function renderBlogView() {
    const site = state.data.site;
    const author = site.author;
    const allTags = getAllTags();
    const activeTag = state.homeTag;
    const allMatchingStories = filterItemsByTag(getMergedStories(), activeTag);
    const allMatchingMoments = filterItemsByTag(getMergedMoments(), activeTag);

    const isUnfiltered = activeTag === "全部";
    const stories = isUnfiltered ? allMatchingStories.slice(0, PAGE_SIZE.HOME_STORIES) : allMatchingStories;
    const moments = isUnfiltered ? allMatchingMoments.slice(0, PAGE_SIZE.HOME_MOMENTS) : allMatchingMoments;

    setWindowChrome(
      site.name + " - Blog 精选 [Retro OS 98]",
      "C:\\Dylan\\blog\\index.html",
      "Dylan Blog",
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

    els.main.innerHTML =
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

  function renderStoriesView(requestedPage) {
    const stories = getMergedStories();
    const totalPages = Math.max(1, Math.ceil(stories.length / PAGE_SIZE.STORIES));
    const currentPage = Math.min(totalPages, Math.max(1, Number(requestedPage) || 1));
    const startIdx = (currentPage - 1) * PAGE_SIZE.STORIES;
    const pagedStories = stories.slice(startIdx, startIdx + PAGE_SIZE.STORIES);

    setWindowChrome(
      "我的故事 - Dylan",
      "C:\\Dylan\\stories\\" + (currentPage > 1 ? "page_" + currentPage + "\\" : ""),
      "我的故事",
      "我的故事 · 第 " + currentPage + " / " + totalPages + " 页"
    );

    const cardsHtml = pagedStories.length
      ? '<div class="card-stack">' + pagedStories.map(function (s, idx) {
          return renderStoryCard(s, startIdx + idx);
        }).join("") + "</div>"
      : '<div class="empty-state">暂无长故事。</div>';

    els.main.innerHTML =
      '<div class="view-fade">' +
      '<section class="page-header-box">' +
      '<h1 class="page-title">📂 我的故事</h1>' +
      "</section>" +
      cardsHtml +
      renderPaginationBar("#/stories", currentPage, totalPages, stories.length, "篇") +
      "</div>";
  }

  function renderStoryDetailView(storyId) {
    const stories = getMergedStories();
    const storyIndex = stories.findIndex(function (s, idx) {
      return (s.id || ("story-" + idx)) === storyId;
    });
    const story = storyIndex >= 0 ? stories[storyIndex] : null;

    if (!story) {
      setWindowChrome("错误 - 未找到故事", "C:\\Dylan\\stories\\404.txt", "我的故事", "找不到指定故事");
      els.main.innerHTML =
        '<div class="view-fade story-detail-wrap">' +
        '<div class="back-row"><a href="#/stories" class="win98-btn">← 返回我的故事</a></div>' +
        '<div class="empty-state">找不到该故事文件，可能已被移动或删除。</div>' +
        "</div>";
      return;
    }

    const resolvedId = story.id || ("story-" + storyIndex);
    setWindowChrome(
      story.title + " - 记事本阅读器",
      "C:\\Dylan\\stories\\" + resolvedId + ".txt",
      story.title,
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

    els.main.innerHTML =
      '<div class="view-fade story-detail-wrap">' +
      '<div class="back-row"><a href="#/stories" class="win98-btn">← 返回我的故事</a></div>' +
      '<article class="story-article">' +
      '<div class="story-meta mono">' +
      '<span class="meta-pill">STORY_' + String(storyIndex + 1).padStart(2, "0") + ".TXT</span>" +
      "<span>" + escapeHtml(story.date) + "</span>" +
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
      '<div id="giscus-story-mount" class="giscus-mount"></div>' +
      "</section>" +
      "</div>";

    mountGiscus(document.getElementById("giscus-story-mount"), "story-" + resolvedId);
  }

  function renderMomentsView(requestedPage) {
    const moments = getMergedMoments();
    const totalPages = Math.max(1, Math.ceil(moments.length / PAGE_SIZE.MOMENTS));
    const currentPage = Math.min(totalPages, Math.max(1, Number(requestedPage) || 1));
    const startIdx = (currentPage - 1) * PAGE_SIZE.MOMENTS;
    const pagedMoments = moments.slice(startIdx, startIdx + PAGE_SIZE.MOMENTS);

    setWindowChrome(
      "碎碎念.txt - Dylan",
      "C:\\Dylan\\碎碎念.txt" + (currentPage > 1 ? " [Page " + currentPage + "]" : ""),
      "碎碎念.txt",
      "碎碎念.txt · 第 " + currentPage + " / " + totalPages + " 页"
    );

    const momentsListHtml = pagedMoments.length
      ? '<div class="moments-timeline">' + pagedMoments.map(renderMomentCard).join("") + "</div>"
      : '<div class="empty-state">暂无碎碎念。</div>';

    els.main.innerHTML =
      '<div class="view-fade">' +
      '<section class="page-header-box">' +
      '<h1 class="page-title">📝 碎碎念.txt</h1>' +
      "</section>" +
      momentsListHtml +
      renderPaginationBar("#/moments", currentPage, totalPages, moments.length, "条") +
      "</div>";
  }

  function renderTagsView(selectedTag) {
    const allTags = getAllTags();
    const activeTag = selectedTag || state.tagsPageSelected || "全部";
    state.tagsPageSelected = activeTag;

    const allStories = getMergedStories();
    const allMoments = getMergedMoments();
    const stories = filterItemsByTag(allStories, activeTag);
    const moments = filterItemsByTag(allMoments, activeTag);

    setWindowChrome(
      "标签目录 - " + activeTag,
      "C:\\Dylan\\tags\\" + (activeTag === "全部" ? "" : activeTag),
      "标签目录",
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

    els.main.innerHTML =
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

  function renderAboutView() {
    const site = state.data.site;
    const author = site.author;
    setWindowChrome(
      "关于我.exe - " + author.name,
      "C:\\Dylan\\关于我.exe",
      "关于我.exe",
      author.name
    );

    const locationLine = author.location
      ? '<p class="mono" style="margin:0 0 6px; font-size:0.82rem; color:var(--text-muted);">' + escapeHtml(author.location) + "</p>"
      : "";

    els.main.innerHTML =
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

  function renderForumView(boardKey) {
    const activeBoard = FORUM_BOARDS.find(function (b) { return b.key === boardKey; }) || FORUM_BOARDS[0];
    setWindowChrome(
      "论坛.exe - " + activeBoard.label,
      "C:\\Dylan\\forum\\" + activeBoard.key + ".exe",
      "论坛.exe",
      "GitHub Discussions 论坛 · " + activeBoard.label
    );

    const tabsHtml = FORUM_BOARDS.map(function (b) {
      const href = b.key === "general" ? "#/forum" : "#/forum/" + b.key;
      const activeClass = b.key === activeBoard.key ? " is-active" : "";
      return '<a href="' + href + '" class="win98-btn' + activeClass + '">' + escapeHtml(b.label) + "</a>";
    }).join("");

    els.main.innerHTML =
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
      '<div id="giscus-forum-mount" class="giscus-mount"></div>' +
      "</section>" +
      "</div>";

    mountGiscus(document.getElementById("giscus-forum-mount"), activeBoard.term);
  }

  function syncWindowStateDom() {
    const isVisible = !state.isClosed && !state.isMinimized;
    const showMaximizedLayout = state.isMaximized && isVisible;

    if (els.mainWindow) {
      els.mainWindow.classList.toggle("is-closed", state.isClosed);
      els.mainWindow.classList.toggle("is-minimized", state.isMinimized);
    }
    if (els.desktopShell) {
      els.desktopShell.classList.toggle("is-window-maximized", showMaximizedLayout);
    }
    if (els.taskbarTab) {
      els.taskbarTab.classList.toggle("is-hidden", state.isClosed);
      els.taskbarTab.classList.toggle("is-active", isVisible);
      els.taskbarTab.setAttribute("aria-pressed", isVisible ? "true" : "false");
    }
    if (els.btnMaximize) {
      els.btnMaximize.textContent = state.isMaximized ? "❐" : "□";
      els.btnMaximize.title = state.isMaximized ? "向下还原窗口" : "最大化窗口";
      els.btnMaximize.setAttribute("aria-pressed", state.isMaximized ? "true" : "false");
    }
    updateReadingProgress();
  }

  function setWindowClosed(closed) {
    state.isClosed = Boolean(closed);
    if (state.isClosed) {
      state.isMinimized = false;
      state.isMaximized = false;
    }
    syncWindowStateDom();
  }

  function setWindowMinimized(minimized) {
    state.isMinimized = Boolean(minimized);
    if (!state.isMinimized && state.isClosed) {
      state.isClosed = false;
    }
    syncWindowStateDom();
  }

  function setWindowMaximized(maximized) {
    state.isMaximized = Boolean(maximized);
    if (state.isMaximized) {
      state.isClosed = false;
      state.isMinimized = false;
    }
    syncWindowStateDom();
  }

  function updateReadingProgress() {
    const isCover = document.body.classList.contains("is-cover-route");
    const isDetail = !isCover && !state.isMinimized && !state.isClosed && window.location.hash.startsWith("#/story/");
    if (!isDetail) {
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

  function updateActiveRoutes(routeKey) {
    document.querySelectorAll("[data-route]").forEach(function (el) {
      const target = el.getAttribute("data-route");
      const active = target === routeKey || (routeKey === "story-detail" && target === "stories");
      el.classList.toggle("is-active", active);
    });
  }

  function renderRoute(options) {
    if (!state.data) return;
    const preserveWindowState = Boolean(options && options.preserveWindowState === true);
    closeStartMenu();
    if (!preserveWindowState) {
      if (state.isClosed) {
        setWindowClosed(false);
      }
      if (state.isMinimized) {
        setWindowMinimized(false);
      }
    }

    const rawHash = window.location.hash || "#/";
    const clean = rawHash.replace(/^#/, "");

    if (clean === "" || clean === "/") {
      updateActiveRoutes("cover");
      renderCoverPage();
      window.scrollTo({ top: 0, behavior: "instant" });
      return;
    }

    enterDesktopMode();

    if (clean === "/blog") {
      updateActiveRoutes("blog");
      renderBlogView();
    } else if (clean === "/stories" || clean.startsWith("/stories/page/")) {
      updateActiveRoutes("stories");
      const pageNum = clean.startsWith("/stories/page/") ? parseInt(clean.slice("/stories/page/".length), 10) : 1;
      renderStoriesView(pageNum);
    } else if (clean.startsWith("/story/")) {
      updateActiveRoutes("story-detail");
      renderStoryDetailView(decodeURIComponent(clean.slice("/story/".length)));
    } else if (clean === "/moments" || clean.startsWith("/moments/page/")) {
      updateActiveRoutes("moments");
      const pageNum = clean.startsWith("/moments/page/") ? parseInt(clean.slice("/moments/page/".length), 10) : 1;
      renderMomentsView(pageNum);
    } else if (clean === "/tags" || clean.startsWith("/tags/")) {
      updateActiveRoutes("tags");
      const tag = clean.startsWith("/tags/") ? decodeURIComponent(clean.slice("/tags/".length)) : "全部";
      renderTagsView(tag || "全部");
    } else if (clean === "/forum" || clean.startsWith("/forum/")) {
      updateActiveRoutes("forum");
      const boardKey = clean.startsWith("/forum/") ? clean.slice("/forum/".length) : "general";
      renderForumView(boardKey || "general");
    } else if (clean === "/about") {
      updateActiveRoutes("about");
      renderAboutView();
    } else {
      updateActiveRoutes("cover");
      renderCoverPage();
    }

    window.scrollTo({ top: 0, behavior: "instant" });
    updateReadingProgress();
    syncRemoteHahaCounts();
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
    if (window.innerWidth <= 860) return;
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
    if (els.statusMsg) els.statusMsg.textContent = "已重新排列桌面图标";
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
      const defaultLeft = Math.max(12, Math.round(shellRect.left + 18));
      const defaultTop = 18 + Math.max(0, index) * 86;
      posMap[route] = { left: defaultLeft, top: defaultTop };
      target.classList.add("is-custom-pos");
      target.style.left = defaultLeft + "px";
      target.style.top = defaultTop + "px";
      writeStorageJson(STORAGE_KEYS.ICON_POSITIONS, posMap);
    }
    if (els.statusMsg) els.statusMsg.textContent = "已重置图标位置";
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
        renderRoute({ preserveWindowState: true });
        if (els.statusMsg) els.statusMsg.textContent = "桌面已刷新";
      }
    } catch (_) {
      renderRoute({ preserveWindowState: true });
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
        if (e.button !== 0 || window.innerWidth <= 860) return;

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

          const maxLeft = Math.max(6, window.innerWidth - 90);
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

      icon.addEventListener("click", function (e) {
        if (suppressNextClick) {
          e.preventDefault();
          e.stopImmediatePropagation();
        }
      }, true);
    });

    // 空白桌面左键拖动虚线矩形框选
    document.addEventListener("mousedown", function (e) {
      if (document.body.classList.contains("is-cover-route")) return;
      if (e.button !== 0) return;
      if (e.target.closest("#win98-context-menu")) return;
      closeContextMenu();

      const isBlankDesktop =
        !e.target.closest(".main-os-window") &&
        !e.target.closest(".desktop-icon") &&
        !e.target.closest(".win98-taskbar") &&
        !e.target.closest("#start-menu") &&
        !e.target.closest(".lightbox-modal");

      if (!isBlankDesktop) {
        getDesktopIcons().forEach(function (ic) { ic.classList.remove("is-selected"); });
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
        const href = icon.getAttribute("href") || "#/";
        openContextMenu(e.clientX, e.clientY, [
          {
            label: "📂 打开",
            action: function () {
              setWindowClosed(false);
              setWindowMinimized(false);
              if (window.location.hash !== href) {
                window.location.hash = href;
              } else {
                renderRoute();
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
        !e.target.closest(".main-os-window") &&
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
              setWindowClosed(false);
              setWindowMinimized(false);
              window.location.hash = "#/about";
            }
          }
        ];

        if (state.isClosed || state.isMinimized) {
          menuItems.unshift(
            {
              label: "🪟 打开主窗口",
              action: function () {
                setWindowClosed(false);
                setWindowMinimized(false);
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
    window.addEventListener("scroll", updateReadingProgress, { passive: true });
    window.addEventListener("resize", updateReadingProgress, { passive: true });

    els.startButton.addEventListener("click", function (e) {
      e.stopPropagation();
      toggleStartMenu();
    });

    if (els.btnMinimize) {
      els.btnMinimize.addEventListener("click", function () {
        setWindowMinimized(true);
      });
    }

    if (els.btnMaximize) {
      els.btnMaximize.addEventListener("click", function () {
        setWindowMaximized(!state.isMaximized);
      });
    }

    if (els.btnClose) {
      els.btnClose.addEventListener("click", function () {
        setWindowClosed(true);
      });
    }

    if (els.titlebar) {
      els.titlebar.addEventListener("dblclick", function (e) {
        if (e.target.closest(".win98-title-controls")) return;
        setWindowMaximized(!state.isMaximized);
      });
    }

    if (els.taskbarTab) {
      els.taskbarTab.addEventListener("click", function () {
        setWindowMinimized(!state.isMinimized);
      });
    }

    document.querySelectorAll(".desktop-icon, .start-item[href]").forEach(function (link) {
      link.addEventListener("click", function () {
        if (state.isClosed) {
          setWindowClosed(false);
        }
        if (state.isMinimized) {
          setWindowMinimized(false);
        }
        closeStartMenu();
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

    els.main.addEventListener("click", function (e) {
      const homeFilterBtn = e.target.closest("[data-filter-tag]");
      if (homeFilterBtn) {
        state.homeTag = homeFilterBtn.getAttribute("data-filter-tag") || "全部";
        renderBlogView();
        return;
      }

      const tagsPageBtn = e.target.closest("[data-tags-page-tag]");
      if (tagsPageBtn) {
        const nextTag = tagsPageBtn.getAttribute("data-tags-page-tag") || "全部";
        state.tagsPageSelected = nextTag;
        const targetHash = nextTag === "全部" ? "#/tags" : "#/tags/" + encodeURIComponent(nextTag);
        if (window.location.hash !== targetHash) {
          window.location.hash = targetHash;
        } else {
          renderTagsView(nextTag);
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

    els.main.addEventListener("keydown", function (e) {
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
      const response = await fetch("./data/content.json", { cache: "no-store" });
      if (!response.ok) {
        throw new Error("HTTP " + response.status);
      }
      state.data = await response.json();
      renderRoute();
      syncRemoteHahaCounts();
    } catch (err) {
      els.main.innerHTML =
        '<div class="empty-state">读取博客数据失败，请通过本地静态服务器访问（' +
        escapeHtml(err.message) +
        "）。</div>";
    }
  }

  init();
})();
