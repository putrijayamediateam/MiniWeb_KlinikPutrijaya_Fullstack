// Homepage interactions: panel scroller, database-driven service list and care chips, and visit-step tabs.

document.addEventListener("DOMContentLoaded", () => {
  initPanelScroller();
  initHomePromotion();
  initServiceCategories();
  initStepTabs();
});

function initPanelScroller() {
  const scroller =
    document.querySelector(
      '[data-panel-scroller]'
    );

  const track =
    scroller?.querySelector(
      '.panel-track'
    );

  if (
    !scroller ||
    !track ||
    track.dataset.cloned === 'true'
  ) {
    return;
  }

  /*
    Gandakan logo sekali sahaja untuk
    menghasilkan loop berterusan.
  */
  track.insertAdjacentHTML(
    'beforeend',
    track.innerHTML
  );

  track.dataset.cloned = 'true';

  const reduceMotion =
    window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

  const speed =
    reduceMotion ? 0 : 0.55;

  let animationFrameId = null;
  let resumeTimer = null;

  let isInteracting = false;
  let startPointerX = 0;
  let startScrollLeft = 0;

  /*
    Nilai berasingan ini penting untuk Safari.
    Ia menyimpan pergerakan pecahan seperti
    0.55px tanpa dibundarkan kepada kosong.
  */
  let virtualScrollLeft = 1;

  function getLoopWidth() {
    return track.scrollWidth / 2;
  }

  function normalizePosition() {
    const loopWidth =
      getLoopWidth();

    if (!loopWidth) {
      return;
    }

    if (
      virtualScrollLeft >=
      loopWidth
    ) {
      virtualScrollLeft -=
        loopWidth;
    }

    if (
      virtualScrollLeft <= 0
    ) {
      virtualScrollLeft +=
        loopWidth;
    }

    scroller.scrollLeft =
      virtualScrollLeft;
  }

  function pauseAutoScroll() {
    isInteracting = true;

    window.clearTimeout(
      resumeTimer
    );
  }

  function resumeAutoScroll(
    delay = 700
  ) {
    window.clearTimeout(
      resumeTimer
    );

    resumeTimer =
      window.setTimeout(
        () => {
          virtualScrollLeft =
            scroller.scrollLeft;

          isInteracting =
            false;
        },
        delay
      );
  }

  function startInteraction(
    pointerX
  ) {
    pauseAutoScroll();

    startPointerX =
      pointerX;

    startScrollLeft =
      scroller.scrollLeft;

    virtualScrollLeft =
      startScrollLeft;

    scroller.classList.add(
      'is-dragging'
    );
  }

  function moveInteraction(
    pointerX
  ) {
    if (!isInteracting) {
      return;
    }

    const distance =
      pointerX -
      startPointerX;

    virtualScrollLeft =
      startScrollLeft -
      distance;

    normalizePosition();
  }

  function endInteraction() {
    scroller.classList.remove(
      'is-dragging'
    );

    virtualScrollLeft =
      scroller.scrollLeft;

    resumeAutoScroll();
  }

  function autoScroll() {
    if (
      !isInteracting &&
      speed > 0
    ) {
      virtualScrollLeft +=
        speed;

      normalizePosition();
    }

    animationFrameId =
      window.requestAnimationFrame(
        autoScroll
      );
  }

  scroller.addEventListener(
    'mousedown',
    (event) => {
      event.preventDefault();

      startInteraction(
        event.pageX
      );
    }
  );

  window.addEventListener(
    'mousemove',
    (event) => {
      if (!isInteracting) {
        return;
      }

      event.preventDefault();

      moveInteraction(
        event.pageX
      );
    }
  );

  window.addEventListener(
    'mouseup',
    () => {
      if (isInteracting) {
        endInteraction();
      }
    }
  );

  scroller.addEventListener(
    'touchstart',
    (event) => {
      const touch =
        event.touches[0];

      if (!touch) {
        return;
      }

      startInteraction(
        touch.pageX
      );
    },
    {
      passive: true,
    }
  );

  scroller.addEventListener(
    'touchmove',
    (event) => {
      const touch =
        event.touches[0];

      if (
        !touch ||
        !isInteracting
      ) {
        return;
      }

      moveInteraction(
        touch.pageX
      );
    },
    {
      passive: true,
    }
  );

  scroller.addEventListener(
    'touchend',
    endInteraction,
    {
      passive: true,
    }
  );

  scroller.addEventListener(
    'touchcancel',
    endInteraction,
    {
      passive: true,
    }
  );

  scroller.addEventListener(
    'wheel',
    (event) => {
      event.preventDefault();

      pauseAutoScroll();

      virtualScrollLeft +=
        event.deltaY ||
        event.deltaX;

      normalizePosition();
      resumeAutoScroll(900);
    },
    {
      passive: false,
    }
  );

  /*
    Selaraskan semula selepas resize
    atau pertukaran orientasi phone.
  */
  window.addEventListener(
    'resize',
    () => {
      virtualScrollLeft =
        scroller.scrollLeft ||
        1;

      normalizePosition();
    }
  );

  scroller.scrollLeft = 1;
  virtualScrollLeft = 1;

  autoScroll();

  /*
    Hentikan animation frame jika elemen
    dibuang daripada halaman.
  */
  window.addEventListener(
    'pagehide',
    () => {
      if (animationFrameId) {
        window.cancelAnimationFrame(
          animationFrameId
        );
      }

      window.clearTimeout(
        resumeTimer
      );
    },
    {
      once: true,
    }
  );
}

// Same API base rule as js/api.js, which this page does not load.
function homeApiBase() {
  if (window.KP_API_BASE) {
    return window.KP_API_BASE;
  }

  return ['localhost', '127.0.0.1'].includes(window.location.hostname)
    ? 'http://localhost:4000/api'
    : 'https://backend-production-d730.up.railway.app/api';
}

const HOME_ARROW_ICON =
  '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';

function homeServiceRow(name, description, href) {
  const row = document.createElement('a');
  row.className = 'home-service-row';
  row.href = href;

  const text = document.createElement('span');
  text.className = 'home-service-text';

  const title = document.createElement('span');
  title.className = 'home-service-name';
  title.textContent = name;
  text.append(title);

  if (description) {
    const desc = document.createElement('span');
    desc.className = 'home-service-desc';
    desc.textContent = description;
    text.append(desc);
  }

  const arrow = document.createElement('span');
  arrow.className = 'home-arrow';
  arrow.setAttribute('aria-hidden', 'true');
  arrow.innerHTML = HOME_ARROW_ICON;

  row.append(text, arrow);
  return row;
}

// Uploaded images are stored as paths on the backend (same rule as js/promotions.js).
function homeImageUrl(imageUrl) {
  const clean = String(imageUrl || '').trim().replace(/\\/g, '/');
  if (!clean || /^https?:\/\//i.test(clean)) return clean;
  return `${new URL(homeApiBase()).origin}/${clean.replace(/^\/+/, '')}`;
}

// Only web links and links within the site; never javascript: or data: URLs.
function homeSafeLink(link, fallback) {
  const value = String(link || '').trim();
  return /^(https?:\/\/|\/|#|[\w-]+\.html)/i.test(value) ? value : fallback;
}

const HOME_PROMO_INTERVAL_MS = 3000;

// Fills one slide from the promotion template.
function homePromoSlide(template, promo, index, total) {
  const slide = template.content.firstElementChild.cloneNode(true);
  const part = (name) => slide.querySelector(`[data-home-promo-${name}]`);
  const fill = (node, text) => {
    node.textContent = text || '';
    node.hidden = !text;
  };
  const link = homeSafeLink(promo.cta_link, 'promotions.html');

  slide.setAttribute('aria-label', `${index + 1} daripada ${total}`);
  fill(part('badge'), promo.badge);
  part('title').textContent = promo.title;
  fill(part('description'), promo.description);

  const details = String(promo.details || '').split('\n').map((line) => line.trim()).filter(Boolean);
  part('details').replaceChildren(...details.map((line) => {
    const item = document.createElement('li');
    item.textContent = line;
    return item;
  }));
  part('details').hidden = !details.length;

  const cta = part('cta');
  cta.href = link;
  cta.textContent = promo.cta_label || 'Lihat promosi';

  const image = homeImageUrl(promo.image_url);
  if (image) {
    part('image').src = image;
    part('image').alt = `Poster promosi: ${promo.title}`;
    part('visual').href = link;
    part('visual').hidden = false;
  }

  return slide;
}

// Active promotions switched "Homepage On" in admin → Promotions (in order)
// rotate on the homepage every 3 seconds. With none active, the banner and section stay hidden.
async function initHomePromotion() {
  const section = document.querySelector('[data-home-promo]');
  const announce = document.querySelector('[data-home-promo-announce]');
  const template = section?.querySelector('[data-home-promo-template]');
  if (!section || !template) return;

  try {
    const response = await fetch(`${homeApiBase()}/promotions`);
    if (!response.ok) throw new Error(`Promotions request failed (${response.status}).`);

    const data = await response.json();
    // show_on_homepage is missing until migration 09 runs: treat as on.
    const promotions = Array.isArray(data)
      ? data.filter((item) => item && item.title &&
        (item.show_on_homepage === undefined || Number(item.show_on_homepage) === 1))
      : [];
    if (!promotions.length) return;

    const slides = promotions.map((promo, index) => homePromoSlide(template, promo, index, promotions.length));
    section.querySelector('[data-home-promo-slides]').replaceChildren(...slides);
    section.hidden = false;

    if (announce) {
      const first = promotions[0];
      announce.querySelector('[data-home-promo-announce-text]').textContent =
        first.badge ? `${first.badge} — ${first.title}` : first.title;
      announce.hidden = false;
    }

    homePromoCarousel(section, slides);
  } catch (error) {
    // Without promotion data the homepage simply has no promo section.
    console.warn('Could not load the homepage promotions:', error);
  }
}

// Slides stack in one grid cell (no height jump). Rotation pauses while the
// visitor hovers or focuses the section, when the tab is hidden, after the
// pause button, and never starts for visitors who prefer reduced motion.
function homePromoCarousel(section, slides) {
  const controls = section.querySelector('[data-home-promo-controls]');
  const dotsBox = section.querySelector('[data-home-promo-dots]');
  const pauseButton = section.querySelector('[data-home-promo-pause]');
  let current = 0;
  let hovered = false;
  let focused = false;
  let paused = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const dots = slides.map((slide, index) => {
    const dot = document.createElement('button');
    dot.type = 'button';
    dot.className = 'home-promo-dot';
    dot.setAttribute('aria-label', `Promosi ${index + 1}`);
    dot.addEventListener('click', () => show(index));
    return dot;
  });

  function show(index) {
    current = (index + slides.length) % slides.length;
    slides.forEach((slide, i) => {
      const active = i === current;
      slide.classList.toggle('is-active', active);
      slide.setAttribute('aria-hidden', String(!active));
      slide.inert = !active;
    });
    dots.forEach((dot, i) => dot.setAttribute('aria-current', String(i === current)));
  }

  function renderPause() {
    pauseButton.textContent = paused ? 'Main' : 'Jeda';
    pauseButton.setAttribute('aria-pressed', String(paused));
  }

  show(0);
  if (slides.length < 2) return;

  dotsBox.replaceChildren(...dots);
  controls.hidden = false;
  renderPause();

  pauseButton.addEventListener('click', () => {
    paused = !paused;
    renderPause();
  });
  section.addEventListener('mouseenter', () => { hovered = true; });
  section.addEventListener('mouseleave', () => { hovered = false; });
  section.addEventListener('focusin', () => { focused = true; });
  section.addEventListener('focusout', (event) => {
    focused = section.contains(event.relatedTarget);
  });

  window.setInterval(() => {
    if (paused || hovered || focused || document.hidden) return;
    show(current + 1);
  }, HOME_PROMO_INTERVAL_MS);
}

// Service categories are database-driven: never hardcode them here.
async function initServiceCategories() {
  const list = document.querySelector('[data-home-service-list]');
  const chips = document.querySelector('[data-home-care-chips]');

  if (!list && !chips) return;

  try {
    const response = await fetch(`${homeApiBase()}/service-categories`);

    if (!response.ok) {
      throw new Error(`Service categories request failed (${response.status}).`);
    }

    const data = await response.json();

    if (!Array.isArray(data)) {
      throw new Error('Invalid service categories response.');
    }

    const categories = data
      .filter((category) => Number(category.is_active) === 1 && category.name && category.slug)
      .sort((first, second) => (
        Number(first.sort_order || 0) - Number(second.sort_order || 0) ||
        String(first.name).localeCompare(String(second.name))
      ))
      .slice(0, 6);

    if (!categories.length) return;

    const categoryHref = (category) => `services.html?category=${encodeURIComponent(category.slug)}`;

    if (chips) {
      chips.replaceChildren(...categories.map((category) => {
        const chip = document.createElement('a');
        chip.href = categoryHref(category);
        chip.textContent = category.name;
        return chip;
      }));
      chips.hidden = false;
    }

    if (list) {
      list.replaceChildren(
        ...categories.map((category) => homeServiceRow(
          category.name,
          category.short_description,
          categoryHref(category)
        )),
        homeServiceRow('Semua rawatan', 'Lihat senarai penuh rawatan kami', 'services.html')
      );
    }
  } catch (error) {
    // The static "Semua rawatan" link stays in place and the chips stay hidden.
    console.warn('Could not load service categories:', error);
  }
}

function initStepTabs() {
  const container = document.querySelector('[data-home-steps]');
  const tabs = container ? Array.from(container.querySelectorAll('[role="tab"]')) : [];

  if (!tabs.length) return;

  function select(nextTab, moveFocus) {
    tabs.forEach((tab) => {
      const selected = tab === nextTab;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      document.getElementById(tab.getAttribute('aria-controls')).hidden = !selected;
    });

    if (moveFocus) nextTab.focus();
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => select(tab, false));

    tab.addEventListener('keydown', (event) => {
      const keys = { ArrowRight: 1, ArrowLeft: -1 };

      if (event.key in keys) {
        event.preventDefault();
        select(tabs[(index + keys[event.key] + tabs.length) % tabs.length], true);
      } else if (event.key === 'Home' || event.key === 'End') {
        event.preventDefault();
        select(event.key === 'Home' ? tabs[0] : tabs[tabs.length - 1], true);
      }
    });
  });
}
