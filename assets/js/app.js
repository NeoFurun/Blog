(function () {
  "use strict";

  const STORAGE_KEYS = {
    THEME: "shiguang_theme_v1",
    HAHA_BONUS: "shiguang_haha_counts_v1",
    HAHA_POPPED: "shiguang_haha_popped_v1",
    LOCAL_DRAFTS: "shiguang_local_drafts_v1",
    ICON_POSITIONS: "dylan_icon_positions_v1"
  };

  const PAGE_SIZE = {
    HOME_STORIES: 3,
    HOME_MOMENTS: 4,
    STORIES: 4,
    MOMENTS: 5
  };

  const state = {
    data: null,
    homeTag: "全部",
    tagsPageSelected: "全部",
    isMinimized: false,
    isMaximized: false,
    isClosed: false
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

  function getLocalDrafts() {
    return readStorageJson(STORAGE_KEYS.LOCAL_DRAFTS, { stories: [], moments: [] });
  }

  function getMergedStories() {
    const base = (state.data && state.data.stories) || [];
    const drafts = getLocalDrafts().stories || [];
    return drafts.concat(base);
  }

  function getMergedMoments() {
    const base = (state.data && state.data.moments) || [];
    const drafts = getLocalDrafts().moments || [];
    return drafts.concat(base);
  }

  function getHahaCount(id, initialCount) {
    const bonusMap = readStorageJson(STORAGE_KEYS.HAHA_BONUS, {});
    return Number(initialCount || 0) + Number(bonusMap[id] || 0);
  }

  function isHahaPopped(id) {
    const poppedMap = readStorageJson(STORAGE_KEYS.HAHA_POPPED, {});
    return Boolean(poppedMap[id]);
  }

  function toggleHaha(id, initialCount) {
    const bonusMap = readStorageJson(STORAGE_KEYS.HAHA_BONUS, {});
    const poppedMap = readStorageJson(STORAGE_KEYS.HAHA_POPPED, {});
    const willPop = !Boolean(poppedMap[id]);
    if (willPop) {
      bonusMap[id] = 1;
      poppedMap[id] = true;
    } else {
      delete bonusMap[id];
      delete poppedMap[id];
    }
    writeStorageJson(STORAGE_KEYS.HAHA_BONUS, bonusMap);
    writeStorageJson(STORAGE_KEYS.HAHA_POPPED, poppedMap);
    return {
      count: Number(initialCount || 0) + Number(bonusMap[id] || 0),
      popped: willPop
    };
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

  function renderDraftBannerIfAny() {
    const drafts = getLocalDrafts();
    const total = (drafts.stories || []).length + (drafts.moments || []).length;
    if (!total) return "";
    return (
      '<div class="draft-banner">' +
      '<span>📝 当前包含 <strong>' + total + '</strong> 条浏览器本地试看草稿（刷新不丢失，尚未写入仓库）。</span>' +
      '<button type="button" class="win98-btn" data-clear-drafts>清空本地试看</button>' +
      "</div>"
    );
  }

  function renderStoryCard(story, index) {
    const code = "STORY_" + String(index + 1).padStart(2, "0") + ".TXT";
    return (
      '<article class="retro-card">' +
      '<div class="story-meta mono">' +
      '<span class="meta-pill">' + code + "</span>" +
      "<span>" + escapeHtml(story.date) + "</span>" +
      "<span>·</span>" +
      "<span>" + escapeHtml(story.readTime || "2 分钟阅读") + "</span>" +
      "</div>" +
      '<h3 class="story-title"><a href="#/story/' + encodeURIComponent(story.id) + '">' + escapeHtml(story.title) + "</a></h3>" +
      renderPolaroid(story.cover) +
      '<p class="story-excerpt">' + escapeHtml(story.excerpt) + "</p>" +
      '<div class="card-footer">' +
      '<div class="tag-list">' + renderTagChips(story.tags) + "</div>" +
      '<div class="action-row">' +
      renderHahaButton(story.id, story.initialHaha) +
      '<a href="#/story/' + encodeURIComponent(story.id) + '" class="win98-btn win98-btn--primary">打开故事 →</a>' +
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
      renderDraftBannerIfAny() +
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
      renderDraftBannerIfAny() +
      '<section class="page-header-box">' +
      '<h1 class="page-title">📂 我的故事</h1>' +
      "</section>" +
      cardsHtml +
      renderPaginationBar("#/stories", currentPage, totalPages, stories.length, "篇") +
      "</div>";
  }

  function renderStoryDetailView(storyId) {
    const stories = getMergedStories();
    const storyIndex = stories.findIndex(function (s) { return s.id === storyId; });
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

    setWindowChrome(
      story.title + " - 记事本阅读器",
      "C:\\Dylan\\stories\\" + story.id + ".txt",
      story.title,
      "正在阅读长故事"
    );

    const paragraphsHtml = (story.paragraphs || []).map(function (p) {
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
      '<div class="action-row">' + renderHahaButton(story.id, story.initialHaha) + "</div>" +
      "</div>" +
      "</article>" +
      "</div>";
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
      renderDraftBannerIfAny() +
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

  function formatNowDate(type) {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    const hh = String(d.getHours()).padStart(2, "0");
    const min = String(d.getMinutes()).padStart(2, "0");
    return type === "moment" ? (y + "-" + m + "-" + day + " " + hh + ":" + min) : (y + "-" + m + "-" + day);
  }

  function slugify(text, prefix) {
    const ascii = String(text || "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    if (ascii) return ascii + "-" + Date.now().toString(36).slice(-4);
    return prefix + "-" + Date.now().toString(36);
  }

  function buildWriterEntry() {
    const type = document.getElementById("w-type").value;
    const title = (document.getElementById("w-title").value || "").trim();
    const date = (document.getElementById("w-date").value || "").trim() || formatNowDate(type);
    const rawTags = (document.getElementById("w-tags").value || "").trim();
    const body = (document.getElementById("w-body").value || "").trim();
    const postscript = (document.getElementById("w-postscript").value || "").trim();
    const imgSrc = (document.getElementById("w-img-src").value || "").trim();
    const imgCaption = (document.getElementById("w-img-caption").value || "").trim();

    const tags = rawTags
      ? rawTags.split(/[,，\s#]+/).map(function (t) { return t.trim(); }).filter(Boolean)
      : ["日常记录"];

    if (type === "moment") {
      const entry = {
        id: slugify(body.slice(0, 12), "moment"),
        date: date,
        tags: tags,
        content: body || "今天也是值得记录的一天。",
        initialHaha: 0
      };
      if (imgSrc) {
        entry.photo = {
          src: imgSrc,
          alt: imgCaption || "碎碎念配图",
          caption: imgCaption || date
        };
      }
      return { type: "moment", entry: entry };
    }

    const paragraphs = body
      ? body.split(/\n\s*\n/).map(function (p) { return p.trim(); }).filter(Boolean)
      : ["请在这里填写长故事正文。"];

    const firstPara = paragraphs[0] || "";
    const excerpt = firstPara.length > 72 ? firstPara.slice(0, 72) + "……" : firstPara;
    const charCount = paragraphs.join("").length;
    const readMinutes = Math.max(1, Math.ceil(charCount / 350));

    const storyEntry = {
      id: slugify(title, "story"),
      title: title || "未命名长故事",
      date: date,
      readTime: readMinutes + " 分钟阅读",
      tags: tags,
      excerpt: excerpt,
      paragraphs: paragraphs,
      initialHaha: 0
    };
    if (imgSrc) {
      storyEntry.cover = {
        src: imgSrc,
        alt: imgCaption || title || "故事配图",
        caption: imgCaption || date
      };
    }
    if (postscript) {
      storyEntry.postscript = postscript;
    }
    return { type: "story", entry: storyEntry };
  }

  function renderWriteView() {
    setWindowChrome(
      "写一篇.exe - Dylan 记事本",
      "C:\\Dylan\\tools\\写一篇.exe",
      "写一篇.exe",
      "本地生成 JSON / Markdown"
    );

    const presetTags = (state.data && state.data.presetTags) || [];
    const quickTagHtml = presetTags.map(function (tag) {
      return '<button type="button" class="tag-chip" data-append-tag="' + escapeHtml(tag) + '">+' + escapeHtml(tag) + "</button>";
    }).join("");

    els.main.innerHTML =
      '<div class="view-fade write-wrap">' +
      '<section class="page-header-box">' +
      '<h1 class="page-title">✏️ 写一篇.exe · 记事本自助发文</h1>' +
      '<p class="page-desc">写完可直接“预览效果（本地试看）”，或一键下载更新后的 <span class="about-code">content.json</span> 到 GitHub 仓库网页上传提交，无需每次找人代发。</p>' +
      "</section>" +

      '<form id="writer-form" class="retro-card write-form">' +
      '<div class="form-row-2">' +
      '<div class="form-row">' +
      '<label class="form-label" for="w-type">文章类型</label>' +
      '<select id="w-type" class="win98-input">' +
      '<option value="story">📂 长故事（Stories）</option>' +
      '<option value="moment">📝 短碎碎念（Moments）</option>' +
      "</select>" +
      "</div>" +
      '<div class="form-row">' +
      '<label class="form-label" for="w-date">发布日期</label>' +
      '<input id="w-date" type="text" class="win98-input mono" value="' + formatNowDate("story") + '" />' +
      "</div>" +
      "</div>" +

      '<div class="form-row" id="w-title-group">' +
      '<label class="form-label" for="w-title">故事标题</label>' +
      '<input id="w-title" type="text" class="win98-input" placeholder="例如：下班路上顺手救了一只卡在纸箱里的橘猫" />' +
      "</div>" +

      '<div class="form-row">' +
      '<label class="form-label" for="w-tags">生活化标签（空格或逗号分隔）</label>' +
      '<input id="w-tags" type="text" class="win98-input" placeholder="例如：路边观察, 乌龙事件" />' +
      '<div class="tag-list" style="margin-top:4px;">' + quickTagHtml + "</div>" +
      "</div>" +

      '<div class="form-row">' +
      '<label class="form-label" for="w-body">正文内容（长故事可用空行分段）</label>' +
      '<textarea id="w-body" class="win98-textarea" placeholder="把今天遇到的好玩小事写下来吧……"></textarea>' +
      "</div>" +

      '<div class="form-row" id="w-postscript-group">' +
      '<label class="form-label" for="w-postscript">文末后记 / 彩蛋（可选）</label>' +
      '<input id="w-postscript" type="text" class="win98-input" placeholder="例如：后来那只猫每天都在门口等我小鱼干。" />' +
      "</div>" +

      '<div class="form-row-2">' +
      '<div class="form-row">' +
      '<label class="form-label" for="w-img-src">配图路径（可选）</label>' +
      '<input id="w-img-src" type="text" class="win98-input mono" placeholder="./assets/images/xxx.png" />' +
      "</div>" +
      '<div class="form-row">' +
      '<label class="form-label" for="w-img-caption">配图拍立得说明（可选）</label>' +
      '<input id="w-img-caption" type="text" class="win98-input" placeholder="例如：2026.12.12 · 现场留念" />' +
      "</div>" +
      "</div>" +

      '<div class="write-actions">' +
      '<button type="button" id="w-btn-generate" class="win98-btn win98-btn--primary">生成标准条目</button>' +
      '<button type="button" id="w-btn-preview" class="win98-btn">👁️ 预览效果（暂存本地）</button>' +
      '<button type="button" id="w-btn-copy" class="win98-btn">📋 复制 JSON</button>' +
      '<button type="button" id="w-btn-download-json" class="win98-btn">💾 下载完整 content.json</button>' +
      '<button type="button" id="w-btn-download-md" class="win98-btn">📄 下载 .md 备份</button>' +
      "</div>" +
      "</form>" +

      '<section class="write-output-box">' +
      '<div id="w-feedback" class="mono" style="font-size:0.82rem; font-weight:700;">点击“生成标准条目”或直接“预览效果”，即可查看下方输出。</div>' +
      '<pre id="w-output" class="write-output-pre mono">{}</pre>' +
      "</section>" +
      "</div>";

    const typeSelect = document.getElementById("w-type");
    const dateInput = document.getElementById("w-date");
    const titleGroup = document.getElementById("w-title-group");
    const psGroup = document.getElementById("w-postscript-group");
    const outputEl = document.getElementById("w-output");
    const feedbackEl = document.getElementById("w-feedback");

    function refreshOutputPreview() {
      const built = buildWriterEntry();
      outputEl.textContent = JSON.stringify(built.entry, null, 2);
      return built;
    }

    typeSelect.addEventListener("change", function () {
      const isMoment = typeSelect.value === "moment";
      titleGroup.style.display = isMoment ? "none" : "flex";
      psGroup.style.display = isMoment ? "none" : "flex";
      dateInput.value = formatNowDate(typeSelect.value);
      refreshOutputPreview();
    });

    document.getElementById("writer-form").addEventListener("click", function (e) {
      const tagBtn = e.target.closest("[data-append-tag]");
      if (!tagBtn) return;
      const tag = tagBtn.getAttribute("data-append-tag");
      const tagsInput = document.getElementById("w-tags");
      const current = tagsInput.value.split(/[,，\s#]+/).map(function (t) { return t.trim(); }).filter(Boolean);
      if (!current.includes(tag)) {
        current.push(tag);
        tagsInput.value = current.join(", ");
      }
      refreshOutputPreview();
    });

    document.getElementById("w-btn-generate").addEventListener("click", function () {
      const built = refreshOutputPreview();
      feedbackEl.textContent = "✅ 已生成标准 " + (built.type === "story" ? "长故事" : "碎碎念") + " JSON 条目，可直接复制或下载。";
    });

    document.getElementById("w-btn-preview").addEventListener("click", function () {
      const built = refreshOutputPreview();
      const drafts = getLocalDrafts();
      if (built.type === "story") {
        drafts.stories.unshift(built.entry);
      } else {
        drafts.moments.unshift(built.entry);
      }
      writeStorageJson(STORAGE_KEYS.LOCAL_DRAFTS, drafts);
      feedbackEl.textContent = "✅ 已暂存至本地预览！正在跳转到" + (built.type === "story" ? "故事详情页" : "碎碎念时间线") + "……";
      window.location.hash = built.type === "story"
        ? "#/story/" + encodeURIComponent(built.entry.id)
        : "#/moments";
    });

    document.getElementById("w-btn-copy").addEventListener("click", async function () {
      refreshOutputPreview();
      try {
        await navigator.clipboard.writeText(outputEl.textContent);
        feedbackEl.textContent = "📋 已复制到剪贴板，可粘贴到 data/content.json 中。";
      } catch (_) {
        feedbackEl.textContent = "⚠️ 浏览器未开放剪贴板权限，请手动全选下方代码块复制。";
      }
    });

    function triggerDownload(filename, text, mime) {
      const blob = new Blob([text], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    }

    document.getElementById("w-btn-download-json").addEventListener("click", function () {
      const built = refreshOutputPreview();
      const merged = JSON.parse(JSON.stringify(state.data));
      if (built.type === "story") {
        merged.stories.unshift(built.entry);
      } else {
        merged.moments.unshift(built.entry);
      }
      triggerDownload("content.json", JSON.stringify(merged, null, 2), "application/json;charset=utf-8");
      feedbackEl.textContent = "💾 已下载完整 content.json，在 GitHub 仓库替换 data/content.json 即可自动上线。";
    });

    document.getElementById("w-btn-download-md").addEventListener("click", function () {
      const built = refreshOutputPreview();
      const e = built.entry;
      const md = built.type === "story"
        ? "---\ntitle: " + e.title + "\ndate: " + e.date + "\ntags: [" + e.tags.join(", ") + "]\n---\n\n" +
          e.paragraphs.join("\n\n") + (e.postscript ? "\n\n> **后记**：" + e.postscript : "") + "\n"
        : "---\ndate: " + e.date + "\ntags: [" + e.tags.join(", ") + "]\n---\n\n" + e.content + "\n";
      triggerDownload(e.id + ".md", md, "text/markdown;charset=utf-8");
      feedbackEl.textContent = "📄 已下载 Markdown 备份文件 " + e.id + ".md。";
    });

    refreshOutputPreview();
  }

  function setWindowClosed(closed) {
    state.isClosed = Boolean(closed);
    if (state.isClosed && state.isMaximized) {
      setWindowMaximized(false);
    }
    if (els.mainWindow) {
      els.mainWindow.classList.toggle("is-closed", state.isClosed);
    }
    if (els.taskbarTab) {
      els.taskbarTab.classList.toggle("is-hidden", state.isClosed);
    }
    updateReadingProgress();
  }

  function setWindowMinimized(minimized) {
    state.isMinimized = Boolean(minimized);
    if (!state.isMinimized && state.isClosed) {
      setWindowClosed(false);
    }
    if (els.mainWindow) {
      els.mainWindow.classList.toggle("is-minimized", state.isMinimized);
    }
    if (els.taskbarTab) {
      els.taskbarTab.classList.toggle("is-active", !state.isMinimized && !state.isClosed);
      els.taskbarTab.setAttribute("aria-pressed", state.isMinimized ? "false" : "true");
    }
    updateReadingProgress();
  }

  function setWindowMaximized(maximized) {
    state.isMaximized = Boolean(maximized);
    if (state.isMaximized && state.isClosed) {
      setWindowClosed(false);
    }
    if (state.isMaximized && state.isMinimized) {
      setWindowMinimized(false);
    }
    if (els.desktopShell) {
      els.desktopShell.classList.toggle("is-window-maximized", state.isMaximized);
    }
    if (els.btnMaximize) {
      els.btnMaximize.textContent = state.isMaximized ? "❐" : "□";
      els.btnMaximize.title = state.isMaximized ? "向下还原窗口" : "最大化窗口";
      els.btnMaximize.setAttribute("aria-pressed", state.isMaximized ? "true" : "false");
    }
    updateReadingProgress();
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

  function renderRoute() {
    if (!state.data) return;
    closeStartMenu();
    if (state.isClosed) {
      setWindowClosed(false);
    }
    if (state.isMinimized) {
      setWindowMinimized(false);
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
    } else if (clean === "/about") {
      updateActiveRoutes("about");
      renderAboutView();
    } else if (clean === "/write") {
      updateActiveRoutes("write");
      renderWriteView();
    } else {
      updateActiveRoutes("cover");
      renderCoverPage();
    }

    window.scrollTo({ top: 0, behavior: "instant" });
    updateReadingProgress();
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

  async function refreshDesktopData() {
    try {
      const response = await fetch("./data/content.json", { cache: "no-store" });
      if (response.ok) {
        state.data = await response.json();
        renderRoute();
        if (els.statusMsg) els.statusMsg.textContent = "桌面已刷新";
      }
    } catch (_) {
      renderRoute();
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
      const clearDraftsBtn = e.target.closest("[data-clear-drafts]");
      if (clearDraftsBtn) {
        writeStorageJson(STORAGE_KEYS.LOCAL_DRAFTS, { stories: [], moments: [] });
        renderRoute();
        return;
      }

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
        const base = Number(hahaBtn.getAttribute("data-haha-base") || 0);
        const result = toggleHaha(id, base);
        document.querySelectorAll('[data-haha-id="' + CSS.escape(id) + '"]').forEach(function (btn) {
          const countEl = btn.querySelector(".haha-count");
          if (countEl) countEl.textContent = "(" + result.count + ")";
          const iconSpan = btn.querySelector('span[aria-hidden="true"]');
          if (iconSpan) iconSpan.textContent = result.popped ? "✓" : "😂";
          btn.classList.toggle("is-popped", result.popped);
          btn.setAttribute("aria-pressed", result.popped ? "true" : "false");
          btn.title = result.popped ? "再次点击可取消哈哈 +1" : "哈哈 +1";
        });
        if (result.popped) {
          spawnHahaFloat(hahaBtn);
        }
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
    } catch (err) {
      els.main.innerHTML =
        '<div class="empty-state">读取博客数据失败，请通过本地静态服务器访问（' +
        escapeHtml(err.message) +
        "）。</div>";
    }
  }

  init();
})();
