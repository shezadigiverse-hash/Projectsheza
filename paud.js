(() => {
  'use strict';

  /* ---------- Pembantu ---------- */

  const $ = (id) => document.getElementById(id);
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const randomInt = (min, max) => min + Math.floor(Math.random() * (max - min + 1));
  const shuffle = (list) => {
    const copy = list.slice();
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  };

  /* ---------- Bintang ---------- */

  const STARS_KEY = 'ayoBelajar.stars.v1';
  let stars = loadStars();

  function loadStars() {
    try {
      const value = Number(localStorage.getItem(STARS_KEY));
      return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
    } catch (_) {
      return 0;
    }
  }

  function addStars(count) {
    stars += count;
    try {
      localStorage.setItem(STARS_KEY, String(stars));
    } catch (_) {
      /* abaikan */
    }
    $('starTotal').textContent = String(stars);
  }

  $('starTotal').textContent = String(stars);

  /* ---------- Efek suara ---------- */

  let audioCtx = null;

  function ensureAudio() {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!audioCtx && AudioCtor) {
      try {
        audioCtx = new AudioCtor();
      } catch (_) {
        audioCtx = null;
      }
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
  }

  function tone(freq, delay, duration, type, volume) {
    if (!audioCtx) return;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type || 'sine';
    osc.frequency.value = freq;
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    const start = audioCtx.currentTime + delay;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume || 0.16, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.start(start);
    osc.stop(start + duration + 0.03);
  }

  function soundTap() {
    ensureAudio();
    tone(520, 0, 0.07, 'sine', 0.08);
  }

  function soundCorrect() {
    ensureAudio();
    tone(660, 0, 0.12, 'sine', 0.16);
    tone(880, 0.1, 0.16, 'sine', 0.16);
    tone(1320, 0.2, 0.24, 'sine', 0.12);
  }

  function soundWrong() {
    ensureAudio();
    tone(240, 0, 0.18, 'triangle', 0.12);
    tone(180, 0.14, 0.24, 'triangle', 0.12);
  }

  function soundWin() {
    ensureAudio();
    [523, 659, 784, 1047].forEach((freq, index) => {
      tone(freq, index * 0.12, 0.22, 'sine', 0.15);
    });
  }

  document.addEventListener('pointerdown', ensureAudio, { once: true });

  /* ---------- Suara bicara (Text-to-Speech) ---------- */

  function speak(text) {
    if (!('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      const speech = langInfo().speech;
      utterance.lang = speech;
      utterance.rate = 0.85;
      utterance.pitch = 1.15;
      const voices = window.speechSynthesis.getVoices();
      const prefix = speech.split('-')[0].toLowerCase();
      const voice = voices.find((item) => item.lang.toLowerCase().startsWith(prefix));
      if (voice) utterance.voice = voice;
      window.speechSynthesis.speak(utterance);
    } catch (_) {
      /* abaikan */
    }
  }

  function stopSpeech() {
    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch (_) {
        /* abaikan */
      }
    }
  }

  /* ---------- Bahasa ---------- */

  const I18N = window.PAUD_I18N;
  const LANG_KEY = 'ayoBelajar.lang.v1';

  function detectLang() {
    try {
      const saved = localStorage.getItem(LANG_KEY);
      if (saved && I18N.dict[saved]) return saved;
    } catch (_) {
      /* abaikan */
    }
    return 'id';
  }

  let langCode = detectLang();

  function dict() {
    return I18N.dict[langCode] || I18N.dict.id;
  }

  function langInfo() {
    return I18N.langs.find((item) => item.code === langCode) || I18N.langs[0];
  }

  function t(key, vars) {
    let text = dict().ui[key];
    if (text === undefined) text = I18N.dict.id.ui[key] || key;
    if (vars) {
      Object.keys(vars).forEach((name) => {
        text = text.split('{' + name + '}').join(String(vars[name]));
      });
    }
    return text;
  }

  function renderLangList() {
    const box = $('langList');
    box.innerHTML = '';
    I18N.langs.forEach((lang) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'lang-chip' + (lang.code === langCode ? ' active' : '');
      button.setAttribute('aria-pressed', lang.code === langCode ? 'true' : 'false');
      const flag = document.createElement('span');
      flag.className = 'lang-flag';
      flag.setAttribute('aria-hidden', 'true');
      flag.textContent = lang.flag;
      const name = document.createElement('span');
      name.textContent = lang.name;
      button.appendChild(flag);
      button.appendChild(name);
      button.addEventListener('click', () => setLanguage(lang.code));
      box.appendChild(button);
    });
  }

  function openLang() {
    renderLangList();
    $('langOverlay').hidden = false;
  }

  function closeLang() {
    $('langOverlay').hidden = true;
  }

  function setLanguage(code) {
    if (!I18N.dict[code]) return;
    if (code === langCode) {
      closeLang();
      return;
    }
    langCode = code;
    try {
      localStorage.setItem(LANG_KEY, code);
    } catch (_) {
      /* abaikan */
    }
    soundTap();
    closeLang();
    applyLanguage();
  }

  function updateColorSvgLabel() {
    const svg = $('colorStage').querySelector('svg');
    if (svg) svg.setAttribute('aria-label', t('colorSvgAria', { name: dict().pages[colorPageIndex] }));
  }

  function applyLanguage() {
    const info = langInfo();
    document.documentElement.lang = info.code;
    document.documentElement.dir = info.dir || 'ltr';
    document.title = t('brandTitle') + ' — PAUD';
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      el.textContent = t(el.dataset.i18n);
    });
    $('langBtn').title = t('langButtonAria');
    $('langBtn').setAttribute('aria-label', t('langButtonAria'));
    $('langList').setAttribute('aria-label', t('langTitle'));
    $('bookList').setAttribute('aria-label', t('bookListAria'));
    $('colorPages').setAttribute('aria-label', t('colorPagesAria'));
    $('colorPalette').setAttribute('aria-label', t('colorPaletteAria'));
    $('colorMediaInput').placeholder = t('mediaPlaceholder');
    $('colorMediaInput').setAttribute('aria-label', t('mediaPlaceholder'));
    $('colorMediaSources').setAttribute('aria-label', t('mediaSourcesAria'));
    $('puzzlePictures').setAttribute('aria-label', t('puzzlePicturesAria'));
    $('puzzleSizes').setAttribute('aria-label', t('puzzleSizeAria'));
    renderLangList();
    clearTimeout(pendingTimer);
    pendingTimer = null;
    stopSpeech();
    $('rewardOverlay').hidden = true;
    if (currentScreen === 'counting') startCountingRound();
    else if (currentScreen === 'reading') enterReading();
    else if (currentScreen === 'music') renderMusic();
    else if (currentScreen === 'coloring') {
      renderColorPages();
      renderPalette();
      updateColorSvgLabel();
    } else if (currentScreen === 'puzzle' && puzzleReady) {
      renderPuzzleChips();
      renderPuzzle();
    }
  }

  $('langBtn').addEventListener('click', () => {
    soundTap();
    openLang();
  });
  $('langClose').addEventListener('click', () => {
    soundTap();
    closeLang();
  });
  $('langOverlay').addEventListener('click', (event) => {
    if (event.target === $('langOverlay')) closeLang();
  });

  /* ---------- Navigasi layar ---------- */

  const SCREENS = {
    home: $('screenHome'),
    counting: $('screenCounting'),
    reading: $('screenReading'),
    music: $('screenMusic'),
    coloring: $('screenColoring'),
    puzzle: $('screenPuzzle')
  };

  let currentScreen = 'home';
  let pendingTimer = null;

  function schedule(fn, delay) {
    clearTimeout(pendingTimer);
    pendingTimer = setTimeout(() => {
      pendingTimer = null;
      fn();
    }, delay);
  }

  function showScreen(name) {
    clearTimeout(pendingTimer);
    pendingTimer = null;
    if (name !== currentScreen) stopSpeech();
    if (name !== 'music') stopSong();
    currentScreen = name;
    Object.keys(SCREENS).forEach((key) => {
      SCREENS[key].hidden = key !== name;
    });
    $('btnHome').hidden = name === 'home';
    $('rewardOverlay').hidden = true;
    if (name === 'counting') startCountingRound();
    if (name === 'reading') enterReading();
    if (name === 'music') {
      if (window.AyoMedia && window.AyoMedia.stop) window.AyoMedia.stop();
      initMusic();
    }
    if (name === 'coloring') initColoring();
    if (name === 'puzzle') initPuzzle();
    window.scrollTo(0, 0);
  }

  document.querySelectorAll('.mode-card[data-target]').forEach((card) => {
    card.addEventListener('click', () => {
      soundTap();
      showScreen(card.dataset.target);
    });
  });
  document.querySelectorAll('a.mode-card').forEach((card) => {
    card.addEventListener('click', soundTap);
  });
  $('btnHome').addEventListener('click', () => showScreen('home'));
  $('brandHome').addEventListener('click', () => showScreen('home'));

  /* ---------- Game 1: Berhitung ---------- */

  const COUNT_ITEMS = [
    { emoji: '🍎' },
    { emoji: '🍌' },
    { emoji: '🐤' },
    { emoji: '⭐' },
    { emoji: '🎈' },
    { emoji: '🍓' },
    { emoji: '🚗' },
    { emoji: '🐟' },
    { emoji: '🌸' },
    { emoji: '🧁' },
    { emoji: '🐝' },
    { emoji: '🍪' }
  ];
  const COUNT_ROUND = 8;

  let countIndex = 0;
  let countCorrect = 0;
  let countLocked = false;
  let countTarget = 0;
  let countPhrase = '';

  function startCountingRound() {
    countIndex = 0;
    countCorrect = 0;
    nextCountQuestion();
  }

  function nextCountQuestion() {
    if (countIndex >= COUNT_ROUND) {
      finishRound(t('gameCount'), countCorrect, COUNT_ROUND, startCountingRound);
      return;
    }
    countIndex += 1;
    countLocked = false;
    $('countProgress').textContent = t('countProgress', { n: countIndex, total: COUNT_ROUND });
    $('countFeedback').textContent = '';

    const itemIndex = COUNT_ITEMS.indexOf(pick(COUNT_ITEMS));
    const item = { emoji: COUNT_ITEMS[itemIndex].emoji, name: dict().items[itemIndex] };
    const maxNumber = countIndex <= 3 ? 5 : 10;
    const target = randomInt(1, maxNumber);
    countTarget = target;
    countPhrase = t('countQuestion', { item: item.name });

    $('countQuestion').textContent = countPhrase;
    $('countSpeak').onclick = () => speak(countPhrase);

    const grid = $('countObjects');
    grid.innerHTML = '';
    for (let i = 0; i < target; i += 1) {
      const span = document.createElement('span');
      span.className = 'count-emoji';
      span.textContent = item.emoji;
      span.style.animationDelay = (i * 45) + 'ms';
      grid.appendChild(span);
    }

    const choices = new Set([target]);
    let guard = 0;
    while (choices.size < 3 && guard < 100) {
      guard += 1;
      const candidate = target + randomInt(-2, 2);
      if (candidate >= 1 && candidate <= 10 && !choices.has(candidate)) choices.add(candidate);
    }

    const box = $('countOptions');
    box.innerHTML = '';
    shuffle([...choices]).forEach((number) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'option-btn';
      button.textContent = String(number);
      button.setAttribute('aria-label', t('countAria', { n: number }));
      button.addEventListener('click', () => answerCount(button, number));
      box.appendChild(button);
    });

    speak(countPhrase);
  }

  function answerCount(button, number) {
    if (countLocked) return;
    if (number === countTarget) {
      countLocked = true;
      button.classList.add('correct');
      countCorrect += 1;
      addStars(1);
      soundCorrect();
      const word = dict().numbers[number];
      $('countFeedback').textContent = t('countCorrect', { word });
      speak(t('countCorrectSpeak', { word }));
      schedule(nextCountQuestion, 1500);
    } else {
      button.classList.add('wrong');
      soundWrong();
      $('countFeedback').textContent = t('countWrong');
      setTimeout(() => button.classList.remove('wrong'), 450);
    }
  }

  /* ---------- Game 2: Membaca ---------- */

  const WORDS = [
    { emoji: '🍎' },
    { emoji: '🍌' },
    { emoji: '🐱' },
    { emoji: '🐶' },
    { emoji: '🏠' },
    { emoji: '🌸' },
    { emoji: '🐟' },
    { emoji: '🚗' },
    { emoji: '☀️' },
    { emoji: '🦋' },
    { emoji: '🐦' },
    { emoji: '⚽' },
    { emoji: '🐘' },
    { emoji: '🍉' },
    { emoji: '🥛' },
    { emoji: '🌳' },
    { emoji: '🚂' },
    { emoji: '🐔' },
    { emoji: '🍚' },
    { emoji: '🥚' },
    { emoji: '📚' },
    { emoji: '🐰' },
    { emoji: '🌟' },
    { emoji: '🚲' }
  ];
  const READ_ROUND = 8;

  let readIndex = 0;
  let readCorrect = 0;
  let readLocked = false;
  let readType = 'kata';
  let readAnswer = '';
  let readItem = null;

  function startReadingRound() {
    readIndex = 0;
    readCorrect = 0;
    nextReadQuestion();
  }

  /* ---------- Buku cerita ---------- */

  const STORY_BOOKS = [
    { id: 'kucing', icon: '🐱', pages: ['🐱', '🥛', '🐟', '⚽', '🌙'] },
    { id: 'ikan', icon: '🐟', pages: ['🐟', '🐠', '🌿', '💧', '🌞'] },
    { id: 'kupu', icon: '🦋', pages: ['🐛', '🌿', '🌙', '🦋', '🌸'] },
    { id: 'kelinci', icon: '🐰', pages: ['🐰', '🥕', '🌳', '🦋', '🌙'] }
  ];

  let readMode = 'latihan';
  let bookIndex = 0;
  let bookPage = 0;
  let bookFinished = false;
  const finishedBooks = new Set();

  function enterReading() {
    clearTimeout(pendingTimer);
    pendingTimer = null;
    stopSpeech();
    setReadMode('latihan');
  }

  function setReadMode(mode) {
    readMode = mode;
    clearTimeout(pendingTimer);
    pendingTimer = null;
    stopSpeech();
    const isBook = mode === 'cerita';
    const isSpell = mode === 'eja';
    $('readPractice').hidden = isBook || isSpell;
    $('readBook').hidden = !isBook;
    $('readSpell').hidden = !isSpell;
    document.querySelectorAll('#readTabs .page-chip').forEach((chip) => {
      const active = chip.dataset.readmode === mode;
      chip.classList.toggle('active', active);
      chip.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    if (isBook) {
      renderBookList();
      openBook(bookIndex, false);
    } else if (isSpell) {
      startSpellingRound();
    } else {
      startReadingRound();
    }
  }

  document.querySelectorAll('#readTabs .page-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      if (chip.dataset.readmode === readMode) return;
      soundTap();
      setReadMode(chip.dataset.readmode);
    });
  });

  function renderBookList() {
    const box = $('bookList');
    box.innerHTML = '';
    STORY_BOOKS.forEach((book, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'page-chip' + (index === bookIndex ? ' active' : '');
      button.textContent = book.icon + ' ' + dict().books[index].title;
      button.setAttribute('aria-pressed', index === bookIndex ? 'true' : 'false');
      button.addEventListener('click', () => {
        if (index === bookIndex) return;
        soundTap();
        openBook(index, true);
      });
      box.appendChild(button);
    });
  }

  function openBook(index, shouldSpeak) {
    bookIndex = index;
    bookPage = 0;
    bookFinished = false;
    stopSpeech();
    renderBookList();
    renderBookPage();
    if (shouldSpeak) { soundTap(); speakBookPage(); }
  }

  function speakBookPage() {
    if (bookFinished) {
      speak(t('bookDoneSpeak', { title: dict().books[bookIndex].title }));
      return;
    }
    speak(dict().books[bookIndex].pages[bookPage]);
  }

  function renderBookPage() {
    const book = STORY_BOOKS[bookIndex];
    const story = dict().books[bookIndex];
    const total = book.pages.length;
    $('bookEmoji').textContent = bookFinished ? '🎉' : book.pages[bookPage];
    $('bookText').textContent = bookFinished
      ? t('bookDoneText', { title: story.title })
      : story.pages[bookPage];
    $('readProgress').textContent = bookFinished
      ? t('bookDoneProgress')
      : t('bookPageProgress', { n: bookPage + 1, total });
    $('bookPrev').textContent = t('bookPrev');
    $('bookPrev').disabled = bookFinished || bookPage === 0;
    $('bookNext').textContent = bookFinished
      ? t('bookAgain')
      : (bookPage === total - 1 ? t('bookFinish') : t('bookNext'));
  }

  $('bookPrev').addEventListener('click', () => {
    if (bookFinished || bookPage === 0) return;
    soundTap();
    bookPage -= 1;
    renderBookPage();
    speakBookPage();
  });

  $('bookNext').addEventListener('click', () => {
    const book = STORY_BOOKS[bookIndex];
    if (bookFinished) {
      soundTap();
      openBook(bookIndex, true);
      return;
    }
    if (bookPage < book.pages.length - 1) {
      soundTap();
      bookPage += 1;
      renderBookPage();
      speakBookPage();
      return;
    }
    soundTap();
    bookFinished = true;
    if (!finishedBooks.has(book.id)) {
      finishedBooks.add(book.id);
      addStars(1);
    }
    renderBookPage();
    soundWin();
    speakBookPage();
  });

  function nextReadQuestion() {
    if (readIndex >= READ_ROUND) {
      finishRound(t('gameRead'), readCorrect, READ_ROUND, startReadingRound);
      return;
    }
    readIndex += 1;
    readLocked = false;
    $('readProgress').textContent = t('readProgress', { n: readIndex, total: READ_ROUND });
    $('readFeedback').textContent = '';

    const wordIndex = WORDS.indexOf(pick(WORDS));
    readItem = { emoji: WORDS[wordIndex].emoji, word: dict().words[wordIndex] };
    readType = (dict().letters && readIndex % 2 === 0) ? 'awal' : 'kata';
    const box = $('readOptions');
    box.innerHTML = '';
    const visual = $('readVisual');

    if (readType === 'kata') {
      readAnswer = readItem.word;
      $('readPrompt').textContent = t('readPromptKata');
      visual.innerHTML = '<span class="read-emoji">' + readItem.emoji + '</span>';
      $('readSpeak').onclick = () => speak(readItem.word);
      const others = shuffle(dict().words.filter((word) => word !== readItem.word)).slice(0, 2);
      shuffle([readItem.word].concat(others)).forEach((word) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'option-btn option-word';
        button.textContent = word;
        button.setAttribute('aria-label', t('readAriaKata', { word }));
        button.addEventListener('click', () => answerRead(button, word));
        box.appendChild(button);
      });
      speak(readItem.word);
    } else {
      const letter = readItem.word.charAt(0).toUpperCase();
      readAnswer = letter;
      $('readPrompt').textContent = t('readPromptAwal');
      visual.innerHTML = '<span class="read-emoji">' + readItem.emoji + '</span>' +
        '<div class="read-word"><span class="letter-blank">?</span><span>' + readItem.word.slice(1) + '</span></div>';
      $('readSpeak').onclick = () => speak(readItem.word);
      const alphabet = dict().alphabet.split('');
      const others = shuffle(alphabet.filter((entry) => entry !== letter)).slice(0, 2);
      shuffle([letter].concat(others)).forEach((option) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'option-btn option-letter';
        button.textContent = option;
        button.setAttribute('aria-label', t('readAriaAwal', { letter: option }));
        button.addEventListener('click', () => answerRead(button, option));
        box.appendChild(button);
      });
      speak(readItem.word);
    }
  }

  function answerRead(button, answer) {
    if (readLocked) return;
    if (answer === readAnswer) {
      readLocked = true;
      button.classList.add('correct');
      readCorrect += 1;
      addStars(1);
      soundCorrect();
      if (readType === 'kata') {
        $('readFeedback').textContent = t('readCorrectKata', { word: readItem.word });
      } else {
        $('readFeedback').textContent = t('readCorrectAwal', { letter: readAnswer, word: readItem.word });
        $('readVisual').innerHTML = '<span class="read-emoji">' + readItem.emoji + '</span>' +
          '<div class="read-word"><span class="letter-full">' + readAnswer + '</span><span>' + readItem.word.slice(1) + '</span></div>';
      }
      speak(t('readCorrectSpeak', { word: readItem.word }));
      schedule(nextReadQuestion, 1700);
    } else {
      button.classList.add('wrong');
      soundWrong();
      $('readFeedback').textContent = t('readWrong');
      setTimeout(() => button.classList.remove('wrong'), 450);
    }
  }

  /* ---------- Mengeja ---------- */

  const SPELL_ROUND = 8;
  let spellIndex = 0;
  let spellCorrect = 0;
  let spellLocked = false;
  let spellWord = '';
  let spellLetters = [];
  let spellPos = 0;

  function splitLetters(word) {
    if (typeof Intl !== 'undefined' && Intl.Segmenter) {
      try {
        const segmenter = new Intl.Segmenter(langInfo().code, { granularity: 'grapheme' });
        return Array.from(segmenter.segment(word), (part) => part.segment);
      } catch (_) {
        /* pakai cara biasa */
      }
    }
    return Array.from(word);
  }

  function spellWords() {
    const list = [];
    dict().words.forEach((word, index) => {
      if (!word || !/^[\p{L}\p{M}]+$/u.test(word)) return;
      const letters = splitLetters(word);
      if (letters.length < 2 || letters.length > 10) return;
      list.push({ word, emoji: (WORDS[index] && WORDS[index].emoji) || '📖', letters });
    });
    return list;
  }

  function startSpellingRound() {
    spellIndex = 0;
    spellCorrect = 0;
    nextSpellQuestion();
  }

  function renderSpellSlots() {
    const box = $('spellSlots');
    box.innerHTML = '';
    spellLetters.forEach((letter, index) => {
      const slot = document.createElement('span');
      slot.className = 'spell-slot' + (index < spellPos ? ' filled' : '');
      slot.textContent = index < spellPos ? letter : '';
      box.appendChild(slot);
    });
  }

  function nextSpellQuestion() {
    const list = spellWords();
    if (!list.length) {
      setReadMode('latihan');
      return;
    }
    if (spellIndex >= SPELL_ROUND) {
      finishRound(t('gameRead'), spellCorrect, SPELL_ROUND, startSpellingRound);
      return;
    }
    spellIndex += 1;
    spellLocked = false;
    spellPos = 0;
    $('readProgress').textContent = t('readProgress', { n: spellIndex, total: SPELL_ROUND });
    $('spellFeedback').textContent = '';

    const item = pick(list);
    spellWord = item.word;
    spellLetters = item.letters.map((letter) => letter.toLocaleUpperCase());
    $('spellEmoji').textContent = item.emoji;
    $('spellPrompt').textContent = t('spellPrompt');
    $('spellSpeak').onclick = () => speak(spellWord);
    $('spellSlots').setAttribute('aria-label', t('spellPrompt'));
    renderSpellSlots();

    // Kocok huruf. Kalau urutannya sudah benar, kocok lagi.
    const target = spellLetters.join('\u0000');
    let order = spellLetters.slice();
    let guard = 0;
    do {
      order = shuffle(spellLetters.slice());
      guard += 1;
    } while (guard < 20 && order.length > 1 && order.join('\u0000') === target);

    const box = $('spellOptions');
    box.innerHTML = '';
    order.forEach((letter) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'option-btn option-letter spell-letter';
      button.textContent = letter;
      button.setAttribute('aria-label', t('readAriaAwal', { letter }));
      button.addEventListener('click', () => tapSpellLetter(button, letter));
      box.appendChild(button);
    });
    speak(spellWord);
  }

  function tapSpellLetter(button, letter) {
    if (spellLocked || button.disabled) return;
    const need = spellLetters[spellPos];
    if (!need) return;
    if (letter !== need) {
      button.classList.add('wrong');
      soundWrong();
      $('spellFeedback').textContent = t('readWrong');
      setTimeout(() => button.classList.remove('wrong'), 450);
      return;
    }
    button.disabled = true;
    button.classList.add('correct');
    spellPos += 1;
    renderSpellSlots();
    soundTap();
    if (spellPos >= spellLetters.length) {
      spellLocked = true;
      spellCorrect += 1;
      addStars(1);
      soundCorrect();
      $('spellFeedback').textContent = t('spellCorrect', { word: spellWord });
      speak(t('readCorrectSpeak', { word: spellWord }));
      schedule(nextSpellQuestion, 1700);
    }
  }

  /* ---------- Game 3: Musik ---------- */

  const NOTE_FREQS = [261.63, 293.66, 329.63, 349.23, 392.0, 440.0, 493.88, 523.25];
  const KEY_COLORS = ['#e53935', '#fb8c00', '#fdd835', '#43a047', '#00acc1', '#1e88e5', '#8e24aa', '#ec407a'];
  const MELODIES = [
    { id: 'bintang', icon: '⭐', beat: 0.42, notes: [0, 0, 4, 4, 5, 5, 4, 3, 3, 2, 2, 1, 1, 0] },
    { id: 'tangga', icon: '🪜', beat: 0.42, notes: [0, 1, 2, 3, 4, 5, 6, 7, 6, 5, 4, 3, 2, 1, 0] },
    { id: 'jingle', icon: '🔔', beat: 0.32, notes: [2, 2, 2, 2, 2, 2, 2, 4, 0, 1, 2, 3, 3, 3, 3, 3, 2, 2, 2, 2, 1, 1, 2, 1, 4] },
    { id: 'gembira', icon: '🎶', beat: 0.42, notes: [2, 2, 3, 4, 4, 3, 2, 1, 0, 0, 1, 2, 2, 1, 1] },
    { id: 'domba', icon: '🐑', beat: 0.34, notes: [2, 1, 0, 1, 2, 2, 2, 1, 1, 1, 2, 4, 4, 2, 1, 0, 1, 2, 2, 2, 2, 1, 1, 2, 1, 0] },
    { id: 'dayung', icon: '🚣', beat: 0.34, notes: [0, 0, 0, 1, 2, 2, 1, 2, 3, 4, 7, 7, 7, 4, 4, 4, 2, 2, 2, 0, 0, 0, 4, 3, 2, 1, 0] }
  ];

  let musicSongId = 'bintang';
  let musicPlaying = false;
  let musicTimers = [];
  let musicKeyTimers = [];
  let musicReady = false;
  const musicDone = new Set();

  function initMusic() {
    if (musicReady) return;
    musicReady = true;
    renderMusic();
  }

  function renderMusicKeys() {
    const box = $('xylo');
    box.innerHTML = '';
    const labels = dict().notes;
    labels.forEach((label, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'xylo-key';
      button.style.background = 'linear-gradient(180deg, ' + KEY_COLORS[index] + ', ' + KEY_COLORS[index] + 'cc)';
      button.style.setProperty('--key-h', (220 - index * 16) + 'px');
      button.textContent = label;
      button.setAttribute('aria-label', t('noteAria', { note: label }));
      button.addEventListener('click', () => playKey(index));
      box.appendChild(button);
    });
  }

  function playKey(index) {
    ensureAudio();
    tone(NOTE_FREQS[index], 0, 0.55, 'triangle', 0.2);
    tone(NOTE_FREQS[index] * 2, 0, 0.22, 'sine', 0.05);
    flashKey(index, 220);
  }

  function flashKey(index, duration) {
    const key = $('xylo').children[index];
    if (!key) return;
    key.classList.add('playing');
    const timer = setTimeout(() => key.classList.remove('playing'), duration);
    musicKeyTimers.push(timer);
  }

  function normalizeText(value) {
    return value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
  }

  function currentSongIndex() {
    const index = MELODIES.findIndex((melody) => melody.id === musicSongId);
    return index < 0 ? 0 : index;
  }

  function renderSongs() {
    const box = $('songList');
    box.innerHTML = '';
    const query = normalizeText($('songSearch').value);
    const titles = dict().songs;
    const found = [];
    MELODIES.forEach((melody, index) => {
      const title = titles[index] || '';
      if (!query || normalizeText(title).includes(query)) found.push({ melody, title });
    });
    if (!found.length) {
      const empty = document.createElement('p');
      empty.className = 'song-empty';
      empty.textContent = t('musicNoSong');
      box.appendChild(empty);
      return;
    }
    found.forEach(({ melody, title }) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'page-chip' + (melody.id === musicSongId ? ' active' : '');
      button.textContent = melody.icon + ' ' + title;
      button.setAttribute('aria-pressed', melody.id === musicSongId ? 'true' : 'false');
      button.addEventListener('click', () => {
        if (melody.id === musicSongId && !musicPlaying) return;
        stopSong();
        musicSongId = melody.id;
        soundTap();
        renderSongs();
        $('musicFeedback').textContent = '';
      });
      box.appendChild(button);
    });
  }

  function updateMusicPlayButton() {
    $('musicPlay').textContent = musicPlaying ? t('musicStop') : t('musicPlay');
  }

  function renderMusic() {
    stopSong();
    const search = $('songSearch');
    search.placeholder = t('musicSearch');
    search.setAttribute('aria-label', t('musicSearch'));
    renderMusicKeys();
    renderSongs();
    updateMusicPlayButton();
    $('musicFeedback').textContent = '';
    $('xylo').setAttribute('aria-label', t('musicKeysAria'));
    $('songList').setAttribute('aria-label', t('musicSongsAria'));
  }

  function stopSong() {
    musicTimers.forEach((timer) => clearTimeout(timer));
    musicTimers = [];
    musicKeyTimers.forEach((timer) => clearTimeout(timer));
    musicKeyTimers = [];
    Array.prototype.forEach.call($('xylo').children, (key) => key.classList.remove('playing'));
    if (musicPlaying) {
      musicPlaying = false;
      updateMusicPlayButton();
    }
  }

  function playSong() {
    stopSong();
    ensureAudio();
    stopSpeech();
    musicPlaying = true;
    updateMusicPlayButton();
    $('musicFeedback').textContent = '';
    const melody = MELODIES[currentSongIndex()];
    melody.notes.forEach((note, index) => {
      const start = index * melody.beat;
      tone(NOTE_FREQS[note], start, 0.5, 'triangle', 0.18);
      tone(NOTE_FREQS[note] * 2, start, 0.2, 'sine', 0.05);
      musicTimers.push(setTimeout(() => flashKey(note, 360), start * 1000));
    });
    const total = melody.notes.length * melody.beat + 0.35;
    musicTimers.push(setTimeout(finishSong, total * 1000));
  }

  function finishSong() {
    musicPlaying = false;
    musicTimers = [];
    updateMusicPlayButton();
    const index = currentSongIndex();
    const melody = MELODIES[index];
    if (!musicDone.has(melody.id)) {
      musicDone.add(melody.id);
      addStars(1);
      soundWin();
    } else {
      soundCorrect();
    }
    $('musicFeedback').textContent = t('musicDone', { title: dict().songs[index] });
  }

  $('songSearch').addEventListener('input', renderSongs);

  $('musicPlay').addEventListener('click', () => {
    if (musicPlaying) {
      stopSong();
      soundTap();
    } else {
      playSong();
    }
  });

  /* ---------- Game 4: Mewarnai ---------- */

  const SHAPE = 'fill="#ffffff" stroke="#2b3242" stroke-width="4" stroke-linejoin="round"';
  const OUTLINE = 'fill="none" stroke="#2b3242" stroke-width="4" stroke-linecap="round" pointer-events="none"';

  const COLOR_PAGES = [
    {
      id: 'bunga',
      name: 'Bunga',
      icon: '🌸',
      svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" class="color-svg" role="img" aria-label="Gambar bunga untuk diwarnai">' +
        '<circle data-region cx="345" cy="55" r="30" ' + SHAPE + '/>' +
        '<rect data-region x="193" y="190" width="14" height="120" ' + SHAPE + '/>' +
        '<ellipse data-region cx="158" cy="238" rx="38" ry="16" transform="rotate(-30 158 238)" ' + SHAPE + '/>' +
        '<ellipse data-region cx="242" cy="252" rx="38" ry="16" transform="rotate(30 242 252)" ' + SHAPE + '/>' +
        '<circle data-region cx="255" cy="130" r="40" ' + SHAPE + '/>' +
        '<circle data-region cx="227.5" cy="177.6" r="40" ' + SHAPE + '/>' +
        '<circle data-region cx="172.5" cy="177.6" r="40" ' + SHAPE + '/>' +
        '<circle data-region cx="145" cy="130" r="40" ' + SHAPE + '/>' +
        '<circle data-region cx="172.5" cy="82.4" r="40" ' + SHAPE + '/>' +
        '<circle data-region cx="227.5" cy="82.4" r="40" ' + SHAPE + '/>' +
        '<circle data-region cx="200" cy="130" r="32" ' + SHAPE + '/>' +
        '<polygon data-region points="150,300 250,300 235,375 165,375" ' + SHAPE + '/>' +
        '<rect data-region x="140" y="282" width="120" height="26" rx="10" ' + SHAPE + '/>' +
        '</svg>'
    },
    {
      id: 'ikan',
      name: 'Ikan',
      icon: '🐟',
      svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" class="color-svg" role="img" aria-label="Gambar ikan untuk diwarnai">' +
        '<circle data-region cx="88" cy="82" r="14" ' + SHAPE + '/>' +
        '<circle data-region cx="122" cy="52" r="10" ' + SHAPE + '/>' +
        '<circle data-region cx="64" cy="48" r="7" ' + SHAPE + '/>' +
        '<polygon data-region points="285,200 365,140 348,200 365,260" ' + SHAPE + '/>' +
        '<path data-region d="M 160 140 Q 200 82 245 140 Z" ' + SHAPE + '/>' +
        '<path data-region d="M 175 255 Q 200 302 230 255 Z" ' + SHAPE + '/>' +
        '<ellipse data-region cx="190" cy="200" rx="115" ry="75" ' + SHAPE + '/>' +
        '<circle data-region cx="148" cy="180" r="18" ' + SHAPE + '/>' +
        '<circle data-region cx="212" cy="222" r="14" ' + SHAPE + '/>' +
        '<circle cx="240" cy="176" r="15" fill="#37474f" pointer-events="none"/>' +
        '<circle cx="245" cy="171" r="5" fill="#ffffff" pointer-events="none"/>' +
        '</svg>'
    },
    {
      id: 'rumah',
      name: 'Rumah',
      icon: '🏠',
      svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" class="color-svg" role="img" aria-label="Gambar rumah untuk diwarnai">' +
        '<ellipse data-region cx="78" cy="64" rx="42" ry="24" ' + SHAPE + '/>' +
        '<ellipse data-region cx="114" cy="78" rx="30" ry="18" ' + SHAPE + '/>' +
        '<circle data-region cx="340" cy="62" r="32" ' + SHAPE + '/>' +
        '<rect data-region x="0" y="332" width="400" height="68" ' + SHAPE + '/>' +
        '<rect data-region x="100" y="196" width="200" height="140" ' + SHAPE + '/>' +
        '<rect data-region x="252" y="112" width="30" height="60" ' + SHAPE + '/>' +
        '<polygon data-region points="58,200 200,90 342,200" ' + SHAPE + '/>' +
        '<rect data-region x="168" y="262" width="64" height="74" rx="6" ' + SHAPE + '/>' +
        '<circle cx="218" cy="300" r="6" fill="#37474f" pointer-events="none"/>' +
        '<rect data-region x="122" y="220" width="46" height="46" rx="4" ' + SHAPE + '/>' +
        '<rect data-region x="232" y="220" width="46" height="46" rx="4" ' + SHAPE + '/>' +
        '<path d="M 145 220 V 266 M 122 243 H 168 M 255 220 V 266 M 232 243 H 278" ' + OUTLINE + '/>' +
        '</svg>'
    },
    {
      id: 'kupu',
      name: 'Kupu-kupu',
      icon: '🦋',
      svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" class="color-svg" role="img" aria-label="Gambar kupu-kupu untuk diwarnai">' +
        '<path d="M 195 96 Q 170 54 148 58 M 205 96 Q 230 54 252 58" ' + OUTLINE + '/>' +
        '<ellipse data-region cx="130" cy="150" rx="68" ry="52" transform="rotate(-28 130 150)" ' + SHAPE + '/>' +
        '<ellipse data-region cx="270" cy="150" rx="68" ry="52" transform="rotate(28 270 150)" ' + SHAPE + '/>' +
        '<ellipse data-region cx="148" cy="264" rx="48" ry="40" transform="rotate(22 148 264)" ' + SHAPE + '/>' +
        '<ellipse data-region cx="252" cy="264" rx="48" ry="40" transform="rotate(-22 252 264)" ' + SHAPE + '/>' +
        '<circle data-region cx="122" cy="146" r="16" ' + SHAPE + '/>' +
        '<circle data-region cx="278" cy="146" r="16" ' + SHAPE + '/>' +
        '<circle data-region cx="150" cy="266" r="11" ' + SHAPE + '/>' +
        '<circle data-region cx="250" cy="266" r="11" ' + SHAPE + '/>' +
        '<ellipse data-region cx="200" cy="208" rx="16" ry="92" ' + SHAPE + '/>' +
        '<circle data-region cx="200" cy="112" r="22" ' + SHAPE + '/>' +
        '<circle cx="192" cy="110" r="4" fill="#37474f" pointer-events="none"/>' +
        '<circle cx="208" cy="110" r="4" fill="#37474f" pointer-events="none"/>' +
        '</svg>'
    }
  ];

  const PALETTE = [
    { name: 'Merah', hex: '#e53935' },
    { name: 'Jingga', hex: '#fb8c00' },
    { name: 'Kuning', hex: '#fdd835' },
    { name: 'Hijau', hex: '#43a047' },
    { name: 'Biru', hex: '#1e88e5' },
    { name: 'Ungu', hex: '#8e24aa' },
    { name: 'Pink', hex: '#ec407a' },
    { name: 'Coklat', hex: '#8d6e63' },
    { name: 'Toska', hex: '#00acc1' },
    { name: 'Hijau muda', hex: '#9ccc65' },
    { name: 'Hitam', hex: '#37474f' },
    { name: 'Putih', hex: '#ffffff' }
  ];

  let paintColor = PALETTE[0].hex;
  let colorPageIndex = 0;
  let coloringReady = false;

  function initColoring() {
    if (coloringReady) return;
    coloringReady = true;
    renderColorPages();
    renderPalette();
    renderColoringPage();
  }

  function renderColorPages() {
    const box = $('colorPages');
    box.innerHTML = '';
    COLOR_PAGES.forEach((page, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'page-chip' + (index === colorPageIndex ? ' active' : '');
      button.textContent = page.icon + ' ' + dict().pages[index];
      button.setAttribute('aria-pressed', index === colorPageIndex ? 'true' : 'false');
      button.addEventListener('click', () => {
        if (index === colorPageIndex) return;
        colorPageIndex = index;
        soundTap();
        renderColorPages();
        renderColoringPage();
      });
      box.appendChild(button);
    });
  }

  function renderPalette() {
    const box = $('colorPalette');
    box.innerHTML = '';
    PALETTE.forEach((color, index) => {
      const name = dict().colors[index];
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'swatch' + (color.hex === paintColor ? ' active' : '');
      button.style.background = color.hex;
      button.title = name;
      button.setAttribute('aria-label', t('colorSwatchAria', { name }));
      button.setAttribute('aria-pressed', color.hex === paintColor ? 'true' : 'false');
      button.addEventListener('click', () => {
        paintColor = color.hex;
        soundTap();
        renderPalette();
      });
      box.appendChild(button);
    });
  }

  function renderColoringPage() {
    $('colorStage').innerHTML = COLOR_PAGES[colorPageIndex].svg;
    updateColorSvgLabel();
  }

  $('colorStage').addEventListener('click', (event) => {
    const region = event.target.closest('[data-region]');
    if (!region) return;
    region.setAttribute('fill', paintColor);
    soundTap();
  });

  $('colorReset').addEventListener('click', () => {
    soundTap();
    renderColoringPage();
  });

  $('colorSave').addEventListener('click', () => {
    soundTap();
    saveColoring();
  });

  function saveColoring() {
    const page = COLOR_PAGES[colorPageIndex];
    const liveSvg = $('colorStage').querySelector('svg');
    if (!liveSvg) return;
    // Salin SVG dari layar supaya warna yang sudah dipilih ikut tersimpan.
    const clone = liveSvg.cloneNode(true);
    clone.setAttribute('width', '800');
    clone.setAttribute('height', '800');
    clone.removeAttribute('class');
    const svgText = new XMLSerializer().serializeToString(clone);
    const blob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 800;
      canvas.height = 800;
      const context = canvas.getContext('2d');
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, 800, 800);
      context.drawImage(image, 0, 0, 800, 800);
      URL.revokeObjectURL(url);
      canvas.toBlob((png) => {
        if (!png) return;
        const link = document.createElement('a');
        const pngUrl = URL.createObjectURL(png);
        link.href = pngUrl;
        link.download = 'mewarnai-' + page.id + '.png';
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(pngUrl), 1000);
      }, 'image/png');
    };
    image.onerror = () => URL.revokeObjectURL(url);
    image.src = url;
  }

  /* ---------- Game 5: Puzzle ---------- */

  const PUZZLE_PICS = [
    { id: 'kucing', icon: '🐱', src: 'images/puzzle-kucing.png' },
    { id: 'ikan', icon: '🐟', src: 'images/puzzle-ikan.png' },
    { id: 'rumah', icon: '🏠', src: 'images/puzzle-rumah.png' }
  ];
  const PUZZLE_CUSTOM_KEY = 'ayoBelajar.puzzleCustom.v1';

  let puzzlePic = PUZZLE_PICS[0].id;
  let puzzleCustomSrc = '';
  let puzzleGrid = 2;
  let puzzleOrder = [];
  let puzzleSelected = -1;
  let puzzleSolved = false;
  let puzzleReady = false;

  function loadPuzzleCustom() {
    try {
      const saved = localStorage.getItem(PUZZLE_CUSTOM_KEY);
      if (saved && saved.indexOf('data:image/') === 0) puzzleCustomSrc = saved;
    } catch (_) {
      /* abaikan */
    }
  }

  function savePuzzleCustom(value) {
    try {
      localStorage.setItem(PUZZLE_CUSTOM_KEY, value);
    } catch (_) {
      /* gambar terlalu besar untuk disimpan, tetap dipakai di layar */
    }
  }

  function puzzlePicId() {
    if (puzzlePic === 'custom' && puzzleCustomSrc) return 'custom';
    return PUZZLE_PICS.some((pic) => pic.id === puzzlePic) ? puzzlePic : PUZZLE_PICS[0].id;
  }

  function puzzleImageSrc() {
    if (puzzlePicId() === 'custom') return puzzleCustomSrc;
    const pic = PUZZLE_PICS.find((item) => item.id === puzzlePicId()) || PUZZLE_PICS[0];
    return pic.src;
  }

  function puzzleName() {
    if (puzzlePicId() === 'custom') return t('puzzleCustomName');
    const index = PUZZLE_PICS.findIndex((item) => item.id === puzzlePicId());
    return (dict().puzzles || [])[index] || '';
  }

  function shufflePuzzleOrder() {
    const total = puzzleGrid * puzzleGrid;
    let order = [];
    let guard = 0;
    do {
      order = shuffle([...Array(total).keys()]);
      guard += 1;
    } while (guard < 50 && order.every((piece, pos) => piece === pos));
    puzzleOrder = order;
  }

  function shufflePuzzle() {
    shufflePuzzleOrder();
    puzzleSelected = -1;
    puzzleSolved = false;
    $('puzzleFeedback').textContent = '';
    renderPuzzle();
  }

  function renderPuzzleChips() {
    const box = $('puzzlePictures');
    if (!box) return;
    box.innerHTML = '';
    const active = puzzlePicId();
    const names = dict().puzzles || [];

    function addChip(id, label) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'page-chip' + (active === id ? ' active' : '');
      button.textContent = label;
      button.setAttribute('aria-pressed', active === id ? 'true' : 'false');
      button.addEventListener('click', () => {
        if (id === 'custom') {
          if (puzzleCustomSrc) {
            if (puzzlePicId() === 'custom') return;
            puzzlePic = 'custom';
            soundTap();
            renderPuzzleChips();
            shufflePuzzle();
          } else {
            soundTap();
            $('puzzleUpload').click();
          }
          return;
        }
        if (puzzlePic === id) return;
        puzzlePic = id;
        soundTap();
        renderPuzzleChips();
        shufflePuzzle();
      });
      box.appendChild(button);
    }

    PUZZLE_PICS.forEach((pic, index) => addChip(pic.id, pic.icon + ' ' + (names[index] || '')));
    addChip('custom', puzzleCustomSrc ? '📷 ' + t('puzzleCustomName') : t('puzzleCustom'));
  }

  function renderPuzzle() {
    const board = $('puzzleBoard');
    if (!board) return;
    const total = puzzleGrid * puzzleGrid;
    if (puzzleOrder.length !== total) shufflePuzzleOrder();
    const src = puzzleImageSrc();
    const name = puzzleName();

    document.querySelectorAll('#puzzleSizes [data-puzzle-size]').forEach((chip) => {
      const on = Number(chip.dataset.puzzleSize) === puzzleGrid;
      chip.classList.toggle('active', on);
      chip.setAttribute('aria-pressed', on ? 'true' : 'false');
    });

    board.style.gridTemplateColumns = 'repeat(' + puzzleGrid + ', minmax(0, 1fr))';
    board.classList.toggle('done', puzzleSolved);
    board.setAttribute('aria-label', t('puzzleBoardAria', { name }));

    const preview = $('puzzlePreviewImg');
    preview.src = src;
    preview.alt = t('puzzlePreviewAria', { name });

    board.innerHTML = '';
    const zoom = puzzleGrid * 100;
    for (let pos = 0; pos < total; pos += 1) {
      const piece = puzzleOrder[pos];
      const row = Math.floor(piece / puzzleGrid);
      const col = piece % puzzleGrid;
      const tile = document.createElement('button');
      tile.type = 'button';
      tile.className = 'puzzle-tile' + (pos === puzzleSelected ? ' selected' : '');
      tile.dataset.pos = String(pos);
      tile.style.backgroundImage = 'url("' + src + '")';
      tile.style.backgroundSize = zoom + '% ' + zoom + '%';
      tile.style.backgroundPosition = (col / (puzzleGrid - 1) * 100) + '% ' + (row / (puzzleGrid - 1) * 100) + '%';
      tile.setAttribute('aria-label', t('puzzleTileAria', { n: pos + 1 }));
      tile.setAttribute('aria-pressed', pos === puzzleSelected ? 'true' : 'false');
      board.appendChild(tile);
    }
  }

  function onPuzzleTile(pos) {
    if (puzzleSolved || pos < 0 || pos >= puzzleOrder.length) return;
    if (puzzleSelected === -1) {
      puzzleSelected = pos;
      soundTap();
      renderPuzzle();
      return;
    }
    if (puzzleSelected === pos) {
      puzzleSelected = -1;
      soundTap();
      renderPuzzle();
      return;
    }
    const from = puzzleSelected;
    const tmp = puzzleOrder[from];
    puzzleOrder[from] = puzzleOrder[pos];
    puzzleOrder[pos] = tmp;
    puzzleSelected = -1;
    if (puzzleOrder.every((piece, index) => piece === index)) {
      puzzleSolved = true;
      renderPuzzle();
      addStars(1);
      soundWin();
      $('puzzleFeedback').textContent = t('puzzleSolved');
      speak(t('puzzleSolvedSpeak'));
    } else {
      soundTap();
      renderPuzzle();
    }
  }

  function showPuzzleError() {
    soundWrong();
    $('puzzleFeedback').textContent = t('puzzleFileError');
  }

  function usePuzzleUpload(file) {
    if (!file || (file.type && file.type.indexOf('image/') !== 0)) {
      showPuzzleError();
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const image = new Image();
      image.onload = () => {
        try {
          // Potong jadi persegi di tengah supaya gambar tidak gepeng.
          const side = Math.min(image.naturalWidth, image.naturalHeight);
          if (!side) throw new Error('empty');
          const out = Math.min(720, side);
          const canvas = document.createElement('canvas');
          canvas.width = out;
          canvas.height = out;
          const context = canvas.getContext('2d');
          context.fillStyle = '#ffffff';
          context.fillRect(0, 0, out, out);
          context.drawImage(
            image,
            Math.floor((image.naturalWidth - side) / 2),
            Math.floor((image.naturalHeight - side) / 2),
            side,
            side,
            0,
            0,
            out,
            out
          );
          const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
          puzzleCustomSrc = dataUrl;
          puzzlePic = 'custom';
          savePuzzleCustom(dataUrl);
          soundTap();
          renderPuzzleChips();
          shufflePuzzle();
        } catch (_) {
          showPuzzleError();
        }
      };
      image.onerror = showPuzzleError;
      image.src = String(reader.result || '');
    };
    reader.onerror = showPuzzleError;
    reader.readAsDataURL(file);
  }

  function initPuzzle() {
    if (puzzleReady) return;
    puzzleReady = true;
    loadPuzzleCustom();
    if (puzzleOrder.length !== puzzleGrid * puzzleGrid) shufflePuzzleOrder();
    $('puzzlePictures').setAttribute('aria-label', t('puzzlePicturesAria'));
    $('puzzleSizes').setAttribute('aria-label', t('puzzleSizeAria'));
    $('puzzleSizes').addEventListener('click', (event) => {
      const chip = event.target.closest('[data-puzzle-size]');
      if (!chip) return;
      const size = Number(chip.dataset.puzzleSize);
      if ((size !== 2 && size !== 3) || size === puzzleGrid) return;
      puzzleGrid = size;
      soundTap();
      shufflePuzzle();
    });
    $('puzzleShuffle').addEventListener('click', () => {
      soundTap();
      shufflePuzzle();
    });
    $('puzzleBoard').addEventListener('click', (event) => {
      const tile = event.target.closest('.puzzle-tile');
      if (!tile) return;
      onPuzzleTile(Number(tile.dataset.pos));
    });
    $('puzzleUpload').addEventListener('change', (event) => {
      const input = event.target;
      const file = input.files && input.files[0];
      input.value = '';
      usePuzzleUpload(file);
    });
    renderPuzzleChips();
    shufflePuzzle();
  }

  /* ---------- Hadiah akhir babak ---------- */

  function finishRound(title, correct, total, again) {
    const ratio = total > 0 ? correct / total : 0;
    const starCount = Math.max(1, Math.round(ratio * 3));
    $('rewardTitle').textContent = correct === total ? t('rewardPerfect') : ratio >= 0.6 ? t('rewardGreat') : t('rewardGood');
    $('rewardStars').textContent = '⭐'.repeat(starCount) + '☆'.repeat(3 - starCount);
    $('rewardText').textContent = t('rewardText', { correct, total, title });
    $('rewardAgain').onclick = () => {
      $('rewardOverlay').hidden = true;
      soundTap();
      again();
    };
    $('rewardHome').onclick = () => {
      soundTap();
      showScreen('home');
    };
    $('rewardOverlay').hidden = false;
    soundWin();
    speak(correct === total ? t('rewardSpeakPerfect') : t('rewardSpeakGreat', { correct }));
  }

  applyLanguage();
})();
