/* ============================================================
   SANGEET NIGHT  ·  experience controller
   cover (first film frame) → tap → doors open (film, once) →
   hold final frame → crossfade into the garden hero → scroll journey
   ============================================================ */
(function () {
  'use strict';

  var doc = document;
  var root = doc.getElementById('sangeet-experience');
  if (!root) return;

  var intro = doc.getElementById('sgIntro');
  var cover = doc.getElementById('sgCover');
  var enterBtn = doc.getElementById('sgEnter');
  var video = doc.getElementById('sgVideo');
  var openFrame = doc.getElementById('sgOpenFrame');
  var skipBtn = doc.getElementById('sgSkip');
  var scroller = doc.getElementById('sgScroll');
  var hero = doc.getElementById('sgHero');
  var heroBg = doc.getElementById('sgHeroBg');
  var heroImg = doc.getElementById('sgHeroImg');
  var titleImg = doc.getElementById('sgTitleImg');
  var cue = root.querySelector('.sg-cue');

  var reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  var HOLD_FINAL_FRAME_MS = 450;   /* hold the open doors before the crossfade */
  var SCENE_FADE_MS = 1800;        /* matches .sg-scroll opacity transition    */
  var START_TIMEOUT_MS = 9000;     /* film never started → open-door still     */
  var STALL_LIMIT = 3;             /* × 2.5 s without progress → continue       */
  var SKIP_DELAY_MS = 1100;

  var state = 'cover';             /* cover | intro | scene */
  var sceneShown = false;
  var playing = false;
  var videoBroken = false;
  var stallTimer = 0;
  var assetsPromise = null;

  function each(list, fn) { Array.prototype.forEach.call(list, fn); }


  /* ---------------------------------------------------------
     background music · never plays over the film's own sound
     --------------------------------------------------------- */
  var music = doc.getElementById('sgMusic');
  var musicBtn = doc.getElementById('sgMusicBtn');
  var MUSIC_VOL = 0.72;
  var musicWanted = true;          /* false once the guest pauses it themselves */
  var hiddenPause = false;
  var fadeTimer = 0;
  var musicStarted = false;

  function setMusicUi(on) {
    if (!musicBtn) return;
    musicBtn.classList.toggle('is-playing', on);
    musicBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
    musicBtn.setAttribute('aria-label', on ? 'Pause music' : 'Play music');
  }

  /* called inside the Enter tap: unlocks audio on iOS / Safari without sound */
  function primeMusic() {
    if (!music) return;
    music.preload = 'auto';
    music.muted = true;
    var p;
    try { p = music.play(); } catch (e) { return; }
    var stop = function () {
      if (musicStarted) return;                /* the real playback already began — leave it */
      try { music.pause(); music.currentTime = 0; } catch (e) {}
      music.muted = false;
    };
    if (p && p.then) p.then(stop, function () { music.muted = false; }); else stop();
  }

  function fadeIn() {
    clearInterval(fadeTimer);
    var t0 = Date.now();
    fadeTimer = setInterval(function () {
      var k = Math.min(1, (Date.now() - t0) / 2200);
      try { music.volume = MUSIC_VOL * k; } catch (e) {}
      if (k >= 1) clearInterval(fadeTimer);
    }, 80);
  }

  function playMusic(fade) {
    if (!music) return;
    musicStarted = true;
    music.muted = false;
    try { music.volume = fade ? 0 : MUSIC_VOL; } catch (e) {}
    var p;
    try { p = music.play(); } catch (e) { return; }
    var ok = function () { setMusicUi(true); if (fade) fadeIn(); };
    if (p && p.then) {
      p.then(ok).catch(function () {
        /* blocked: start on the guest's next touch */
        setMusicUi(false);
        try { music.volume = MUSIC_VOL; } catch (e) {}
        var unlock = function () {
          doc.removeEventListener('pointerdown', unlock, true);
          if (musicWanted && music.paused) music.play().then(function () { setMusicUi(true); }, function () {});
        };
        doc.addEventListener('pointerdown', unlock, true);
      });
    } else ok();
  }

  function showMusic() {
    if (!musicBtn) return;
    musicBtn.hidden = false;
    requestAnimationFrame(function () { musicBtn.classList.add('is-visible'); });
  }

  if (musicBtn) musicBtn.addEventListener('click', function () {
    if (music.paused) { musicWanted = true; playMusic(false); }
    else { musicWanted = false; music.pause(); setMusicUi(false); }
  });

  if (music) {
    music.addEventListener('play', function () { setMusicUi(true); });
    music.addEventListener('pause', function () { setMusicUi(false); });
    /* pause while the phone is locked / the tab is in the background */
    doc.addEventListener('visibilitychange', function () {
      if (state !== 'scene') return;
      if (doc.hidden) {
        if (!music.paused) { hiddenPause = true; music.pause(); }
      } else if (hiddenPause && musicWanted) {
        hiddenPause = false;
        playMusic(true);
      }
    });
  }

  /* ---------------------------------------------------------
     first-scene images · loaded + decoded while the film plays
     --------------------------------------------------------- */
  function decodeImg(img) {
    return new Promise(function (resolve) {
      if (!img) { resolve(); return; }
      var done = function () { if (img.decode) img.decode().then(resolve, resolve); else resolve(); };
      if (!img.getAttribute('src')) img.src = img.getAttribute('data-src');
      if (img.complete && img.naturalWidth > 0) { done(); return; }
      img.addEventListener('load', done, { once: true });
      img.addEventListener('error', resolve, { once: true });
    });
  }

  function loadSceneAssets() {
    if (assetsPromise) return assetsPromise;
    assetsPromise = Promise.race([
      Promise.all([decodeImg(heroImg), decodeImg(titleImg)]),
      new Promise(function (r) { setTimeout(r, 6000); })
    ]);
    return assetsPromise;
  }

  /* warm the hero once the film has buffered (the film wins the network first) */
  function warmLater() {
    var go = function () { setTimeout(loadSceneAssets, 400); };
    if (video.readyState >= 3) go();
    else {
      video.addEventListener('canplaythrough', go, { once: true });
      setTimeout(loadSceneAssets, 7000);
    }
  }
  if (doc.readyState === 'complete') warmLater(); else window.addEventListener('load', warmLater);

  /* ---------------------------------------------------------
     floating gold particles (cheap CSS dots)
     --------------------------------------------------------- */
  var particlesBuilt = false;
  function buildParticles() {
    if (particlesBuilt || reduceMotion) return;
    particlesBuilt = true;
    var small = window.innerWidth < 600;
    each(root.querySelectorAll('.sg-particles'), function (box) {
      var n = parseInt(box.getAttribute('data-count'), 10) || 10;
      if (small) n = Math.round(n * 0.75);
      var rise = parseInt(box.getAttribute('data-rise'), 10) || -120;
      var frag = doc.createDocumentFragment();
      for (var i = 0; i < n; i++) {
        var el = doc.createElement('i');
        el.style.cssText =
          '--x:' + (Math.random() * 100).toFixed(1) + '%;' +
          '--y:' + (20 + Math.random() * 78).toFixed(1) + '%;' +
          '--s:' + (2 + Math.random() * 3.6).toFixed(1) + 'px;' +
          '--t:' + (11 + Math.random() * 11).toFixed(1) + 's;' +
          '--d:-' + (Math.random() * 18).toFixed(1) + 's;' +
          '--dx:' + (Math.random() * 44 - 22).toFixed(0) + 'px;' +
          '--rise:' + Math.round(rise * (0.55 + Math.random() * 0.45)) + 'px';
        frag.appendChild(el);
      }
      box.appendChild(frag);
    });
  }

  /* ---------------------------------------------------------
     scroll reveals (IntersectionObserver, root = scroller)
     --------------------------------------------------------- */
  function startObservers() {
    var targets = root.querySelectorAll('.sg-rv, .sg-rv-media, .sg-sec[data-rv]');
    if (!('IntersectionObserver' in window)) {
      each(targets, function (el) { el.classList.add('in'); });
      each(root.querySelectorAll('.sg-sec'), function (s) { s.classList.add('is-vis'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        en.target.classList.add('in');
        io.unobserve(en.target);
      });
    }, { root: scroller, threshold: 0.18, rootMargin: '0px 0px -7% 0px' });
    each(targets, function (el) { io.observe(el); });

    /* sections animate (particles, twinkle, lantern) only while on screen */
    var vio = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { en.target.classList.toggle('is-vis', en.isIntersecting); });
    }, { root: scroller, threshold: 0 });
    each(root.querySelectorAll('.sg-sec'), function (s) { vio.observe(s); });
  }

  /* ---------------------------------------------------------
     hero parallax (transform only, rAF-throttled)
     --------------------------------------------------------- */
  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      ticking = false;
      var y = scroller.scrollTop;
      if (!reduceMotion && heroBg && y < hero.offsetHeight + 40) {
        heroBg.style.transform = 'translate3d(0,' + (y * 0.24).toFixed(1) + 'px,0)';
      }
      if (cue) cue.style.opacity = y > 48 ? '0' : '';
    });
  }
  scroller.addEventListener('scroll', onScroll, { passive: true });

  /* ---------------------------------------------------------
     opening film
     --------------------------------------------------------- */
  function showSkip() { if (state === 'intro' && !sceneShown) skipBtn.classList.add('is-on'); }
  function hideSkip() { skipBtn.classList.remove('is-on'); }

  function watchStall() {
    clearInterval(stallTimer);
    var last = -1, stuck = 0;
    stallTimer = setInterval(function () {
      if (state !== 'intro' || sceneShown) { clearInterval(stallTimer); return; }
      var t = video.currentTime;
      if (!video.paused && !video.ended && t === last) {
        if (++stuck >= STALL_LIMIT) { clearInterval(stallTimer); fallbackToOpenDoors(); }
      } else stuck = 0;
      last = t;
    }, 2500);
  }

  function startVideo() {
    try { video.currentTime = 0; } catch (e) {}
    video.loop = false;
    video.controls = false;
    video.muted = false;
    video.volume = 1;

    function blocked() {
      /* sound refused → silent playback, otherwise continue without the film */
      video.muted = true;
      var q;
      try { q = video.play(); } catch (e) { fallbackToOpenDoors(); return; }
      if (q && q.catch) q.catch(function () { fallbackToOpenDoors(); });
    }

    var p;
    try { p = video.play(); } catch (e) { blocked(); return; }
    if (p && p.catch) p.catch(function (err) {
      if (state !== 'intro' || sceneShown) return;
      if (err && err.name === 'AbortError') return;
      blocked();
    });

    setTimeout(function () {
      if (!playing && state === 'intro' && !sceneShown) fallbackToOpenDoors();
    }, START_TIMEOUT_MS);
  }

  function fallbackToOpenDoors() {
    if (state !== 'intro' || sceneShown) return;
    clearInterval(stallTimer);
    hideSkip();
    liftCover();
    try { video.pause(); } catch (e) {}
    openFrame.hidden = false;
    openFrame.removeAttribute('loading');
    void openFrame.offsetWidth;
    openFrame.classList.add('is-on');
    toScene(900);
  }

  function liftCover() {
    root.classList.remove('is-loading');
    root.classList.add('is-playing');                            /* cover text fades away */
  }

  video.addEventListener('playing', function () {
    if (state !== 'intro') return;
    liftCover();
    playing = true;
    watchStall();
    setTimeout(showSkip, SKIP_DELAY_MS);
  });

  /* the next scene is triggered by the film's real end, not a timer */
  video.addEventListener('ended', function () {
    if (state !== 'intro') return;
    clearInterval(stallTimer);
    hideSkip();
    toScene(reduceMotion ? 200 : HOLD_FINAL_FRAME_MS);   /* film rests on its final frame */
  });

  video.addEventListener('error', function () {
    videoBroken = true;
    if (state === 'intro' && !sceneShown) fallbackToOpenDoors();
  });
  var srcEl = video.querySelector('source');
  if (srcEl) srcEl.addEventListener('error', function () {
    videoBroken = true;
    if (state === 'intro' && !sceneShown) fallbackToOpenDoors();
  });

  function skip() {
    if (state !== 'intro' || sceneShown) return;
    try { video.pause(); } catch (e) {}
    toScene(120);
  }
  skipBtn.addEventListener('click', skip);

  doc.addEventListener('visibilitychange', function () {
    if (doc.hidden || state !== 'intro' || sceneShown) return;
    if (playing && video.paused && !video.ended) {
      var p = video.play();
      if (p && p.catch) p.catch(function () { toScene(200); });
    }
  });

  /* ---------------------------------------------------------
     film → garden crossfade → hero choreography
     --------------------------------------------------------- */
  function toScene(hold) {
    if (state !== 'intro' || sceneShown) return;
    sceneShown = true;
    clearInterval(stallTimer);
    hideSkip();
    liftCover();
    var assets = loadSceneAssets();

    setTimeout(function () {
      assets.then(function () {
        state = 'scene';
        buildParticles();
        startObservers();

        root.classList.add('is-scene');                          /* 1 · crossfade (CSS)      */
        setTimeout(function () { root.classList.add('is-hero-ready'); }, reduceMotion ? 0 : 500);
        setTimeout(function () {                                  /* music, after the film's sound */
          showMusic();
          if (musicWanted) playMusic(true);
        }, reduceMotion ? 300 : 900);
                                                                  /* 2 · overlay, title, names */
        setTimeout(function () {                                  /* 3 · release the film     */
          intro.hidden = true;
          try { video.pause(); video.removeAttribute('autoplay'); } catch (e) {}
          try { scroller.focus({ preventScroll: true }); } catch (e) {}
          onScroll();
        }, reduceMotion ? 700 : SCENE_FADE_MS + 200);
      });
    }, hold || 0);
  }

  /* ---------------------------------------------------------
     enter
     --------------------------------------------------------- */
  function enter() {
    if (state !== 'cover') return;
    state = 'intro';
    primeMusic();

    /* keep the cover up until the film really moves — no frozen or black beat */
    if (video.readyState < 3) {
      root.classList.add('is-loading');
      enterBtn.textContent = 'Opening the doors\u2026';
      enterBtn.setAttribute('aria-busy', 'true');
    }
    loadSceneAssets();

    if (reduceMotion || videoBroken || video.networkState === 3 || video.error) {
      liftCover();
      openFrame.hidden = false;
      openFrame.classList.add('is-on');
      toScene(700);
      return;
    }
    /* play() runs inside the tap so the film may play with sound (iOS / Safari) */
    startVideo();
  }

  enterBtn.addEventListener('click', function (e) { e.stopPropagation(); enter(); });
  cover.addEventListener('click', enter);

  doc.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && state === 'intro') skip();
  });

  /* touches on the film never scroll anything */
  intro.addEventListener('touchmove', function (e) { e.preventDefault(); }, { passive: false });

  each(root.querySelectorAll('[data-sg-scroll]'), function (btn) {
    btn.addEventListener('click', function () {
      var t = root.querySelector(btn.getAttribute('data-sg-scroll'));
      if (!t) return;
      scroller.scrollTo({ top: t.offsetTop, behavior: reduceMotion ? 'auto' : 'smooth' });
    });
  });
})();
