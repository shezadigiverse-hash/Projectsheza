(function () {
  'use strict';

  var SERVICES = [
    { id: 'youtube', name: 'YouTube', icon: '▶️', url: function (q) { return 'https://www.youtube.com/results?search_query=' + q; } },
    { id: 'google', name: 'Google', icon: '🔍', url: function (q) { return 'https://www.google.com/search?q=' + q; } },
    { id: 'spotify', name: 'Spotify', icon: '🎧', url: function (q) { return 'https://open.spotify.com/search/' + q; } },
    { id: 'tiktok', name: 'TikTok', icon: '🎵', url: function (q) { return 'https://www.tiktok.com/search?q=' + q; } }
  ];

  function serviceById(id) {
    for (var i = 0; i < SERVICES.length; i += 1) {
      if (SERVICES[i].id === id) return SERVICES[i];
    }
    return null;
  }

  function initPanel(panel) {
    var input = panel.querySelector('.media-input');
    var links = panel.querySelector('.media-links');
    var msg = panel.querySelector('[data-media-msg]');
    if (!input || !links) return;

    SERVICES.forEach(function (service) {
      var link = document.createElement('a');
      link.className = 'media-link';
      link.dataset.service = service.id;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.href = '#';
      link.setAttribute('aria-disabled', 'true');
      link.innerHTML = '<span aria-hidden="true">' + service.icon + '</span><span>' + service.name + '</span>';
      link.addEventListener('click', function (event) {
        if (!input.value.trim()) {
          event.preventDefault();
          if (msg) msg.hidden = false;
          input.focus();
        }
      });
      links.appendChild(link);
    });

    function update() {
      var query = input.value.trim();
      var encoded = encodeURIComponent(query);
      var ready = query.length > 0;
      var items = links.querySelectorAll('.media-link');
      for (var i = 0; i < items.length; i += 1) {
        var link = items[i];
        var service = serviceById(link.dataset.service);
        if (!service) continue;
        if (ready) {
          link.href = service.url(encoded);
          link.dataset.ready = 'true';
          link.setAttribute('aria-disabled', 'false');
        } else {
          link.href = '#';
          delete link.dataset.ready;
          link.setAttribute('aria-disabled', 'true');
        }
      }
      if (msg && ready) msg.hidden = true;
    }

    input.addEventListener('input', update);
    input.addEventListener('keydown', function (event) {
      if (event.key !== 'Enter') return;
      event.preventDefault();
      var query = input.value.trim();
      if (!query) {
        if (msg) msg.hidden = false;
        input.focus();
        return;
      }
      window.open(SERVICES[0].url(encodeURIComponent(query)), '_blank', 'noopener');
    });
    update();
  }

  function initOverlays() {
    var openers = document.querySelectorAll('[data-media-open]');
    for (var i = 0; i < openers.length; i += 1) {
      openers[i].addEventListener('click', function () {
        var overlay = document.getElementById(this.dataset.mediaOpen);
        if (!overlay) return;
        overlay.hidden = false;
        var input = overlay.querySelector('.media-input');
        if (input) input.focus();
      });
    }

    var closers = document.querySelectorAll('[data-media-close]');
    for (var j = 0; j < closers.length; j += 1) {
      closers[j].addEventListener('click', function () {
        var overlay = this.closest('[data-media-overlay]');
        if (overlay) overlay.hidden = true;
      });
    }

    var overlays = document.querySelectorAll('[data-media-overlay]');
    for (var k = 0; k < overlays.length; k += 1) {
      overlays[k].addEventListener('click', function (event) {
        if (event.target === this) this.hidden = true;
      });
    }

    document.addEventListener('keydown', function (event) {
      if (event.key !== 'Escape') return;
      var open = document.querySelectorAll('[data-media-overlay]:not([hidden])');
      for (var m = 0; m < open.length; m += 1) open[m].hidden = true;
    });
  }

  var panels = document.querySelectorAll('[data-media-panel]');
  for (var p = 0; p < panels.length; p += 1) initPanel(panels[p]);
  initOverlays();
})();
