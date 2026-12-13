(() => {
  'use strict';

  if (window.__twitchCommunityLinkFinderExtension) return;
  window.__twitchCommunityLinkFinderExtension = true;

  let linksOnly = false;
  let searchTerm = '';
  let observerTimer;
  const originalStyles = new WeakMap();

  function findList() {
    return [...document.querySelectorAll('.message-list.mod-logs-entry-list')]
      .filter(el => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0 &&
               r.right > window.innerWidth * 0.55;
      })
      .sort((a, b) =>
        b.getBoundingClientRect().width - a.getBoundingClientRect().width
      )[0] || null;
  }

  function getLinks(row) {
    const found = new Set();

    row.querySelectorAll('a[href]').forEach(a => {
      try {
        const url = new URL(a.href);
        if (
          ['http:', 'https:'].includes(url.protocol) &&
          !/(^|\.)twitch\.tv$/i.test(url.hostname)
        ) {
          found.add(a.href);
        }
      } catch (_) {}
    });

    const matches = (row.innerText || '').match(
      /https?:\/\/[^\s<>"']+|www\.[^\s<>"']+/gi
    ) || [];

    matches.forEach(url => found.add(url.replace(/[),.!?]+$/, '')));
    return [...found];
  }

  const host = document.createElement('div');
  host.id = 'twitch-community-link-finder-extension';
  const shadow = host.attachShadow({ mode: 'open' });

  shadow.innerHTML = `
    <style>
      * { box-sizing: border-box; }
      .toolbar {
        position: relative;
        z-index: 10;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 7px;
        padding: 10px;
        margin: 5px 0;
        background: #18181b;
        border: 1px solid #3f3f46;
        border-radius: 6px;
        color: white;
        font: 13px Arial, sans-serif;
      }
      .heading { width: 100%; font-size: 13px; font-weight: 600; }
      input {
        flex: 1; min-width: 120px; padding: 9px;
        background: #29292e; color: white;
        border: 1px solid #555; border-radius: 5px; outline: none;
      }
      button {
        padding: 9px 11px; border: 1px solid #555; border-radius: 5px;
        background: #303036; color: white; cursor: pointer;
        font-weight: 500;
      }
      button.active { background: #5c2b9a; border-color: #8b5cf6; }
      button:hover { background: #414149; }
      button.active:hover { background: #6d35b5; }
      .status { width: 100%; color: #bdbdc7; font-size: 11px; }
    </style>
    <div class="toolbar">
      <div class="heading">Community Link Finder</div>
      <input id="search" placeholder="Search usernames, messages or URLs...">
      <button id="links">Links only</button>
      <button id="all" class="active">Show all</button>
      <button id="refresh" title="Rescan messages">Scan</button>
      <div class="status" id="status">Waiting for messages...</div>
    </div>
  `;

  const $ = id => shadow.getElementById(id);

  function restoreRow(row) {
    const saved = originalStyles.get(row);
    if (!saved) return;
    if (saved.display) {
      row.style.setProperty('display', saved.display, saved.priority);
    } else {
      row.style.removeProperty('display');
    }
  }

  function scan() {
    const list = findList();

    if (!list) {
      $('status').textContent = 'Open a Community profile and select Messages.';
      return;
    }

    if (host.parentElement !== list.parentElement || host.nextElementSibling !== list) {
      list.parentElement.insertBefore(host, list);
    }

    const messages = [...list.querySelectorAll('.vcml-message')];
    let linkMessages = 0;
    let visibleMessages = 0;

    messages.forEach(row => {
      if (!originalStyles.has(row)) {
        originalStyles.set(row, {
          display: row.style.getPropertyValue('display'),
          priority: row.style.getPropertyPriority('display')
        });
      }

      const urls = getLinks(row);
      const hasLink = urls.length > 0;
      if (hasLink) linkMessages++;

      const text = (row.innerText || '').toLowerCase();
      const matchesSearch = !searchTerm ||
        text.includes(searchTerm) ||
        urls.join(' ').toLowerCase().includes(searchTerm);

      const show = (!linksOnly || hasLink) && matchesSearch;

      if (show) {
        restoreRow(row);
        visibleMessages++;
      } else {
        row.style.setProperty('display', 'none', 'important');
      }

      row.querySelectorAll('a[href]').forEach(a => {
        if (hasLink) {
          a.style.setProperty('color', '#bf94ff', 'important');
          a.style.setProperty('text-decoration', 'underline', 'important');
        }
      });
    });

    $('status').textContent =
      `${visibleMessages} shown · ${linkMessages} with links · ${messages.length} scanned`;
  }

  $('links').addEventListener('click', () => {
    linksOnly = !linksOnly;
    $('links').classList.toggle('active', linksOnly);
    $('all').classList.toggle('active', !linksOnly);
    scan();
  });

  $('all').addEventListener('click', () => {
    linksOnly = false;
    searchTerm = '';
    $('search').value = '';
    $('links').classList.remove('active');
    $('all').classList.add('active');
    scan();
  });

  $('refresh').addEventListener('click', scan);
  $('search').addEventListener('input', e => {
    searchTerm = e.target.value.toLowerCase();
    scan();
  });

  document.body.appendChild(host);

  const observer = new MutationObserver(() => {
    clearTimeout(observerTimer);
    observerTimer = setTimeout(scan, 300);
  });

  observer.observe(document.body, { childList: true, subtree: true });
  window.addEventListener('resize', scan);
  scan();

  console.log('Twitch Community Link Finder loaded');
})();
