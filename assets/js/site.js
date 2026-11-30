(function () {
  "use strict";

  const THEME_KEY = "template_doc_theme";
  const CHECKLIST_KEY = "template_doc_meeting_checklist_v1";

  /* 1. Theme Management */
  function getPreferredTheme() {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === "light" || saved === "dark") return saved;
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem(THEME_KEY, theme);
    const btns = document.querySelectorAll("[data-theme-toggle]");
    btns.forEach((btn) => {
      const isDark = theme === "dark";
      btn.setAttribute("aria-pressed", String(isDark));
      btn.setAttribute("aria-label", isDark ? "เปลี่ยนเป็นธีมสว่าง" : "เปลี่ยนเป็นธีมมืด");
      btn.innerHTML = isDark
        ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>'
        : '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';
    });
  }

  /* 2. Toast Feedback */
  let toastTimer = null;
  function showToast(message) {
    let el = document.getElementById("site-toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "site-toast";
      el.className = "toast";
      el.setAttribute("role", "status");
      el.setAttribute("aria-live", "polite");
      document.body.appendChild(el);
    }
    el.textContent = message;
    el.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.classList.remove("is-visible");
    }, 2600);
  }

  async function copyText(text, successMsg) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        ta.remove();
      }
      showToast(successMsg || "คัดลอกข้อความเรียบร้อยแล้ว");
      return true;
    } catch {
      showToast("ไม่สามารถคัดลอกได้ กรุณาคัดลอกด้วยตนเอง");
      return false;
    }
  }

  /* 3. Mobile Nav Drawer */
  function initMobileNav() {
    const openBtn = document.querySelector("[data-mobile-open]");
    const drawer = document.getElementById("mobile-nav-drawer");
    if (!openBtn || !drawer) return;
    const closeBtn = drawer.querySelector("[data-mobile-close]");

    function close() {
      drawer.hidden = true;
      openBtn.setAttribute("aria-expanded", "false");
      openBtn.focus();
    }

    openBtn.addEventListener("click", () => {
      drawer.hidden = false;
      openBtn.setAttribute("aria-expanded", "true");
      if (closeBtn) closeBtn.focus();
    });

    if (closeBtn) closeBtn.addEventListener("click", close);
    drawer.addEventListener("click", (e) => {
      if (e.target === drawer) close();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !drawer.hidden) close();
    });
  }

  /* 4. Slide-over Template Preview Drawer */
  let lastDrawerTrigger = null;
  function openPreviewDrawer(docId, triggerEl) {
    const doc = (window.TEMPLATES_DATA || []).find((d) => d.id === docId);
    const backdrop = document.getElementById("preview-drawer");
    if (!doc || !backdrop) return;
    lastDrawerTrigger = triggerEl || document.activeElement;

    backdrop.querySelector("[data-drawer-eyebrow]").textContent = `TEMPLATE ${doc.id} · ${doc.category}`;
    backdrop.querySelector("[data-drawer-title]").textContent = doc.title;
    backdrop.querySelector("[data-drawer-summary]").textContent = doc.whenToUse;

    const linesEl = backdrop.querySelector("[data-drawer-lines]");
    linesEl.innerHTML = "";
    doc.sections.forEach((sec) => {
      const li = document.createElement("li");
      li.className = "paper-line" + (sec.isHeading ? " paper-line--heading" : "");
      li.textContent = sec.text;
      linesEl.appendChild(li);
    });

    const dlBtn = backdrop.querySelector("[data-drawer-download]");
    dlBtn.href = doc.file;
    dlBtn.setAttribute("download", doc.downloadName);

    const detailBtn = backdrop.querySelector("[data-drawer-detail]");
    detailBtn.href = `template-detail.html?doc=${doc.id}`;

    const copyBtn = backdrop.querySelector("[data-drawer-copy]");
    copyBtn.onclick = () => copyText(doc.boilerplateText, `คัดลอกข้อความต้นแบบ "${doc.title}" แล้ว`);

    backdrop.hidden = false;
    const closeBtn = backdrop.querySelector("[data-drawer-close]");
    if (closeBtn) closeBtn.focus();
  }

  function closePreviewDrawer() {
    const backdrop = document.getElementById("preview-drawer");
    if (!backdrop || backdrop.hidden) return;
    backdrop.hidden = true;
    if (lastDrawerTrigger && typeof lastDrawerTrigger.focus === "function") {
      lastDrawerTrigger.focus();
    }
  }

  function initPreviewDrawer() {
    const backdrop = document.getElementById("preview-drawer");
    if (!backdrop) return;
    const closeBtn = backdrop.querySelector("[data-drawer-close]");
    if (closeBtn) closeBtn.addEventListener("click", closePreviewDrawer);
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) closePreviewDrawer();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !backdrop.hidden) closePreviewDrawer();
    });
  }

  /* 5. Personal Meeting Prep Checklist (templates.html) */
  function getChecklistState() {
    try {
      return JSON.parse(localStorage.getItem(CHECKLIST_KEY) || "{}");
    } catch {
      return {};
    }
  }

  function saveChecklistState(state) {
    localStorage.setItem(CHECKLIST_KEY, JSON.stringify(state));
  }

  /* Expose shared utilities */
  window.SiteUI = {
    copyText,
    showToast,
    openPreviewDrawer,
    closePreviewDrawer,
    getChecklistState,
    saveChecklistState,
    applyTheme
  };

  /* Initialize on DOM Ready */
  applyTheme(getPreferredTheme());
  document.addEventListener("DOMContentLoaded", () => {
    applyTheme(getPreferredTheme());
    document.querySelectorAll("[data-theme-toggle]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const current = document.documentElement.getAttribute("data-theme");
        applyTheme(current === "dark" ? "light" : "dark");
      });
    });
    initMobileNav();
    initPreviewDrawer();
  });
})();
