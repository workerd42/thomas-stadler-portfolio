
/* ============================================================
   STATE
============================================================ */
let currentSlide = 0;
let currentTlEntry = 0;
const TOTAL = 6;
const TL_ENTRIES = 6;
const SLIDE_NAMES = ['Startseite','Über mich','Berufserfahrung','Ausbildung','Skills','Kontakt'];
const LIGHT_SLIDES = new Set([0, 2, 4]);

const stage       = document.getElementById('stage');
const progressFill= document.getElementById('progressFill');
const dots        = document.querySelectorAll('.dot');
const counter     = document.getElementById('slideCounter');
const navPrev     = document.getElementById('navPrev');
const navNext     = document.getElementById('navNext');
const announcer   = document.getElementById('slide-announce');

/* ============================================================
   NAVIGATION
============================================================ */
function goTo(n) {
  const from = currentSlide;
  n = Math.max(0, Math.min(TOTAL - 1, n));
  if (n === currentSlide) return;
  // Entering timeline: entry based on direction
  if (n === 2) currentTlEntry = from > 2 ? TL_ENTRIES - 1 : 0;
  currentSlide = n;
  update();
}

function update() {
  stage.style.transform = `translateX(-${currentSlide * 100}vw)`;

  // Progress
  progressFill.style.width = ((currentSlide / (TOTAL - 1)) * 100) + '%';

  // Dots — FIX A-5: aria-current
  const isLight = LIGHT_SLIDES.has(currentSlide);
  dots.forEach((d, i) => {
    const active = i === currentSlide;
    d.classList.toggle('active', active);
    d.classList.toggle('on-light', isLight);
    d.setAttribute('aria-current', active ? 'true' : 'false');
  });

  // Counter
  counter.textContent =
    String(currentSlide + 1).padStart(2,'0') + ' / ' +
    String(TOTAL).padStart(2,'0');
  counter.classList.toggle('on-light', isLight);

  // Arrow colors
  const arrowColor = isLight ? 'var(--text)' : 'var(--text-inv)';
  navPrev.style.color = arrowColor;
  navNext.style.color = arrowColor;

  // FIX A-1: Screen Reader Announcement
  announcer.textContent =
    `Abschnitt ${currentSlide + 1} von ${TOTAL}: ${SLIDE_NAMES[currentSlide]}`;

  // Timeline
  if (currentSlide === 2) {
    animateTimeline();
  } else {
    tlOvershoot = 0; // Grace-Period-Counter zurücksetzen
  }
}

/* ============================================================
   WHEEL — mit Grace-Period an Timeline-Grenzen
============================================================ */
let wheelLocked  = false;
let tlOvershoot  = 0;
const TL_THRESHOLD = 220; // px Overshoot bevor Slide-Wechsel

function lockWheel() {
  if (wheelLocked) return;
  wheelLocked = true;
  stage.addEventListener('transitionend', () => { wheelLocked = false; }, { once: true });
  setTimeout(() => { wheelLocked = false; }, 950); // Fallback
}

document.addEventListener('wheel', (e) => {

  // ── MODAL OFFEN: Hintergrund komplett einfrieren ─────────────
  const overlay = document.getElementById('modalOverlay');
  if (overlay && overlay.classList.contains('open')) {
    const modal = document.getElementById('modal');
    // Scroll INNERHALB des Modals → native overflow-y nutzen
    if (modal && modal.contains(e.target)) return;
    // Scroll AUSSERHALB (Backdrop) → komplett blockieren
    e.preventDefault();
    return;
  }

  // ── TIMELINE: zwischen Positionen navigieren ─────────────────
  if (currentSlide === 2) {
    const goDown = e.deltaY > 0;
    const goUp   = e.deltaY < 0;
    tlOvershoot += Math.abs(e.deltaY);
    if (tlOvershoot >= TL_THRESHOLD && !wheelLocked) {
      tlOvershoot = 0;
      lockWheel();
      if (goDown) {
        if (currentTlEntry < TL_ENTRIES - 1) tlGoTo(currentTlEntry + 1, 'down');
        else goTo(3);
      } else {
        if (currentTlEntry > 0) tlGoTo(currentTlEntry - 1, 'up');
        else goTo(1);
      }
    }
    return;
  }

  // ── ANDERE SLIDES: horizontale Navigation ────────────────────
  if (wheelLocked) return;
  const delta = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
  if (Math.abs(delta) < 30) return;

  lockWheel();
  if (delta > 0) goTo(currentSlide + 1);
  else           goTo(currentSlide - 1);
}, { passive: false });

/* ============================================================
   KEYBOARD
============================================================ */
document.addEventListener('keydown', (e) => {
  const tag = document.activeElement?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') return;
  // Slide 3: Hoch/Runter navigiert zwischen Positionen
  if (currentSlide === 2) {
    if (e.key === 'ArrowDown') { e.preventDefault(); tlStep(1);  return; }
    if (e.key === 'ArrowUp')   { e.preventDefault(); tlStep(-1); return; }
  }
  if (e.key === 'ArrowRight' || e.key === 'ArrowDown')  goTo(currentSlide + 1);
  if (e.key === 'ArrowLeft'  || e.key === 'ArrowUp')    goTo(currentSlide - 1);
  if (e.key === 'Home') goTo(0);
  if (e.key === 'End')  goTo(TOTAL - 1);
});

/* ============================================================
   TOUCH SWIPE
============================================================ */
let touchStartX = 0, touchStartY = 0;
document.addEventListener('touchstart', (e) => {
  touchStartX = e.touches[0].clientX;
  touchStartY = e.touches[0].clientY;
}, { passive: true });
document.addEventListener('touchend', (e) => {
  const dx = touchStartX - e.changedTouches[0].clientX;
  const dy = touchStartY - e.changedTouches[0].clientY;
  // Slide 3: vertikaler Swipe navigiert zwischen Positionen
  if (currentSlide === 2 && Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 50) {
    if (dy > 0) {
      if (currentTlEntry < TL_ENTRIES - 1) tlGoTo(currentTlEntry + 1, 'down');
      else goTo(3);
    } else {
      if (currentTlEntry > 0) tlGoTo(currentTlEntry - 1, 'up');
      else goTo(1);
    }
    return;
  }
  if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 50) {
    if (dx > 0) goTo(currentSlide + 1);
    else        goTo(currentSlide - 1);
  }
}, { passive: true });

/* ============================================================
   TIMELINE — Fullscreen Panel System
============================================================ */
let timelineInitialized = false;

function tlGoTo(n, direction) {
  if (n < 0)            { goTo(1); return; }
  if (n >= TL_ENTRIES)  { goTo(3); return; }
  const dir = direction || (n > currentTlEntry ? 'down' : 'up');
  currentTlEntry = n;
  updateTlPanel(n, dir);
  animateFuse(n);
}

function tlStep(delta) { tlGoTo(currentTlEntry + delta); }

function updateTlPanel(idx, direction) {
  const panels = document.querySelectorAll('.tl-panel');
  const tlDots = document.querySelectorAll('.tl-dot');

  panels.forEach((p, i) => {
    p.classList.remove('active','exit-up','exit-down');
    if      (i === idx)                                p.classList.add('active');
    else if (direction === 'down' && i < idx)          p.classList.add('exit-up');
    else if (direction === 'up'   && i > idx)          p.classList.add('exit-down');
  });

  tlDots.forEach((d, i) => {
    d.classList.toggle('active', i === idx);
    d.classList.toggle('done',   i < idx);
  });

  // Nav-Buttons
  const prevBtn = document.getElementById('tlNavPrev');
  const nextBtn = document.getElementById('tlNavNext');
  if (prevBtn) prevBtn.classList.toggle('visible', idx > 0);
  if (nextBtn) nextBtn.style.opacity = idx >= TL_ENTRIES - 1 ? '0.2' : '0.45';

  // Counter
  const ctr = document.getElementById('tlCounter');
  if (ctr) ctr.textContent = (idx + 1) + ' / 6';
}

function animateFuse(toIdx) {
  const fill = document.getElementById('tlSpineFill');
  if (!fill) return;
  // Track läuft von 15% bis 85% der Spine-Höhe
  const pct = toIdx === 0 ? 0 : (toIdx / (TL_ENTRIES - 1)) * 100;
  fill.style.height = pct + '%';
  fill.classList.add('burning');
  setTimeout(() => fill.classList.remove('burning'), 950);
}

function animateTimeline() {
  // Dot-Positionen einmalig setzen
  if (!timelineInitialized) {
    timelineInitialized = true;
    const tlDots = document.querySelectorAll('.tl-dot');
    tlDots.forEach((dot, i) => {
      dot.style.top = (15 + (i / (TL_ENTRIES - 1)) * 70) + '%';
    });
  }
  // Aktuelles Panel + Fuse
  updateTlPanel(currentTlEntry, null);
  requestAnimationFrame(() => {
    setTimeout(() => animateFuse(currentTlEntry), 220);
  });
}

/* ============================================================
   FIX C-4: KONTAKTFORMULAR
============================================================ */
const form       = document.getElementById('contactForm');
const submitBtn  = document.getElementById('contactSubmit');
const formStatus = document.getElementById('formStatus');

form.addEventListener('submit', async (e) => {
  e.preventDefault();

  // Client-seitige Validierung
  const name    = document.getElementById('contact-name').value.trim();
  const email   = document.getElementById('contact-email').value.trim();
  const message = document.getElementById('contact-message').value.trim();

  if (!name || !email || !message) {
    formStatus.textContent = 'Bitte füllen Sie alle Felder aus.';
    formStatus.className = 'form-status error';
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    formStatus.textContent = 'Bitte geben Sie eine gültige E-Mail-Adresse ein.';
    formStatus.className = 'form-status error';
    return;
  }

  submitBtn.disabled = true;
  formStatus.textContent = 'Wird gesendet\u2026';
  formStatus.className = 'form-status';

  try {
    const response = await fetch(form.action, {
      method: 'POST',
      body: new FormData(form),
      headers: { Accept: 'application/json' }
    });

    if (response.ok) {
      formStatus.textContent = 'Vielen Dank \u2014 Ihre Nachricht wurde gesendet.';
      formStatus.className = 'form-status success';
      form.reset();
    } else {
      throw new Error('Server-Fehler');
    }
  } catch {
    formStatus.textContent = 'Fehler beim Senden. Bitte schreiben Sie direkt an stadler.wt@gmail.com';
    formStatus.className = 'form-status error';
  } finally {
    submitBtn.disabled = false;
  }
});

/* ============================================================
   JOBS DATA
============================================================ */
const JOBS = [
  {
    role: 'Mediendesigner Online',
    company: 'Süddeutsche Zeitung',
    location: 'München',
    period: 'seit 05/2023 — aktuell',
    tasks: [
      'Konzeption und Erstellung digitaler Advertorials und Premium-Werbemittel für sämtliche digitale Kanäle der Süddeutschen Zeitung — von der ersten Skizze bis zur technischen Umsetzung.',
      'Entwicklung modularer, wiederverwendbarer UI-Komponenten auf Basis der Corporate-Identity-Vorgaben unter Einsatz moderner Web-Technologien (HTML5, CSS3, JavaScript).',
      'Aktive Mitarbeit an digitalen Transformations- und Medienprojekten mit Fokus auf gestalterische Konsistenz, technische Umsetzbarkeit und redaktionelle Qualität.',
    ],
    zeugnis: null
  },
  {
    role: 'Template Designer',
    company: 'SC-Networks GmbH',
    location: 'Starnberg',
    period: '07/2021 — 04/2023',
    tasks: [
      'Konzeption und Entwicklung responsiver HTML-E-Mail-Templates sowie Landingpages für Unternehmenskunden aus unterschiedlichen Branchen — mit besonderem Augenmerk auf Darstellungsqualität in allen gängigen E-Mail-Clients.',
      'Eigenverantwortliche Beratung, Konzeption und Umsetzung umfassender E-Mail-Marketing-Kampagnen vom Briefing bis zur technischen Implementierung und Erfolgsmessung.',
      'Direkter Kundenkontakt und fachlicher Support für die Marketing-Automation-Plattform Evalanche: Einrichtung, Schulung, laufende Betreuung und Fehlerbehebung.',
    ],
    zeugnis: null
  },
  {
    role: 'Content Manager / Product Owner',
    company: 'Star Cooperation GmbH',
    location: 'München',
    period: '04/2018 — 06/2021',
    tasks: [
      'Verantwortliche Planung und Umsetzung digitaler Content-Strategien und Marketingmaßnahmen für verschiedene Marken, Produkte und Plattformen.',
      'Selbstständige Erstellung und Pflege von CMS-Inhalten (WordPress, Joomla) sowie grafischer Assets für digitale und gedruckte Kommunikationskanäle.',
      'Konzeption und nutzerzentrierte Optimierung von UI-/UX-Lösungen — mit nachgewiesenem Einfluss auf Nutzerfreundlichkeit und Conversion-Raten.',
      'Koordination und Begleitung agiler Entwicklungsprozesse (Scrum/Kanban) in enger Abstimmung mit Entwicklern, Designern und Projektverantwortlichen.',
      'Konzeption und Durchführung von UI-Tests sowie Qualitätssicherungsmaßnahmen in verschiedenen Entwicklungsphasen — inklusive Bug-Dokumentation und Re-Testing.',
      'Kontinuierliche Analyse und Optimierung interner Content-Workflows und Produktionsprozesse zur Effizienzsteigerung.',
    ],
    zeugnis: null
  },
  {
    role: 'Technischer Support',
    company: 'Unisolve GmbH',
    location: 'Unterschleißheim',
    period: '05/2017 — 03/2018',
    tasks: [
      'First-Level-Support für Endanwender sowie kontinuierliches Monitoring der gesamten IT-Infrastruktur mittels Nagios und Check_MK.',
      'Aktive Unterstützung bei unternehmensweiten Software- und Hardware-Rollouts, inklusive technischer Dokumentation und Anwenderschulung.',
      'Selbstständige Lizenz-Verwaltung und technische Systembetreuung unter Windows, macOS und Linux sowie Mitarbeit in VMware-vSphere-Umgebungen.',
    ],
    zeugnis: null
  },
  {
    role: 'Technischer Redakteur',
    company: 'BMW Motorrad / TKV GmbH',
    location: 'München',
    period: '03/2011 — 02/2013',
    tasks: [
      'Erstellung, Pflege und Qualitätssicherung umfangreicher technischer Dokumentationen, Betriebsanleitungen und Schulungsunterlagen für den internationalen Einsatz.',
      'Aufbereitung hochkomplexer technischer Sachverhalte für unterschiedliche Zielgruppen — von Fachpersonal und Werkstätten bis zu Endkunden weltweit.',
      'Enge inhaltliche Abstimmung mit Fachabteilungen sowie eigenständige Erstellung und Optimierung technischer Grafiken und Explosionszeichnungen.',
    ],
    zeugnis: null
  },
  {
    role: 'Frühere Berufstätigkeit',
    company: 'Verschiedene Unternehmen',
    location: '',
    period: '2003 — 2010',
    tasks: [
      'Technische und administrative Tätigkeiten im Industrie- und Automotive-Umfeld bei verschiedenen Unternehmen im Großraum München.',
      'Erfahrungen in Metallverarbeitung, Konstruktionstechnik und technischen Abläufen als solides handwerkliches Fundament für die spätere digitale Laufbahn.',
    ],
    zeugnis: null
  }
];

/* ============================================================
   MODAL SYSTEM
============================================================ */
let lastFocused = null;

function openModal(idx) {
  const job     = JOBS[idx];
  const overlay = document.getElementById('modalOverlay');
  const inner   = document.getElementById('modalInner');

  // Inhalt rendern
  const tasksHtml = job.tasks
    .map(t => `<li>${t}</li>`)
    .join('');

  const footerHtml = job.zeugnis
    ? `<a href="${job.zeugnis}" download class="modal-dl-btn" aria-label="Arbeitszeugnis als PDF herunterladen">
         Arbeitszeugnis herunterladen
         <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v13M5 13l7 7 7-7"/><path d="M3 21h18"/></svg>
       </a>`
    : `<button type="button" class="modal-dl-btn" disabled aria-disabled="true" aria-describedby="modal-zeugnis-hint">
         Arbeitszeugnis herunterladen
         <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v13M5 13l7 7 7-7"/><path d="M3 21h18"/></svg>
       </button>
       <p class="modal-zeugnis-hint" id="modal-zeugnis-hint">Auf persönliche Anfrage erhältlich.</p>`;

  inner.innerHTML = `
    <p class="modal-period">${job.period}</p>
    <h2 class="modal-title" id="modalTitle">${job.role}</h2>
    <p class="modal-company">${job.company}${job.location ? ', ' + job.location : ''}</p>
    <div class="modal-divider" aria-hidden="true"></div>
    <p class="modal-tasks-label">Aufgaben &amp; Verantwortlichkeiten</p>
    <ul class="modal-task-list">${tasksHtml}</ul>
    <div class="modal-footer">${footerHtml}</div>
  `;

  // Öffnen
  lastFocused = document.activeElement;
  overlay.setAttribute('aria-hidden', 'false');
  overlay.classList.add('open');

  // Fokus auf Close-Button nach Animation
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      document.getElementById('modalClose').focus();
    });
  });

  // Body-Scroll sperren (verhindert iOS-Safari-Bounce durch Modal)
  document.body.style.overflow = 'hidden';

  // Event-Listener
  document.addEventListener('keydown', handleModalKey);
  overlay.addEventListener('click', handleOverlayClick);
}

function closeModal() {
  const overlay = document.getElementById('modalOverlay');
  overlay.classList.remove('open');
  overlay.setAttribute('aria-hidden', 'true');
  document.removeEventListener('keydown', handleModalKey);
  overlay.removeEventListener('click', handleOverlayClick);

  // Body-Scroll wieder freigeben
  document.body.style.overflow = '';

  // Grace-Period-Zähler zurücksetzen — verhindert ungewollte
  // Slide-Navigation unmittelbar nach dem Schließen
  tlOvershoot = 0;

  // Fokus zurück zum auslösenden Element (Mehr-lesen-Button in Slide 3)
  if (lastFocused) {
    lastFocused.focus();
    lastFocused = null;
  }
}

function handleModalKey(e) {
  if (e.key === 'Escape') { closeModal(); return; }
  if (e.key === 'Tab')    trapFocus(e);
}

function handleOverlayClick(e) {
  if (e.target === document.getElementById('modalOverlay')) closeModal();
}

function trapFocus(e) {
  const modal     = document.getElementById('modal');
  const focusable = Array.from(modal.querySelectorAll(
    'button:not([disabled]),a[href],[tabindex]:not([tabindex="-1"])'
  ));
  if (!focusable.length) return;
  const first = focusable[0];
  const last  = focusable[focusable.length - 1];
  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault(); last.focus();
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault(); first.focus();
  }
}

/* ============================================================
   INIT
============================================================ */
update();