"use client";

function isMobileViewport() {
  return typeof window !== "undefined" && window.innerWidth <= 900;
}

function enhanceNotifications(root) {
  if (window.S?.page !== "notifs") return;

  const chips = root.querySelector(":scope > .chips");
  const markBtn = chips?.querySelector("button.btn");
  const h1 = root.querySelector(":scope > h1");

  if (h1 && markBtn && !root.querySelector(":scope > .m-notif-head")) {
    const head = document.createElement("div");
    head.className = "m-notif-head";
    h1.parentNode.insertBefore(head, h1);
    head.appendChild(h1);
    markBtn.classList.add("m-mark-read");
    head.appendChild(markBtn);
  }

  root.querySelectorAll(":scope > .card").forEach((card) => {
    if (card.querySelector(".nt")) {
      card.classList.add("m-notif-card");
    }
  });
}

function enhanceAccessPage(root) {
  if (window.S?.page !== "access") return;

  root.classList.add("m-access-page");

  root.querySelectorAll(":scope > .card").forEach((card) => {
    card.classList.add("m-access-card");

    const addBtn = card.querySelector('button[onclick*="pay2"]');
    if (addBtn) {
      addBtn.classList.add("m-access-cta");
    }

    const table = card.querySelector("table");
    if (table && !table.parentElement.classList.contains("m-pay-wrap")) {
      const wrap = document.createElement("div");
      wrap.className = "m-pay-wrap";
      table.parentNode.insertBefore(wrap, table);
      wrap.appendChild(table);
    }

    if (table) {
      table.classList.add("m-pay-table");
      table.querySelectorAll("tr").forEach((row, rowIndex) => {
        if (rowIndex === 0 && row.querySelector("th")) {
          row.classList.add("m-pay-head-row");
          return;
        }
        row.classList.add("m-pay-row");
      });
    }
  });
}

function enhanceProductDetail(root) {
  if (window.S?.page !== "product") return;

  const azc = root.querySelector(".azc");
  if (!azc) return;

  const qtyChip = azc.querySelector(".pl");
  if (qtyChip?.parentElement) {
    qtyChip.parentElement.classList.add("m-qty-grid");
  }

  const rtl = azc.querySelector(":scope > .rtl");
  const firstHr = azc.querySelector(":scope > hr");
  if (rtl && firstHr && !azc.querySelector(":scope > .m-prod-badges")) {
    const badges = [];
    let cur = rtl.nextSibling;
    while (cur && cur !== firstHr) {
      if (cur.nodeType === 1 && (cur.matches("a") || cur.classList?.contains("tag"))) {
        badges.push(cur);
      }
      cur = cur.nextSibling;
    }
    if (badges.length) {
      const wrap = document.createElement("div");
      wrap.className = "m-prod-badges";
      rtl.after(wrap);
      badges.forEach((node) => wrap.appendChild(node));
    }
  }
}

export function enhanceBuyerHeader() {
  if (typeof document === "undefined") return;
  const logo = document.querySelector("#hd img.lgi");
  if (logo && !logo.getAttribute("src")?.includes("ulavan-mart-animated.gif")) {
    logo.setAttribute("src", "/images/ulavan-mart-animated.gif");
    logo.setAttribute("alt", "Ulavan Mart");
  }
}

function enhanceHome(root) {
  if (window.S?.page !== "home") return;

  const hero = root.querySelector(":scope > .hero");
  if (hero && !root.querySelector(":scope > .buyer-glance-strip")) {
    const enqCount = Array.isArray(window.S?.enq) ? window.S.enq.length : 0;
    const savedCount = Array.isArray(window.S?.sv) ? window.S.sv.length : 0;
    const creditsText =
      document.querySelector("#cr")?.textContent?.trim() || "Active Buyer Plan";

    const items = [
      {
        label: "Catalog",
        value: "5 Agri Categories",
        hint: "Explore verified produce",
        page: "discover",
        tone: "emerald",
        icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>',
      },
      {
        label: "Enquiries",
        value: `${enqCount} ${enqCount === 1 ? "Active" : "Active"}`,
        hint: "Direct seller chats",
        page: "enquiries",
        tone: "leaf",
        icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',
      },
      {
        label: "Shortlisted",
        value: `${savedCount} Saved`,
        hint: "Your favourite items",
        page: "saved",
        tone: "lime",
        icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>',
      },
      {
        label: "Buyer Plan",
        value: creditsText,
        hint: "Subscription & billing",
        page: "access",
        tone: "sage",
        icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
      },
    ];

    const strip = document.createElement("div");
    strip.className = "buyer-glance-strip";
    items.forEach((item) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `buyer-glance-card tone-${item.tone}`;
      btn.addEventListener("click", () => window.go?.(item.page));

      const iconBox = document.createElement("span");
      iconBox.className = "buyer-glance-icon";
      iconBox.innerHTML = item.icon;

      const textWrap = document.createElement("span");
      textWrap.className = "buyer-glance-text";

      const top = document.createElement("span");
      top.className = "buyer-glance-label";
      top.textContent = item.label;

      const val = document.createElement("strong");
      val.className = "buyer-glance-value";
      val.textContent = item.value;

      const hint = document.createElement("span");
      hint.className = "buyer-glance-hint";
      hint.textContent = item.hint;

      textWrap.append(top, val, hint);
      btn.append(iconBox, textWrap);
      strip.appendChild(btn);
    });

    hero.after(strip);
  }

  // Upgrade "Famous for their ingredient" cards with origin badge & arrow
  root.querySelectorAll(":scope > .fam .fm").forEach((card) => {
    if (card.dataset.enhanced === "1") return;
    card.dataset.enhanced = "1";
    const badge = document.createElement("span");
    badge.className = "fm-badge";
    badge.textContent = "★ Origin Highlight";
    card.prepend(badge);

    const arrow = document.createElement("span");
    arrow.className = "fm-go";
    arrow.textContent = "Explore →";
    card.append(arrow);
  });

  // Upgrade "Verified sellers" cards into horizontal supplier cards with Verified tag
  root.querySelectorAll(":scope > .sr .sc2").forEach((card) => {
    if (card.dataset.enhanced === "1") return;
    card.dataset.enhanced = "1";
    const avatar = card.querySelector(".sa");
    const nameText = Array.from(card.childNodes)
      .filter((n) => n.nodeType === 3)
      .map((n) => n.textContent)
      .join(" ")
      .trim();

    if (avatar && nameText) {
      Array.from(card.childNodes).forEach((n) => {
        if (n.nodeType === 3) n.remove();
      });
      const info = document.createElement("div");
      info.className = "sc2-info";

      const title = document.createElement("b");
      title.className = "sc2-name";
      title.textContent = nameText;

      const sub = document.createElement("span");
      sub.className = "sc2-badge";
      sub.textContent = "✓ Verified supplier";

      info.append(title, sub);
      card.append(info);
    }
  });

  root.querySelectorAll(":scope > .sx").forEach((heading) => {
    const nextGrid = heading.nextElementSibling;
    if (nextGrid?.classList.contains("grid") && nextGrid.children.length === 0) {
      heading.style.display = "none";
      nextGrid.style.display = "none";
    }
  });
}

function enhanceDiscover(root) {
  if (window.S?.page !== "discover") return;

  const dsc = root.querySelector(".dsc");
  const fside = dsc?.querySelector(":scope > .fside");
  const sortBar = root.querySelector(".rs > .so");

  if (dsc && fside) {
    if (typeof window.__BUYER_FILTERS_OPEN__ !== "boolean") {
      window.__BUYER_FILTERS_OPEN__ = true;
    }

    const toggleSidebar = (next) => {
      if (typeof window.__TOGGLE_BUYER_FILTERS__ === "function") {
        window.__TOGGLE_BUYER_FILTERS__(next);
      } else {
        window.__BUYER_FILTERS_OPEN__ =
          typeof next === "boolean" ? next : !window.__BUYER_FILTERS_OPEN__;
        dsc.classList.toggle("filters-collapsed", !window.__BUYER_FILTERS_OPEN__);
      }
    };

    let edgeBtn = dsc.querySelector(":scope > .d-edge-toggle");
    if (!edgeBtn) {
      edgeBtn = document.createElement("button");
      edgeBtn.type = "button";
      edgeBtn.className = "d-edge-toggle";
      edgeBtn.innerHTML =
        '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>';
      dsc.prepend(edgeBtn);
    }

    const syncEdgeAria = () => {
      const open = Boolean(window.__BUYER_FILTERS_OPEN__);
      edgeBtn.title = open ? "Hide filters" : "Show filters";
      edgeBtn.setAttribute("aria-label", open ? "Hide filters" : "Show filters");
    };

    edgeBtn.onclick = () => {
      toggleSidebar();
      syncEdgeAria();
    };

    dsc.classList.toggle("filters-collapsed", !window.__BUYER_FILTERS_OPEN__);
    syncEdgeAria();
  }

  if (isMobileViewport()) {
    const sideChips = root.querySelector(".fside .ap");
    const clearAll = root.querySelector(".fside h4 a");

    if (sortBar && sideChips && !root.querySelector(".rs > .m-active-filters")) {
      const strip = document.createElement("div");
      strip.className = "ap m-active-filters";
      strip.innerHTML = sideChips.innerHTML;
      if (clearAll) {
        strip.insertAdjacentHTML("beforeend", clearAll.outerHTML);
      }
      sortBar.after(strip);
    }
  }
}

function closeSelectSheet() {
  const existing = document.getElementById("m-sel-sheet");
  if (existing) existing.remove();
  if (window.__M_SEL_ESC__) {
    document.removeEventListener("keydown", window.__M_SEL_ESC__);
    window.__M_SEL_ESC__ = null;
  }
}

function openSelectSheet(select, btnLabel) {
  closeSelectSheet();

  const backdrop = document.createElement("div");
  backdrop.id = "m-sel-sheet";
  backdrop.className = "m-sel-backdrop";

  const sheet = document.createElement("div");
  sheet.className = "m-sel-panel";

  const fieldLabel =
    select.closest("div")?.querySelector("label")?.textContent?.trim() || "Choose an option";

  const head = document.createElement("div");
  head.className = "m-sel-head";
  const title = document.createElement("b");
  title.textContent = fieldLabel;
  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "m-sel-close";
  closeBtn.setAttribute("aria-label", "Close");
  closeBtn.textContent = "✕";
  closeBtn.addEventListener("click", closeSelectSheet);
  head.append(title, closeBtn);

  const list = document.createElement("div");
  list.className = "m-sel-list";

  Array.from(select.options).forEach((opt, idx) => {
    const item = document.createElement("button");
    item.type = "button";
    item.className = `m-sel-opt${idx === select.selectedIndex ? " on" : ""}`;

    const textSpan = document.createElement("span");
    textSpan.textContent = opt.textContent;
    const check = document.createElement("span");
    check.className = "m-sel-ck";
    check.textContent = idx === select.selectedIndex ? "✓" : "";

    item.append(textSpan, check);
    item.addEventListener("click", () => {
      select.selectedIndex = idx;
      select.value = opt.value;
      btnLabel.textContent = opt.textContent;
      closeSelectSheet();
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    list.appendChild(item);
  });

  sheet.append(head, list);
  backdrop.appendChild(sheet);
  backdrop.addEventListener("click", (e) => {
    if (e.target === backdrop) closeSelectSheet();
  });

  window.__M_SEL_ESC__ = (e) => {
    if (e.key === "Escape") closeSelectSheet();
  };
  document.addEventListener("keydown", window.__M_SEL_ESC__);

  document.body.appendChild(backdrop);
}

function enhanceMobileSelects(container) {
  container.querySelectorAll("select").forEach((select) => {
    if (select.dataset.mSelBound === "1") return;
    select.dataset.mSelBound = "1";

    const wrap = document.createElement("div");
    wrap.className = "m-sel-wrap";
    select.parentNode.insertBefore(wrap, select);
    wrap.appendChild(select);
    select.classList.add("m-sel-native");

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "m-sel-btn";
    const span = document.createElement("span");
    span.textContent = select.options[select.selectedIndex]?.textContent || "Select";
    btn.appendChild(span);

    btn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      openSelectSheet(select, span);
    });

    wrap.appendChild(btn);
  });
}

function enhanceEnquiries(root) {
  if (window.S?.page !== "enquiries") return;

  const viewBtn = root.querySelector(".chp .btn");
  if (viewBtn && window.innerWidth <= 420) {
    viewBtn.textContent = "View";
    viewBtn.setAttribute("aria-label", "View product");
  }
}

function enhanceProfile(root) {
  if (window.S?.page !== "profile") return;

  root.classList.add("m-profile-page");

  const cards = root.querySelectorAll(":scope > .card");
  cards.forEach((card, idx) => {
    if (idx === 0 && !card.querySelector(".f2")) {
      card.classList.add("m-prof-nav");
      return;
    }
    card.classList.add("m-prof-card");
  });

  const businessCard = root.querySelector(":scope > .card.m-prof-card");
  if (businessCard && !businessCard.querySelector(".m-check-group")) {
    const inlineChecks = Array.from(
      businessCard.querySelectorAll(':scope > label:has(input[type="checkbox"])')
    );
    if (inlineChecks.length) {
      const group = document.createElement("div");
      group.className = "m-check-group";
      inlineChecks[0].before(group);
      inlineChecks.forEach((lbl) => {
        lbl.removeAttribute("style");
        group.appendChild(lbl);
      });
    }
  }

  const accountCard = cards[cards.length - 1];
  if (accountCard) {
    accountCard.querySelectorAll(":scope > p").forEach((p) => {
      if (p.querySelector(".tag")) {
        p.classList.add("m-verify-row");
      } else if (p.querySelector('input[type="checkbox"]')) {
        p.classList.add("m-check-group");
      } else if (p.querySelector("a")) {
        p.classList.add("m-prof-links");
      }
    });

    const bottomBtns = Array.from(accountCard.querySelectorAll(":scope > button.btn")).filter(
      (b) => !b.previousElementSibling?.classList?.contains("f2")
    );
    if (bottomBtns.length >= 2 && !accountCard.querySelector(".m-prof-actions")) {
      const wrap = document.createElement("div");
      wrap.className = "m-prof-actions";
      bottomBtns[0].before(wrap);
      bottomBtns.forEach((btn) => wrap.appendChild(btn));
    }
  }

  enhanceMobileSelects(root);
}

export function enhanceBuyerView() {
  if (typeof window === "undefined") return;
  enhanceBuyerHeader();
  const root = document.getElementById("v");
  if (!root) return;

  root.classList.remove("m-access-page", "m-profile-page");
  closeSelectSheet();
  enhanceHome(root);
  enhanceDiscover(root);

  if (isMobileViewport()) {
    enhanceNotifications(root);
    enhanceAccessPage(root);
    enhanceProductDetail(root);
    enhanceEnquiries(root);
    enhanceProfile(root);
  }
}

export function enhanceBuyerModal() {
  if (typeof window === "undefined" || !isMobileViewport()) return;
  const mb = document.getElementById("mb");
  if (!mb) return;

  enhanceMobileSelects(mb);

  const slotRow = mb.querySelector(".slot > div:first-child");
  if (slotRow) {
    slotRow.classList.add("m-slot-row");
  }
}
