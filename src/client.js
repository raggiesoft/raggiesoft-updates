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

  /* Boot both enhancements as soon as the HTML DOM is parsed. */
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      initLampSwitcher();
      initDispatchFilter();
    });
  } else {
    initLampSwitcher();
    initDispatchFilter();
  }
})();
