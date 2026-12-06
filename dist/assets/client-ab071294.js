/**
 * @license MIT
 * ============================================================================
 * READ-ALONG TEACHING OVERVIEW: src/client.js
 * Property: https://updates.raggiesoft.com (RaggieSoft Studio Updates)
 * ============================================================================
 * WHAT THIS FILE IS:
 *   The lightweight, zero-dependency browser interactivity script for
 *   `updates.raggiesoft.com`. Every HTML page already renders 100% of its
 *   release notes as static HTML so search engines, screen readers, and feed
 *   readers work even with JavaScript turned off; this progressive-enhancement
 *   script adds:
 *     1. Instant Daylight / Auto / Evening Lamp palette switching (`data-lamp-mode`).
 *     2. Instant live filtering across dispatch cards by Area pill (`data-area-pill`)
 *        and keyword search (`#dispatch-search-input`), announcing the live
 *        match count cleanly through an `aria-live="polite"` status region!
 *     3. Accessible full-resolution `<dialog>` plate viewer (`#dispatch-lightbox`)
 *        for inspecting dispatch illustrations, cover art, architectural floor
 *        plans, and app screenshots with keyboard `ArrowLeft`/`ArrowRight` stepping
 *        and automatic focus return on `Escape` or close.
 *
 * 100-LEVEL JAVASCRIPT & ACCESSIBILITY CONCEPTS TAUGHT HERE:
 *   - Progressive Enhancement: Never hide server-rendered content by default.
 *     If JS loads, wire up instant filter controls; if JS fails, every single
 *     update card remains readable!
 *   - `aria-pressed="true|false"`: Tells screen readers whether a toggle button
 *     (like our Daylight/Evening lamp buttons or Area filter pills) is active.
 *   - `aria-live="polite"`: Announces updated search counts ("Showing 2 of 4
 *     studio updates") after the user finishes typing a keystroke without
 *     interrupting their current screen-reader sentence.
 * ============================================================================
 */
(function () {
  /* Opt into Strict Mode so accidental undeclared variables throw immediately. */
  'use strict';

  /* Storage key remembering the visitor's preferred Apartment 3B lamp setting. */
  var LAMP_STORAGE_KEY = 'rs_updates_lamp_mode';

  /**
   * Reads the currently saved lamp mode (`'auto'`, `'light'`, or `'dark'`).
   * Wrapping storage reads in `try/catch` ensures private-browsing windows with
   * strict storage policies never throw uncaught errors.
   */
  function getSavedLampMode() {
    try {
      var saved = window.localStorage.getItem(LAMP_STORAGE_KEY);
      if (saved === 'light' || saved === 'dark') {
        return saved;
      }
    } catch (err) {
      /* Default gracefully to automatic OS color-scheme detection. */
    }
    return 'auto';
  }

  /**
   * Applies the chosen lamp mode to `<html>` (`document.documentElement`),
   * persists it for future visits, and syncs `aria-pressed` across all lamp buttons.
   */
  function setLampMode(mode) {
    var normalized = mode === 'light' || mode === 'dark' ? mode : 'auto';
    document.documentElement.setAttribute('data-lamp-mode', normalized);

    try {
      if (normalized === 'auto') {
        window.localStorage.removeItem(LAMP_STORAGE_KEY);
      } else {
        window.localStorage.setItem(LAMP_STORAGE_KEY, normalized);
      }
    } catch (err) {
      /* Ignore storage quota/privacy blocks in incognito windows. */
    }

    var lampButtons = document.querySelectorAll('[data-lamp-btn]');
    for (var i = 0; i < lampButtons.length; i++) {
      var btn = lampButtons[i];
      var isCurrent = btn.getAttribute('data-lamp-btn') === normalized;
      btn.setAttribute('aria-pressed', isCurrent ? 'true' : 'false');
    }
  }

  /**
   * Wires up the segmented Daylight / Auto / Evening lamp buttons inside the header.
   */
  function initLampSwitcher() {
    var current = getSavedLampMode();
    setLampMode(current);

    var lampButtons = document.querySelectorAll('[data-lamp-btn]');
    for (var i = 0; i < lampButtons.length; i++) {
      lampButtons[i].addEventListener('click', function (event) {
        var targetMode = event.currentTarget.getAttribute('data-lamp-btn') || 'auto';
        setLampMode(targetMode);
      });
    }
  }

  /**
   * Escapes unsafe HTML characters (`&`, `<`, `>`, `"`, `'`) before inserting
   * dynamic search result strings into the DOM.
   */
  function escapeHtmlClient(val) {
    return String(val == null ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /**
   * Renders one matched dispatch card from `/api/search-index.json` when the
   * visitor searches or filters across all paginated pages (`/`, `/page/2`, ...).
   */
  function renderCrossPageMatchCard(item) {
    var pageHref = item.page <= 1 ? '/' : '/page/' + item.page;
    var entryHref = '/entry/' + encodeURIComponent(item.slug);
    var latestBadge = item.isLatest ? '<span class="latest-pill">Newest Dispatch</span>' : '';
    var plateBadge =
      item.plateCount > 0
        ? '<span class="plate-count-pill">' +
          item.plateCount +
          (item.plateCount === 1 ? ' Plate' : ' Plates') +
          '</span>'
        : '';
    var pageBadge =
      '<a class="plate-count-pill" href="' +
      escapeHtmlClient(pageHref) +
      '">Page ' +
      item.page +
      '</a>';

    var areasHtml = (item.areas || [])
      .map(function (area) {
        return '<span class="area-tag">' + escapeHtmlClient(area) + '</span>';
      })
      .join('');

    var mediaHtml = '';
    if (item.leadImage && item.leadImage.url) {
      var img = item.leadImage;
      var orient = img.orientation || 'landscape';
      var zoomText =
        item.plateCount > 1
          ? 'Lead Plate (1 of ' + item.plateCount + ') · Expand'
          : 'Expand Plate';
      var capHtml = img.caption
        ? '<figcaption class="dispatch-figcaption">' + escapeHtmlClient(img.caption) + '</figcaption>'
        : '';
      mediaHtml =
        '<div class="dispatch-media dispatch-media--single">' +
        '<figure class="dispatch-figure dispatch-figure--' +
        escapeHtmlClient(orient) +
        '">' +
        '<button type="button" class="dispatch-lightbox-trigger" data-lightbox-open' +
        ' data-lightbox-group="search-hit-' +
        item.number +
        '" data-lightbox-index="0"' +
        ' data-lightbox-src="' +
        escapeHtmlClient(img.url) +
        '" data-lightbox-alt="' +
        escapeHtmlClient(img.alt || item.title) +
        '" data-lightbox-caption="' +
        escapeHtmlClient(img.caption || img.alt || item.title) +
        '" data-lightbox-width="' +
        (img.width || 1280) +
        '" data-lightbox-height="' +
        (img.height || 720) +
        '" aria-label="Enlarge plate for Update #' +
        item.number +
        '">' +
        '<img src="' +
        escapeHtmlClient(img.url) +
        '" width="' +
        (img.width || 1280) +
        '" height="' +
        (img.height || 720) +
        '" alt="' +
        escapeHtmlClient(img.alt || item.title) +
        '" loading="lazy" decoding="async" />' +
        '<span class="dispatch-zoom-pill" aria-hidden="true">' +
        escapeHtmlClient(zoomText) +
        '</span></button>' +
        capHtml +
        '</figure></div>';
    }

    var actionLinks = [];
    if (item.links && item.links.length) {
      for (var i = 0; i < item.links.length; i++) {
        var lnk = item.links[i];
        actionLinks.push(
          '<a class="btn ' +
            (i === 0 ? 'btn-primary' : 'btn-outline') +
            '" href="' +
            escapeHtmlClient(lnk.url) +
            '">' +
            escapeHtmlClient(lnk.label) +
            ' &rarr;</a>'
        );
      }
    }
    actionLinks.push(
      '<a class="btn btn-outline" href="' +
        escapeHtmlClient(entryHref) +
        '">Read Full Dispatch (#' +
        item.number +
        ')</a>'
    );

    return (
      '<article class="dispatch-card">' +
      '<div class="dispatch-meta-top">' +
      '<span class="update-number-badge">Update #' +
      item.number +
      '</span>' +
      latestBadge +
      plateBadge +
      pageBadge +
      '<time class="dispatch-timestamp" datetime="' +
      escapeHtmlClient(item.timestamp) +
      '">' +
      escapeHtmlClient(item.fullLabel) +
      '</time>' +
      '</div>' +
      '<h2 class="dispatch-title"><a href="' +
      escapeHtmlClient(entryHref) +
      '">' +
      escapeHtmlClient(item.title) +
      '</a></h2>' +
      '<p class="dispatch-byline">Stamped in Cloudbrook Hollow, Vaeloria by <strong>' +
      escapeHtmlClient(item.byline) +
      '</strong></p>' +
      '<div class="dispatch-areas" aria-label="Updated areas">' +
      areasHtml +
      '</div>' +
      mediaHtml +
      '<div class="dispatch-prose"><p>' +
      escapeHtmlClient(item.summary) +
      '</p></div>' +
      '<div class="dispatch-links">' +
      actionLinks.join('') +
      '</div>' +
      '</article>'
    );
  }

  /**
   * Wires up instant client-side keyword search and area pill filtering across
   * ALL studio dispatches (`/` and `/page/2`, `/page/3`, ...), lazily fetching
   * `/api/search-index.json` only when the visitor activates a filter so initial
   * page loads stay capped at 10 lightweight cards!
   */
  function initDispatchFilter() {
    var searchInput = document.getElementById('dispatch-search-input');
    var clearBtn = document.getElementById('dispatch-clear-btn');
    var statusEl = document.getElementById('dispatch-filter-status');
    var emptyEl = document.getElementById('dispatch-empty-state');
    var pageCardsWrap = document.getElementById('dispatch-page-cards');
    var crossPageWrap = document.getElementById('dispatch-crosspage-results');
    var paginationNavs = document.querySelectorAll('[data-pagination-nav]');
    var cards = document.querySelectorAll('[data-dispatch-card]');
    var areaPills = document.querySelectorAll('[data-area-pill]');

    /* Only run filter wiring on pages that actually render the dispatch stream. */
    if (!cards.length) {
      return;
    }

    var activeArea = 'all';
    var defaultStatus = statusEl
      ? statusEl.getAttribute('data-default-status') || statusEl.textContent.trim()
      : '';
    var totalAllPages = statusEl
      ? parseInt(statusEl.getAttribute('data-total-updates') || String(cards.length), 10)
      : cards.length;

    var cachedSearchIndex = null;
    var indexFetchPromise = null;

    function setPaginationVisible(visible) {
      for (var p = 0; p < paginationNavs.length; p++) {
        paginationNavs[p].classList.toggle('hidden', !visible);
      }
    }

    /**
     * Fallback local DOM filter if `/api/search-index.json` cannot be reached.
     */
    function applyLocalDomFallback(rawQuery) {
      var visibleCount = 0;
      if (crossPageWrap) {
        crossPageWrap.classList.add('hidden');
        crossPageWrap.innerHTML = '';
      }
      if (pageCardsWrap) {
        pageCardsWrap.classList.remove('hidden');
      }
      for (var i = 0; i < cards.length; i++) {
        var card = cards[i];
        var cardAreas = (card.getAttribute('data-areas') || '').toLowerCase().split('|');
        var searchable = (card.getAttribute('data-search-text') || '').toLowerCase();
        var matchesArea = activeArea === 'all' || cardAreas.indexOf(activeArea) !== -1;
        var matchesQuery = !rawQuery || searchable.indexOf(rawQuery) !== -1;
        if (matchesArea && matchesQuery) {
          card.classList.remove('hidden');
          visibleCount++;
        } else {
          card.classList.add('hidden');
        }
      }
      if (statusEl) {
        statusEl.textContent = 'Showing ' + visibleCount + ' matching updates on this page';
      }
      if (emptyEl) {
        emptyEl.classList.toggle('hidden', visibleCount !== 0);
      }
    }

    function ensureSearchIndexLoaded() {
      if (cachedSearchIndex) {
        return Promise.resolve(cachedSearchIndex);
      }
      if (indexFetchPromise) {
        return indexFetchPromise;
      }
      if (typeof window.fetch !== 'function') {
        return Promise.resolve(null);
      }
      indexFetchPromise = window
        .fetch('/api/search-index.json', { credentials: 'same-origin' })
        .then(function (res) {
          if (!res.ok) return null;
          return res.json();
        })
        .then(function (data) {
          if (data && Array.isArray(data.entries)) {
            cachedSearchIndex = data.entries;
            return cachedSearchIndex;
          }
          return null;
        })
        .catch(function () {
          return null;
        });
      return indexFetchPromise;
    }

    /**
     * Evaluates filters: restores the current page's 10 static cards & pagination
     * when idle, or searches across all pages via `/api/search-index.json` when active.
     */
    function applyFilters() {
      var rawQuery = searchInput ? searchInput.value.trim().toLowerCase() : '';
      var isFiltering = activeArea !== 'all' || rawQuery.length > 0;

      if (clearBtn) {
        clearBtn.classList.toggle('hidden', !isFiltering);
      }

      if (!isFiltering) {
        for (var i = 0; i < cards.length; i++) {
          cards[i].classList.remove('hidden');
        }
        if (pageCardsWrap) {
          pageCardsWrap.classList.remove('hidden');
        }
        if (crossPageWrap) {
          crossPageWrap.classList.add('hidden');
          crossPageWrap.innerHTML = '';
        }
        if (emptyEl) {
          emptyEl.classList.add('hidden');
        }
        setPaginationVisible(true);
        if (statusEl) {
          statusEl.textContent = defaultStatus;
        }
        return;
      }

      setPaginationVisible(false);

      if (!crossPageWrap) {
        applyLocalDomFallback(rawQuery);
        return;
      }

      ensureSearchIndexLoaded().then(function (entries) {
        /* Guard in case the visitor cleared the filter while the JSON was loading. */
        var latestQuery = searchInput ? searchInput.value.trim().toLowerCase() : '';
        if (activeArea === 'all' && !latestQuery) {
          return;
        }

        if (!entries) {
          applyLocalDomFallback(latestQuery);
          return;
        }

        var matched = [];
        for (var idx = 0; idx < entries.length; idx++) {
          var item = entries[idx];
          var lowerAreas = (item.areas || []).map(function (a) {
            return String(a).toLowerCase();
          });
          var areaOk = activeArea === 'all' || lowerAreas.indexOf(activeArea) !== -1;
          var queryOk = !latestQuery || (item.searchText || '').indexOf(latestQuery) !== -1;
          if (areaOk && queryOk) {
            matched.push(item);
          }
        }

        if (pageCardsWrap) {
          pageCardsWrap.classList.add('hidden');
        }
        crossPageWrap.innerHTML = matched.map(renderCrossPageMatchCard).join('');
        crossPageWrap.classList.toggle('hidden', matched.length === 0);

        if (emptyEl) {
          emptyEl.classList.toggle('hidden', matched.length !== 0);
        }
        if (statusEl) {
          statusEl.textContent =
            'Showing ' +
            matched.length +
            ' of ' +
            (entries.length || totalAllPages) +
            ' studio updates across all pages';
        }
      });
    }

    /* Listen for clicks on Area filter pills (`All`, `Websites`, `Books & Crossroads`, etc.). */
    for (var j = 0; j < areaPills.length; j++) {
      areaPills[j].addEventListener('click', function (event) {
        activeArea = (event.currentTarget.getAttribute('data-area-pill') || 'all').toLowerCase();
        for (var k = 0; k < areaPills.length; k++) {
          var isSelected =
            (areaPills[k].getAttribute('data-area-pill') || '').toLowerCase() === activeArea;
          areaPills[k].setAttribute('aria-pressed', isSelected ? 'true' : 'false');
        }
        applyFilters();
      });
    }

    /* Filter instantaneously on every keystroke inside `#dispatch-search-input`. */
    if (searchInput) {
      searchInput.addEventListener('input', applyFilters);
    }

    /* Reset button restores `All` areas and clears the search box with focus return. */
    if (clearBtn) {
      clearBtn.addEventListener('click', function () {
        activeArea = 'all';
        if (searchInput) {
          searchInput.value = '';
          searchInput.focus();
        }
        for (var k = 0; k < areaPills.length; k++) {
          var isAll = (areaPills[k].getAttribute('data-area-pill') || '') === 'all';
          areaPills[k].setAttribute('aria-pressed', isAll ? 'true' : 'false');
        }
        applyFilters();
      });
    }
  }

  /**
   * Wires up the native HTML `<dialog id="dispatch-lightbox">` modal viewer so
   * visitors can inspect any dispatch plate uncropped at full resolution and
   * step forward/backward across multi-plate galleries using buttons or arrow keys.
   */
  function initDispatchLightbox() {
    var dialog = document.getElementById('dispatch-lightbox');
    var imgEl = document.getElementById('dispatch-lightbox-img');
    var captionEl = document.getElementById('dispatch-lightbox-caption');
    var counterEl = document.getElementById('dispatch-lightbox-counter');
    var closeBtn = document.getElementById('dispatch-lightbox-close');
    var prevBtn = document.getElementById('dispatch-lightbox-prev');
    var nextBtn = document.getElementById('dispatch-lightbox-next');

    if (!dialog || !imgEl || typeof dialog.showModal !== 'function') {
      return;
    }

    var activeGroupTriggers = [];
    var activeIndex = 0;
    var lastFocusedTrigger = null;

    /**
     * Loads the plate at `index` inside `activeGroupTriggers` into the `<dialog>`.
     */
    function showSlide(index) {
      if (!activeGroupTriggers.length) {
        return;
      }
      var count = activeGroupTriggers.length;
      activeIndex = ((index % count) + count) % count;
      var trigger = activeGroupTriggers[activeIndex];

      var src = trigger.getAttribute('data-lightbox-src') || '';
      var alt = trigger.getAttribute('data-lightbox-alt') || '';
      var caption = trigger.getAttribute('data-lightbox-caption') || alt;
      var width = trigger.getAttribute('data-lightbox-width');
      var height = trigger.getAttribute('data-lightbox-height');

      imgEl.setAttribute('src', src);
      imgEl.setAttribute('alt', alt);
      if (width && height) {
        imgEl.setAttribute('width', width);
        imgEl.setAttribute('height', height);
      }

      if (captionEl) {
        captionEl.textContent = caption;
      }
      if (counterEl) {
        counterEl.textContent =
          count > 1 ? 'Plate ' + (activeIndex + 1) + ' of ' + count : 'Dispatch Plate';
      }

      var hasMultiple = count > 1;
      if (prevBtn) {
        prevBtn.classList.toggle('hidden', !hasMultiple);
      }
      if (nextBtn) {
        nextBtn.classList.toggle('hidden', !hasMultiple);
      }
    }

    /**
     * Opens the modal `<dialog>` for the clicked `[data-lightbox-open]` button.
     */
    function openFromTrigger(trigger) {
      lastFocusedTrigger = trigger;
      var groupName = trigger.getAttribute('data-lightbox-group') || '';
      if (groupName) {
        var nodes = document.querySelectorAll(
          '[data-lightbox-open][data-lightbox-group="' + groupName.replace(/"/g, '\\"') + '"]'
        );
        activeGroupTriggers = Array.prototype.slice.call(nodes);
        var foundIdx = activeGroupTriggers.indexOf(trigger);
        activeIndex = foundIdx >= 0 ? foundIdx : 0;
      } else {
        activeGroupTriggers = [trigger];
        activeIndex = 0;
      }

      showSlide(activeIndex);
      if (!dialog.open) {
        dialog.showModal();
      }
      if (closeBtn) {
        closeBtn.focus();
      }
    }

    /* Delegate clicks from any `.dispatch-lightbox-trigger` button on the page. */
    document.addEventListener('click', function (event) {
      var trigger = event.target.closest ? event.target.closest('[data-lightbox-open]') : null;
      if (trigger) {
        event.preventDefault();
        openFromTrigger(trigger);
      }
    });

    if (closeBtn) {
      closeBtn.addEventListener('click', function () {
        dialog.close();
      });
    }

    if (prevBtn) {
      prevBtn.addEventListener('click', function () {
        showSlide(activeIndex - 1);
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener('click', function () {
        showSlide(activeIndex + 1);
      });
    }

    /* Clicking the dark backdrop outside `.dispatch-lightbox-frame` closes cleanly. */
    dialog.addEventListener('click', function (event) {
      if (event.target === dialog) {
        dialog.close();
      }
    });

    /* Support Left / Right keyboard arrow stepping while the lightbox is open. */
    dialog.addEventListener('keydown', function (event) {
      if (activeGroupTriggers.length <= 1) {
        return;
      }
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        showSlide(activeIndex - 1);
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        showSlide(activeIndex + 1);
      }
    });

    /* Return keyboard focus to the exact plate button the reader opened from. */
    dialog.addEventListener('close', function () {
      imgEl.removeAttribute('src');
      if (lastFocusedTrigger && typeof lastFocusedTrigger.focus === 'function') {
        lastFocusedTrigger.focus();
      }
    });
  }

  /* Boot enhancements as soon as the HTML DOM is parsed. */
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      initLampSwitcher();
      initDispatchFilter();
      initDispatchLightbox();
    });
  } else {
    initLampSwitcher();
    initDispatchFilter();
    initDispatchLightbox();
  }
})();
