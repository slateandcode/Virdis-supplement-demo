/**
 * navbar.js — scroll state, mobile menu, "coming soon" toast.
 *
 * Decoupled from the smooth-scroll lib: it listens to native window scroll
 * (Lenis drives the real document scroll, so scrollY stays accurate).
 */
export function initNavbar() {
  const nav = document.getElementById('nav');
  const toggle = document.getElementById('nav-toggle');
  const menu = document.getElementById('nav-menu');

  // ---- Scrolled state ------------------------------------------------------
  const threshold = () => Math.min(window.innerHeight * 0.6, 480);
  let scrolled = false;
  const onScroll = () => {
    const next = window.scrollY > threshold();
    if (next !== scrolled) {
      scrolled = next;
      nav.classList.toggle('is-scrolled', scrolled);
    }
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // ---- Mobile menu ---------------------------------------------------------
  const setOpen = (open) => {
    nav.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    if (open) {
      menu.hidden = false;
      // move focus into the panel for keyboard users
      menu.querySelector('a')?.focus();
    } else {
      // hiding via attribute keeps the panel out of the a11y / tab tree
      menu.hidden = true;
    }
  };
  toggle?.addEventListener('click', () => setOpen(!nav.classList.contains('is-open')));
  menu?.querySelectorAll('a').forEach((a) =>
    a.addEventListener('click', () => setOpen(false))
  );
  // Close on resize up to desktop.
  window.addEventListener('resize', () => {
    if (window.innerWidth > 760) setOpen(false);
  });
  // Close on Escape.
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && nav.classList.contains('is-open')) {
      setOpen(false);
      toggle.focus(); // restore focus to the control that opened the menu
    }
  });

  // ---- "Coming soon" toast for styled-only links ---------------------------
  initToast();
}

function initToast() {
  const toast = document.getElementById('toast');
  let timer;
  const show = (msg) => {
    toast.textContent = msg;
    toast.classList.add('is-visible');
    clearTimeout(timer);
    timer = setTimeout(() => toast.classList.remove('is-visible'), 2200);
  };
  document.querySelectorAll('[data-soon]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      show('Coming soon');
    });
  });
  // Styled-only forms (CTA email capture): swallow submit, same toast.
  document.querySelectorAll('form[data-soon-form]').forEach((f) => {
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      show('Coming soon');
    });
  });
}
