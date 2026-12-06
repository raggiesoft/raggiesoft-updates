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
   * Wires up instant client-side keyword search and area pill filtering on the
   * main reverse-chronological dispatch stream (`/`).
   */
  function initDispatchFilter() {
    var searchInput = document.getElementById('dispatch-search-input');
    var clearBtn = document.getElementById('dispatch-clear-btn');
    var statusEl = document.getElementById('dispatch-filter-status');
    var emptyEl = document.getElementById('dispatch-empty-state');
    var cards = document.querySelectorAll('[data-dispatch-card]');
    var areaPills = document.querySelectorAll('[data-area-pill]');

    /* Only run filter wiring on pages that actually render the dispatch stream. */
    if (!cards.length) {
      return;
    }

    var activeArea = 'all';

    /**
     * Evaluates every `<article data-dispatch-card>` against both `activeArea`
     * and the lowercase search query, toggling `.hidden` and updating `statusEl`.
     */
    function applyFilters() {
      var rawQuery = searchInput ? searchInput.value.trim().toLowerCase() : '';
      var visibleCount = 0;
      var totalCount = cards.length;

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
        if (activeArea === 'all' && !rawQuery) {
          statusEl.textContent = 'Showing all ' + totalCount + ' studio updates (newest first)';
        } else {
          statusEl.textContent =
            'Showing ' + visibleCount + ' of ' + totalCount + ' studio updates';
        }
      }

      if (emptyEl) {
        if (visibleCount === 0) {
          emptyEl.classList.remove('hidden');
        } else {
          emptyEl.classList.add('hidden');
        }
      }

      if (clearBtn) {
        if (activeArea !== 'all' || rawQuery.length > 0) {
          clearBtn.classList.remove('hidden');
        } else {
          clearBtn.classList.add('hidden');
        }
      }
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
