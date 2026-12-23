(function () {
  'use strict';

  var YT_THUMB = 'https://i.ytimg.com/vi/';
  var YT_EMBED = 'https://www.youtube-nocookie.com/embed/';
  var VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;

  // Semua pencarian berjalan di halaman ini. Tidak ada tab baru.
  var PIPED_FAST = 'https://api.piped.private.coffee';
  var PIPED_ALT = 'https://pipedapi.ducks.party';
  var INV_FAST = 'https://invidious.f5.si';
  var VIDEO_APIS = [
    { kind: 'piped', base: 'https://api.piped.private.coffee' },
    { kind: 'piped', base: 'https://pipedapi.ducks.party' },
    { kind: 'invidious', base: 'https://invidious.f5.si' }
  ];
  var VIDEO_MAX = 40;
  var MUSIC_MAX = 30;

  function safeHttps(url, hosts) {
    if (typeof url !== 'string' || url.indexOf('https://') !== 0) return '';
    var host;
    try {
      host = new URL(url).hostname;
    } catch (_) {
      return '';
    }
    for (var i = 0; i < hosts.length; i += 1) {
      var h = hosts[i];
      if (host === h || host.slice(-(h.length + 1)) === '.' + h) return url;
    }
    return '';
  }

  function formatTime(sec) {
    var total = Math.max(0, Math.round(Number(sec) || 0));
    var m = Math.floor(total / 60);
    var s = total % 60;
    return m + ':' + (s < 10 ? '0' : '') + s;
  }

  function fetchJson(url, timeoutMs) {
    return new Promise(function (resolve, reject) {
      var done = false;
      var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      var timer = setTimeout(function () {
        if (done) return;
        done = true;
        if (ctrl) ctrl.abort();
        reject(new Error('timeout'));
      }, timeoutMs);
      fetch(url, ctrl ? { signal: ctrl.signal } : undefined)
        .then(function (res) {
          if (!res.ok) throw new Error('http ' + res.status);
          return res.json();
        })
        .then(function (data) {
          if (done) return;
          done = true;
          clearTimeout(timer);
          resolve(data);
        })
        .catch(function (err) {
          if (done) return;
          done = true;
          clearTimeout(timer);
          reject(err);
        });
    });
  }

  var jsonpSeq = 0;
  function fetchJsonp(baseUrl, callbackParam, timeoutMs) {
    return new Promise(function (resolve, reject) {
      var name = '__ayoMediaCb' + (jsonpSeq += 1) + '_' + Date.now();
      var script = document.createElement('script');
      var done = false;
      var timer;

      function finish(isOk, value) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        try {
          delete window[name];
        } catch (_) {
          window[name] = undefined;
        }
        if (script.parentNode) script.parentNode.removeChild(script);
        if (isOk) resolve(value);
        else reject(value);
      }

      window[name] = function (data) {
        finish(true, data);
      };
      timer = setTimeout(function () {
        finish(false, new Error('timeout'));
      }, timeoutMs);
      script.onerror = function () {
        finish(false, new Error('network'));
      };
      script.src = baseUrl + '&' + callbackParam + '=' + name;
      document.body.appendChild(script);
    });
  }

  function searchDeezer(query) {
    var url = 'https://api.deezer.com/search?q=' + encodeURIComponent(query) + '&limit=25&output=jsonp';
    return fetchJsonp(url, 'callback', 8000).then(function (data) {
      var list = data && Array.isArray(data.data) ? data.data : [];
      var items = [];
      list.forEach(function (raw) {
        if (!raw) return;
        var preview = safeHttps(raw.preview, ['dzcdn.net']);
        if (!preview) return;
        items.push({
          title: String(raw.title || ''),
          artist: String(raw.artist && raw.artist.name || ''),
          duration: Number(raw.duration) || 0,
          preview: preview,
          cover: safeHttps(raw.album && raw.album.cover_medium, ['dzcdn.net', 'deezer.com'])
        });
      });
      return items.filter(function (item) {
        return item.title.length > 0;
      });
    });
  }

  function searchItunes(query) {
    var url = 'https://itunes.apple.com/search?term=' + encodeURIComponent(query) + '&media=music&entity=song&limit=25';
    return fetchJson(url, 8000).then(function (data) {
      var list = data && Array.isArray(data.results) ? data.results : [];
      var items = [];
      list.forEach(function (raw) {
        if (!raw) return;
        var preview = safeHttps(raw.previewUrl, ['apple.com', 'mzstatic.com']);
        if (!preview) return;
        var cover = safeHttps(raw.artworkUrl100, ['mzstatic.com', 'apple.com']);
        if (cover) cover = cover.replace('100x100bb', '300x300bb');
        items.push({
          title: String(raw.trackName || ''),
          artist: String(raw.artistName || ''),
          duration: (Number(raw.trackTimeMillis) || 0) / 1000,
          preview: preview,
          cover: cover
        });
      });
      return items.filter(function (item) {
        return item.title.length > 0;
      });
    });
  }

  function normText(value) {
    return String(value || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  }

  function musicKey(item) {
    return normText(item.title) + '|' + normText(item.artist);
  }

  // Gabungkan hasil Deezer dan iTunes supaya pilihan lagu banyak.
  function searchMusic(query) {
    return Promise.all([
      searchDeezer(query).catch(function () { return []; }),
      searchItunes(query).catch(function () { return []; })
    ]).then(function (lists) {
      var seen = {};
      var out = [];
      for (var i = 0; i < lists.length; i += 1) {
        var list = lists[i] || [];
        for (var j = 0; j < list.length; j += 1) {
          var item = list[j];
          var key = musicKey(item);
          if (!item.title || seen[key]) continue;
          seen[key] = true;
          out.push(item);
          if (out.length >= MUSIC_MAX) return out;
        }
      }
      return out;
    });
  }

  function searchPiped(base, query) {
    var url = base + '/search?q=' + encodeURIComponent(query) + '&filter=videos';
    return fetchJson(url, 7000).then(function (data) {
      var list = data && Array.isArray(data.items) ? data.items : [];
      var items = [];
      list.forEach(function (raw) {
        if (!raw || raw.type !== 'stream') return;
        var match = /[?&]v=([A-Za-z0-9_-]{11})/.exec(String(raw.url || ''));
        if (!match) return;
        items.push({
          id: match[1],
          title: String(raw.title || ''),
          author: String(raw.uploaderName || ''),
          duration: Number(raw.duration) || 0
        });
      });
      return items;
    });
  }

  function searchInvidious(base, query, page) {
    var url = base + '/api/v1/search?q=' + encodeURIComponent(query) + '&type=video';
    if (page && page > 1) url += '&page=' + page;
    return fetchJson(url, 7000).then(function (data) {
      if (!Array.isArray(data)) throw new Error('bad data');
      var items = [];
      data.forEach(function (raw) {
        if (!raw || raw.type !== 'video') return;
        var id = String(raw.videoId || '');
        if (!VIDEO_ID_RE.test(id)) return;
        items.push({
          id: id,
          title: String(raw.title || ''),
          author: String(raw.author || ''),
          duration: Number(raw.lengthSeconds) || 0
        });
      });
      return items;
    });
  }

  function mergeVideoLists(lists, limit) {
    var seen = {};
    var out = [];
    for (var i = 0; i < lists.length; i += 1) {
      var list = lists[i] || [];
      for (var j = 0; j < list.length; j += 1) {
        var item = list[j];
        if (!item || !VIDEO_ID_RE.test(item.id) || seen[item.id]) continue;
        seen[item.id] = true;
        out.push(item);
        if (out.length >= limit) return out;
      }
    }
    return out;
  }

  function fallbackVideos(query) {
    var index = 0;
    function next() {
      if (index >= VIDEO_APIS.length) return Promise.reject(new Error('all failed'));
      var api = VIDEO_APIS[index];
      index += 1;
      var run = api.kind === 'piped'
        ? searchPiped
        : function (base, q) { return searchInvidious(base, q, 1); };
      return run(api.base, query).then(function (items) {
        if (items.length) return items;
        return next();
      }).catch(function () {
        return next();
      });
    }
    return next();
  }

  // Ambil banyak pilihan: dua halaman Invidious dan dua Piped, lalu digabung.
  // Hasil yang sudah masuk dipakai setelah maxWaitMs supaya tidak menunggu terlalu lama.
  function searchVideos(query, maxWaitMs) {
    var sources = [
      function () { return searchInvidious(INV_FAST, query, 1); },
      function () { return searchInvidious(INV_FAST, query, 2); },
      function () { return searchPiped(PIPED_FAST, query); },
      function () { return searchPiped(PIPED_ALT, query); }
    ];
    var waitMs = maxWaitMs || 3500;
    return new Promise(function (resolve, reject) {
      var lists = [];
      for (var i = 0; i < sources.length; i += 1) lists.push([]);
      var finished = 0;
      var settled = false;

      function settle() {
        if (settled) return;
        settled = true;
        clearTimeout(deadline);
        var items = mergeVideoLists(lists, VIDEO_MAX);
        if (items.length) {
          resolve(items);
          return;
        }
        fallbackVideos(query).then(resolve, reject);
      }

      var deadline = setTimeout(function () {
        if (!settled && mergeVideoLists(lists, 1).length) settle();
      }, waitMs);

      sources.forEach(function (run, idx) {
        Promise.resolve()
          .then(run)
          .then(function (items) {
            lists[idx] = items || [];
          }, function () {
            lists[idx] = [];
          })
          .then(function () {
            finished += 1;
            if (finished >= sources.length) settle();
          });
      });
    });
  }

  // Untuk tombol lagu: pakai sumber tercepat yang memberi hasil.
  function firstVideos(query) {
    var runs = [
      searchPiped(PIPED_ALT, query),
      searchInvidious(INV_FAST, query, 1),
      searchPiped(PIPED_FAST, query)
    ];
    return new Promise(function (resolve, reject) {
      var pending = runs.length;
      var settled = false;
      runs.forEach(function (run) {
        Promise.resolve(run)
          .then(function (items) {
            if (settled) return;
            if (items && items.length) {
              settled = true;
              resolve(items);
              return;
            }
            pending -= 1;
            if (pending === 0) reject(new Error('empty'));
          }, function () {
            pending -= 1;
            if (!settled && pending === 0) reject(new Error('failed'));
          });
      });
    });
  }

  // Cari video yang cocok untuk sebuah lagu. Kosongkan jika tidak ada yang cocok.
  function pickVideoForMusic(item, candidates) {
    var songNorm = normText(item.title);
    var artistNorm = normText(item.artist);
    var words = songNorm.split(' ').filter(function (w) { return w.length > 1; });
    var best = null;
    var bestScore = 0;
    for (var i = 0; i < candidates.length; i += 1) {
      var video = candidates[i];
      var vNorm = normText(video.title);
      if (!vNorm) continue;
      var score = 0;
      if (songNorm.length >= 3 && vNorm.indexOf(songNorm) !== -1) {
        score = 1;
      } else if (words.length) {
        var hits = 0;
        for (var w = 0; w < words.length; w += 1) {
          if (vNorm.indexOf(words[w]) !== -1) hits += 1;
        }
        score = hits / words.length;
        if (score < 0.6) continue;
      } else {
        continue;
      }
      if (artistNorm && vNorm.indexOf(artistNorm) !== -1) score += 0.5;
      // Hasil yang lebih atas dari pencarian YouTube lebih diutamakan.
      score += (candidates.length - i) / (candidates.length * 1000);
      if (score > bestScore) {
        bestScore = score;
        best = video;
      }
    }
    return best;
  }

  var dock = null;
  var dockTitle = null;
  var dockBody = null;

  // Panel mini musik di bawah layar. Panel ini tetap ada walau pencarian ditutup.
  function ensureDock() {
    if (dock) return;
    dock = document.createElement('div');
    dock.className = 'media-dock';
    dock.hidden = true;
    dock.setAttribute('role', 'region');
    dock.setAttribute('aria-label', 'Musik yang sedang diputar');

    var head = document.createElement('div');
    head.className = 'media-dock-head';
    dockTitle = document.createElement('p');
    dockTitle.className = 'media-dock-title';
    var stop = document.createElement('button');
    stop.type = 'button';
    stop.className = 'media-dock-stop';
    stop.textContent = '⏹ Hentikan';
    stop.setAttribute('aria-label', 'Hentikan musik');
    stop.addEventListener('click', function () {
      stopDock();
    });
    head.appendChild(dockTitle);
    head.appendChild(stop);

    dockBody = document.createElement('div');
    dockBody.className = 'media-dock-body';

    dock.appendChild(head);
    dock.appendChild(dockBody);
    document.body.appendChild(dock);
  }

  function stopDock() {
    if (!dock) return;
    dockBody.innerHTML = '';
    dockTitle.textContent = '';
    dock.hidden = true;
  }

  function playMusicInDock(item, video) {
    ensureDock();
    dockBody.innerHTML = '';
    dockTitle.textContent = item.title + (item.artist ? ' — ' + item.artist : '');
    if (video) {
      var frame = document.createElement('iframe');
      frame.className = 'media-frame';
      frame.src = YT_EMBED + video.id + '?autoplay=1&rel=0';
      frame.title = video.title || item.title;
      frame.allow = 'autoplay; encrypted-media; picture-in-picture';
      frame.allowFullscreen = true;
      frame.referrerPolicy = 'strict-origin-when-cross-origin';
      dockBody.appendChild(frame);
    } else {
      var audio = document.createElement('audio');
      audio.controls = true;
      audio.autoplay = true;
      audio.preload = 'none';
      audio.src = item.preview;
      dockBody.appendChild(audio);
      var playing = audio.play();
      if (playing && playing.catch) playing.catch(function () {});
    }
    dock.hidden = false;
  }

  window.AyoMedia = { stop: stopDock };

  function initPanel(panel) {
    var input = panel.querySelector('.media-input');
    var tabsBox = panel.querySelector('.media-links');
    var msg = panel.querySelector('[data-media-msg]');
    var results = panel.querySelector('[data-media-results]');
    var player = panel.querySelector('[data-media-player]');
    var submitBtn = panel.querySelector('[data-media-submit]');
    if (!input || !results || !player) return;

    var source = 'video';
    var seq = 0;
    var playSeq = 0;
    var msgKey = '';
    var videoCache = {};

    function text(key) {
      var el = panel.querySelector('[data-media-text="' + key + '"]');
      return el ? el.textContent.trim() : '';
    }

    function showMsg(key) {
      msgKey = key;
      if (!msg) return;
      msg.textContent = text(key);
      msg.hidden = !msg.textContent;
    }

    function hideMsg() {
      msgKey = '';
      if (msg) {
        msg.hidden = true;
        msg.textContent = '';
      }
    }

    function stopPlayback() {
      playSeq += 1;
      player.innerHTML = '';
      player.hidden = true;
      hideMsg();
      var active = results.querySelectorAll('.media-item.is-active');
      for (var i = 0; i < active.length; i += 1) active[i].classList.remove('is-active');
    }
    panel._mediaStop = stopPlayback;

    function makeItem(kind, item) {
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'media-item';

      var thumb;
      var imageUrl = kind === 'video' && item.id && VIDEO_ID_RE.test(item.id)
        ? YT_THUMB + item.id + '/mqdefault.jpg'
        : item.cover;
      if (imageUrl) {
        thumb = document.createElement('img');
        thumb.className = 'media-thumb';
        thumb.alt = '';
        thumb.loading = 'lazy';
        thumb.src = imageUrl;
      } else {
        thumb = document.createElement('span');
        thumb.className = 'media-thumb media-thumb-art';
        thumb.setAttribute('aria-hidden', 'true');
        thumb.textContent = '🎵';
      }

      var info = document.createElement('span');
      info.className = 'media-item-info';
      var title = document.createElement('span');
      title.className = 'media-item-title';
      title.textContent = item.title;
      var meta = document.createElement('span');
      meta.className = 'media-item-meta';
      if (kind === 'video') {
        meta.textContent = (item.author ? item.author + ' · ' : '') + formatTime(item.duration);
      } else {
        meta.textContent = (item.artist ? item.artist + ' · ' : '') + '0:30';
      }
      info.appendChild(title);
      info.appendChild(meta);

      button.appendChild(thumb);
      button.appendChild(info);
      return button;
    }

    function playVideo(item, button) {
      stopDock();
      stopPlayback();
      var frame = document.createElement('iframe');
      frame.className = 'media-frame';
      frame.src = YT_EMBED + item.id + '?autoplay=1&rel=0';
      frame.title = item.title;
      frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      frame.allowFullscreen = true;
      frame.referrerPolicy = 'strict-origin-when-cross-origin';
      player.appendChild(frame);
      player.hidden = false;
      button.classList.add('is-active');
    }

    function findMusicVideo(item) {
      var key = musicKey(item);
      if (Object.prototype.hasOwnProperty.call(videoCache, key)) {
        return Promise.resolve(videoCache[key]);
      }
      var query = (item.title + (item.artist ? ' ' + item.artist : '')).trim();
      function pickFrom(q, waitMs) {
        var job = waitMs ? searchVideos(q, waitMs) : firstVideos(q);
        return job.then(function (videos) {
          return pickVideoForMusic(item, videos);
        }).catch(function () {
          return null;
        });
      }
      return pickFrom(query).then(function (found) {
        if (found) return found;
        // Coba dengan judul lagu saja kalau nama penyanyi membuat hasil tidak cocok.
        if (item.artist) {
          return pickFrom(item.title).then(function (found2) {
            if (found2) return found2;
            return pickFrom(query, 2600);
          });
        }
        return pickFrom(query, 2600);
      }).then(function (found) {
        if (found) videoCache[key] = found;
        return found;
      });
    }

    // Lagu yang dipilih diputar di panel mini. Kalau lagunya punya video, videonya
    // yang diputar. Panel mini tetap berbunyi walau pencarian ditutup.
    function chooseMusic(item, button) {
      stopPlayback();
      var myPlay = playSeq;
      button.classList.add('is-active');
      showMsg('loading');
      findMusicVideo(item).then(function (video) {
        if (myPlay !== playSeq) return;
        hideMsg();
        playMusicInDock(item, video);
      });
    }

    function renderResults(kind, items) {
      results.innerHTML = '';
      items.forEach(function (item) {
        var button = makeItem(kind, item);
        button.addEventListener('click', function () {
          if (kind === 'video') playVideo(item, button);
          else chooseMusic(item, button);
        });
        results.appendChild(button);
      });
    }

    function search(query) {
      stopPlayback();
      results.innerHTML = '';
      var mySeq = (seq += 1);
      var kind = source;
      showMsg('loading');
      var job = kind === 'video' ? searchVideos(query) : searchMusic(query);
      job.then(function (items) {
        if (mySeq !== seq) return;
        if (!items || !items.length) {
          showMsg('noresult');
          return;
        }
        hideMsg();
        renderResults(kind, items);
      }).catch(function () {
        if (mySeq !== seq) return;
        showMsg('error');
      });
    }

    var tabs = tabsBox ? tabsBox.querySelectorAll('[data-media-source]') : [];
    function setSource(next) {
      if (next !== 'video' && next !== 'music') return;
      if (next === source) return;
      source = next;
      for (var i = 0; i < tabs.length; i += 1) {
        tabs[i].setAttribute('aria-pressed', tabs[i].dataset.mediaSource === source ? 'true' : 'false');
      }
      seq += 1;
      stopPlayback();
      results.innerHTML = '';
      var query = input.value.trim();
      if (query) search(query);
      else hideMsg();
    }
    for (var t = 0; t < tabs.length; t += 1) {
      (function (tab) {
        tab.addEventListener('click', function () {
          setSource(tab.dataset.mediaSource);
        });
      })(tabs[t]);
    }

    function submit() {
      var query = input.value.trim();
      if (!query) {
        showMsg('empty');
        input.focus();
        return;
      }
      search(query);
    }

    input.addEventListener('input', function () {
      if (msgKey === 'empty' && input.value.trim()) hideMsg();
    });
    input.addEventListener('keydown', function (event) {
      if (event.key !== 'Enter') return;
      event.preventDefault();
      submit();
    });
    if (submitBtn) submitBtn.addEventListener('click', submit);
  }

  function stopPanel(overlay) {
    var panel = overlay.querySelector('[data-media-panel]');
    if (panel && panel._mediaStop) panel._mediaStop();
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

    function closeOverlay(overlay) {
      if (!overlay || overlay.hidden) return;
      overlay.hidden = true;
      stopPanel(overlay);
    }

    var closers = document.querySelectorAll('[data-media-close]');
    for (var j = 0; j < closers.length; j += 1) {
      closers[j].addEventListener('click', function () {
        closeOverlay(this.closest('[data-media-overlay]'));
      });
    }

    var overlays = document.querySelectorAll('[data-media-overlay]');
    for (var k = 0; k < overlays.length; k += 1) {
      overlays[k].addEventListener('click', function (event) {
        if (event.target === this) closeOverlay(this);
      });
    }

    document.addEventListener('keydown', function (event) {
      if (event.key !== 'Escape') return;
      var open = document.querySelectorAll('[data-media-overlay]:not([hidden])');
      for (var m = 0; m < open.length; m += 1) closeOverlay(open[m]);
    });
  }

  var panels = document.querySelectorAll('[data-media-panel]');
  for (var p = 0; p < panels.length; p += 1) initPanel(panels[p]);
  initOverlays();
})();
