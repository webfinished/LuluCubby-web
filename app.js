(() => {
  const STORAGE_CATALOG_KEY = "lulu_cubby_catalog_v2";
  const STORAGE_COMMENTS_KEY = "lulu_cubby_comments_v1";

  const config = typeof LULU_CONFIG !== "undefined" ? LULU_CONFIG : {};
  const categories = typeof LULU_CATEGORIES !== "undefined" ? LULU_CATEGORIES : [];
  const yarnLines = typeof LULU_YARN_LINES !== "undefined" ? LULU_YARN_LINES : [];
  const prices = typeof LULU_PRICES !== "undefined" ? LULU_PRICES : [];
  const defaultCatalog = typeof LULU_CATALOG !== "undefined" ? LULU_CATALOG : [];

  const categoryMap = new Map(categories.map((c) => [c.id, c.label]));

  const loadCatalog = () => {
    try {
      const raw = localStorage.getItem(STORAGE_CATALOG_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // Ignore storage errors
    }
    return defaultCatalog.map((item) => ({ ...item }));
  };

  const saveCatalog = (items) => {
    try {
      localStorage.setItem(STORAGE_CATALOG_KEY, JSON.stringify(items));
    } catch {
      // Storage full or unavailable
    }
  };

  const defaultComments = [
    {
      id: "welcome-1",
      name: "Bienvenida de Lulu",
      rating: 5,
      message:
        "¡Gracias por pasarte por Lulu Cubby! Aquí puedes dejar tu opinión si ya tienes tu pieza de crochet o contarme qué colores te gustaría ver.",
      date: "15 dic 2026",
    },
  ];

  const loadComments = () => {
    try {
      const raw = localStorage.getItem(STORAGE_COMMENTS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // Ignore storage errors
    }
    return defaultComments;
  };

  const saveComments = (comments) => {
    try {
      localStorage.setItem(STORAGE_COMMENTS_KEY, JSON.stringify(comments));
    } catch {
      // Ignore storage errors
    }
  };

  let catalogItems = loadCatalog();
  let commentsList = loadComments();
  let activeCategory = null;
  let activeYarnId = yarnLines[0] ? yarnLines[0].id : "mediana";
  let selectedColorKey = "";
  let selectedRating = 5;
  let pendingImageDataUrl = "";
  let lastFocusedEl = null;

  // Header & mobile compact menu
  const header = document.getElementById("site-header");
  const navToggle = document.getElementById("nav-toggle");
  const mainNav = document.getElementById("main-nav");
  const navLinks = Array.from(document.querySelectorAll(".main-nav .nav-link"));

  const ICON_MENU =
    '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="4" x2="20" y1="6" y2="6"/><line x1="4" x2="20" y1="12" y2="12"/><line x1="4" x2="20" y1="18" y2="18"/></svg>';
  const ICON_CLOSE =
    '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>';

  const setMenuOpen = (open) => {
    if (!navToggle || !mainNav) return;
    mainNav.classList.toggle("is-open", open);
    navToggle.setAttribute("aria-expanded", String(open));
    navToggle.setAttribute(
      "aria-label",
      open ? "Cerrar menú de navegación" : "Abrir menú de navegación"
    );
    navToggle.innerHTML = open ? ICON_CLOSE : ICON_MENU;
  };

  if (navToggle && mainNav) {
    navToggle.addEventListener("click", () => {
      setMenuOpen(navToggle.getAttribute("aria-expanded") !== "true");
    });
    mainNav.querySelectorAll("a").forEach((a) => {
      a.addEventListener("click", () => setMenuOpen(false));
    });
    document.addEventListener("click", (e) => {
      if (
        mainNav.classList.contains("is-open") &&
        !mainNav.contains(e.target) &&
        !navToggle.contains(e.target)
      ) {
        setMenuOpen(false);
      }
    });
    window.addEventListener("resize", () => {
      if (window.innerWidth > 820 && mainNav.classList.contains("is-open")) {
        setMenuOpen(false);
      }
    });
  }

  const onScroll = () => {
    if (!header) return;
    header.classList.toggle("is-scrolled", window.scrollY > 10);
  };
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  // Active section highlight
  const sections = navLinks
    .map((l) => document.querySelector(l.getAttribute("href")))
    .filter(Boolean);
  if ("IntersectionObserver" in window && sections.length > 0) {
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const hash = `#${entry.target.id}`;
          navLinks.forEach((l) => l.classList.toggle("is-active", l.getAttribute("href") === hash));
        });
      },
      { rootMargin: "-30% 0px -60% 0px", threshold: 0 }
    );
    sections.forEach((sec) => obs.observe(sec));
  }

  // Contact email slot
  const emailSlot = document.getElementById("contact-email-slot");
  if (emailSlot) {
    if (config.email) {
      const link = document.createElement("a");
      link.href = `mailto:${config.email}`;
      link.className = "email-pill";
      link.textContent = config.email;
      emailSlot.appendChild(link);
    } else {
      const span = document.createElement("span");
      span.className = "email-pill";
      span.textContent = config.emailPlaceholder || "Correo en preparación · próximamente";
      emailSlot.appendChild(span);
    }
  }

  // Render Prices (prices only)
  const pricesGrid = document.getElementById("prices-grid");
  if (pricesGrid) {
    prices.forEach((entry) => {
      const card = document.createElement("article");
      card.className = `price-card price-card--${entry.accent || "pink"}`;

      const top = document.createElement("div");
      const h3 = document.createElement("h3");
      h3.textContent = entry.title;
      const p = document.createElement("p");
      p.textContent = entry.details;
      top.append(h3, p);

      const values = document.createElement("div");
      values.className = "price-values";
      const amount = document.createElement("span");
      amount.className = "price-amount";
      amount.textContent = entry.price;
      values.appendChild(amount);

      card.append(top, values);
      pricesGrid.appendChild(card);
    });
  }

  // Lightbox
  const photoModal = document.getElementById("photo-modal");
  const lightboxBackdrop = document.getElementById("lightbox-backdrop");
  const lightboxClose = document.getElementById("lightbox-close");
  const lightboxImg = document.getElementById("lightbox-img");
  const lightboxCat = document.getElementById("lightbox-cat");
  const lightboxTitle = document.getElementById("lightbox-title");
  const lightboxNote = document.getElementById("lightbox-note");
  const lightboxPrice = document.getElementById("lightbox-price");

  const openLightbox = (item, trigger) => {
    if (!photoModal) return;
    lastFocusedEl = trigger || document.activeElement;
    lightboxImg.src = item.photo;
    lightboxImg.alt = item.title;
    lightboxCat.textContent = categoryMap.get(item.category) || item.category;
    lightboxTitle.textContent = item.title;
    lightboxNote.textContent = item.note || "Tejido a mano bajo pedido en los colores que prefieras.";
    lightboxPrice.textContent = item.price || "Consultar";
    photoModal.hidden = false;
    document.body.style.overflow = "hidden";
    lightboxClose.focus();
  };

  const closeLightbox = () => {
    if (!photoModal || photoModal.hidden) return;
    photoModal.hidden = true;
    document.body.style.overflow = "";
    if (lastFocusedEl && typeof lastFocusedEl.focus === "function") lastFocusedEl.focus();
  };

  if (lightboxClose) lightboxClose.addEventListener("click", closeLightbox);
  if (lightboxBackdrop) lightboxBackdrop.addEventListener("click", closeLightbox);

  // Category Cover Showcase, Opened Category Items, & Color Swatches
  const categoryCoverGrid = document.getElementById("category-cover-grid");
  const catalogOpenedBar = document.getElementById("catalog-opened-bar");
  const backCategoriesBtn = document.getElementById("back-categories-btn");
  const filtersEl = document.getElementById("category-filters");
  const catalogGrid = document.getElementById("catalog-grid");
  const catalogCount = document.getElementById("catalog-count");
  const catalogSubtitle = document.getElementById("catalog-subtitle");
  const yarnTabsEl = document.getElementById("yarn-tabs");
  const yarnSubtitleEl = document.getElementById("yarn-subtitle");
  const colorsGrid = document.getElementById("colors-grid");
  const colorSelectionNote = document.getElementById("color-selection-note");

  const openCategory = (catId) => {
    activeCategory = catId;
    renderCatalogView();
  };

  const renderCategoryCovers = () => {
    if (!categoryCoverGrid) return;
    categoryCoverGrid.innerHTML = "";

    categories.forEach((cat) => {
      const itemsInCat = catalogItems.filter((item) => item.category === cat.id);
      const count = itemsInCat.length;
      const coverSrc = cat.cover || (itemsInCat[0] && itemsInCat[0].photo) || "";

      const card = document.createElement("button");
      card.type = "button";
      card.className = "category-cover-card";
      card.dataset.catId = cat.id;

      const media = document.createElement("div");
      media.className = "category-cover-media";
      const img = document.createElement("img");
      img.src = coverSrc;
      img.alt = cat.label;
      img.loading = "lazy";
      media.appendChild(img);

      const body = document.createElement("div");
      body.className = "category-cover-body";

      const badge = document.createElement("span");
      badge.className = `product-cat product-cat--${cat.id}`;
      badge.textContent = `${count} ${count === 1 ? "opción" : "opciones"}`;

      const title = document.createElement("h3");
      title.className = "category-cover-title";
      title.textContent = cat.label;

      const desc = document.createElement("p");
      desc.className = "category-cover-desc";
      desc.textContent = cat.desc || "";

      const cta = document.createElement("span");
      cta.className = "category-cover-cta";
      cta.textContent = "Ver catálogo";

      body.append(badge, title, desc, cta);
      card.append(media, body);
      card.addEventListener("click", () => openCategory(cat.id));
      categoryCoverGrid.appendChild(card);
    });
  };

  const renderFilters = () => {
    if (!filtersEl) return;
    filtersEl.innerHTML = "";
    categories.forEach((cat) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.role = "tab";
      btn.className = `filter-pill${activeCategory === cat.id ? " is-active" : ""}`;
      btn.setAttribute("aria-selected", String(activeCategory === cat.id));
      btn.textContent = cat.label;
      btn.addEventListener("click", () => openCategory(cat.id));
      filtersEl.appendChild(btn);
    });
  };

  const renderCatalogView = () => {
    const isOverview = !activeCategory;

    if (categoryCoverGrid) categoryCoverGrid.hidden = !isOverview;
    if (catalogOpenedBar) catalogOpenedBar.hidden = isOverview;
    if (catalogGrid) catalogGrid.hidden = isOverview;

    if (isOverview) {
      renderCategoryCovers();
      if (catalogCount) catalogCount.textContent = `${categories.length} categorías`;
      if (catalogSubtitle) {
        catalogSubtitle.textContent = "Pulsa en una categoría para ver todas las piezas disponibles.";
      }
      return;
    }

    renderFilters();
    const filtered = catalogItems.filter((item) => item.category === activeCategory);
    const currentCatLabel = categoryMap.get(activeCategory) || activeCategory;

    if (catalogCount) {
      catalogCount.textContent = `${currentCatLabel} · ${filtered.length} ${
        filtered.length === 1 ? "pieza" : "piezas"
      }`;
    }
    if (catalogSubtitle) {
      catalogSubtitle.textContent = "Pulsa cualquier fotografía para verla en grande y pedirla por Instagram.";
    }

    if (!catalogGrid) return;
    catalogGrid.innerHTML = "";
    filtered.forEach((item) => {
      const card = document.createElement("article");
      card.className = "product-card";

      const photoBtn = document.createElement("button");
      photoBtn.type = "button";
      photoBtn.className = "product-photo-btn";
      photoBtn.setAttribute("aria-label", `Ver en grande: ${item.title}`);

      const img = document.createElement("img");
      img.src = item.photo;
      img.alt = item.title;
      img.loading = "lazy";
      photoBtn.appendChild(img);
      photoBtn.addEventListener("click", () => openLightbox(item, photoBtn));

      const body = document.createElement("div");
      body.className = "product-body";

      const meta = document.createElement("div");
      meta.className = "product-meta";
      const catTag = document.createElement("span");
      catTag.className = `product-cat product-cat--${item.category}`;
      catTag.textContent = categoryMap.get(item.category) || item.category;
      const priceEl = document.createElement("span");
      priceEl.className = "product-price";
      priceEl.textContent = item.price || "Consultar";
      meta.append(catTag, priceEl);

      const h3 = document.createElement("h3");
      h3.className = "product-title";
      h3.textContent = item.title;

      const note = document.createElement("p");
      note.className = "product-note";
      note.textContent = item.note || "";

      body.append(meta, h3, note);
      card.append(photoBtn, body);
      catalogGrid.appendChild(card);
    });
  };

  if (backCategoriesBtn) {
    backCategoriesBtn.addEventListener("click", () => {
      activeCategory = null;
      renderCatalogView();
    });
  }

  const renderColors = () => {
    if (!colorsGrid) return;
    const activeYarn = yarnLines.find((y) => y.id === activeYarnId) || yarnLines[0];
    if (!activeYarn) return;

    if (yarnTabsEl) {
      yarnTabsEl.innerHTML = "";
      yarnLines.forEach((line) => {
        const tab = document.createElement("button");
        tab.type = "button";
        tab.role = "tab";
        const isCurrent = line.id === activeYarn.id;
        tab.className = `yarn-tab${isCurrent ? " is-active" : ""}`;
        tab.setAttribute("aria-selected", String(isCurrent));
        tab.textContent = `${line.label} (${line.colors.length})`;
        tab.addEventListener("click", () => {
          activeYarnId = line.id;
          renderColors();
        });
        yarnTabsEl.appendChild(tab);
      });
    }

    if (yarnSubtitleEl) {
      yarnSubtitleEl.textContent = activeYarn.subtitle || "";
    }

    colorsGrid.innerHTML = "";
    activeYarn.colors.forEach((col) => {
      const colKey = `${activeYarn.id}:${col.code}`;
      const isSelected = selectedColorKey === colKey;

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `color-swatch${isSelected ? " is-selected" : ""}`;
      btn.setAttribute("aria-pressed", String(isSelected));

      const dot = document.createElement("span");
      dot.className = "color-dot";
      dot.style.backgroundColor = col.hex;
      dot.style.borderColor = col.border || "rgba(0,0,0,0.14)";
      dot.setAttribute("aria-hidden", "true");

      const textWrap = document.createElement("span");
      textWrap.className = "color-text";
      const nameEl = document.createElement("strong");
      nameEl.textContent = col.name;
      const codeEl = document.createElement("small");
      codeEl.textContent = col.code;
      textWrap.append(nameEl, codeEl);

      btn.append(dot, textWrap);
      btn.addEventListener("click", () => {
        selectedColorKey = isSelected ? "" : colKey;
        renderColors();
        if (colorSelectionNote) {
          colorSelectionNote.textContent = selectedColorKey
            ? `Color elegido: ${activeYarn.label} · ${col.code} (${col.name}) · Indícamelo al pedir por @lulu_cubby_.`
            : "Elige el tipo de lana y pulsa un tono para ver su referencia exacta.";
        }
      });
      colorsGrid.appendChild(btn);
    });
  };

  renderCatalogView();
  renderColors();

  // Comments
  const commentForm = document.getElementById("comment-form");
  const commentName = document.getElementById("comment-name");
  const commentText = document.getElementById("comment-text");
  const commentFeedback = document.getElementById("comment-feedback");
  const commentsFeed = document.getElementById("comments-feed");
  const ratingButtons = Array.from(document.querySelectorAll("#rating-picker .heart-btn"));

  const syncRatingUI = () => {
    ratingButtons.forEach((btn) => {
      const val = Number(btn.dataset.rating);
      btn.classList.toggle("is-selected", val <= selectedRating);
    });
  };

  ratingButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      selectedRating = Number(btn.dataset.rating);
      syncRatingUI();
    });
  });

  const renderComments = () => {
    if (!commentsFeed) return;
    commentsFeed.innerHTML = "";
    commentsList.forEach((c) => {
      const card = document.createElement("article");
      card.className = "comment-card";

      const head = document.createElement("div");
      head.className = "comment-card-head";
      const author = document.createElement("span");
      author.className = "comment-author";
      author.textContent = c.name;
      const hearts = document.createElement("span");
      hearts.className = "comment-hearts";
      hearts.setAttribute("aria-label", `${c.rating} de 5 corazones`);
      hearts.textContent = "♥".repeat(Math.max(1, Math.min(5, c.rating || 5)));
      head.append(author, hearts);

      const body = document.createElement("p");
      body.className = "comment-body";
      body.textContent = c.message;

      const date = document.createElement("span");
      date.className = "comment-date";
      date.textContent = c.date;

      card.append(head, body, date);
      commentsFeed.appendChild(card);
    });
  };

  renderComments();

  if (commentForm) {
    commentForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const name = (commentName.value || "").trim();
      const message = (commentText.value || "").trim();
      if (!name || !message) {
        commentFeedback.textContent = "Escribe tu nombre y tu mensaje.";
        return;
      }

      const now = new Date();
      const formattedDate = now.toLocaleDateString("es-ES", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });

      commentsList.unshift({
        id: `c-${Date.now()}`,
        name,
        rating: selectedRating,
        message,
        date: formattedDate,
      });
      saveComments(commentsList);
      renderComments();
      commentForm.reset();
      selectedRating = 5;
      syncRatingUI();
      commentFeedback.textContent = "¡Gracias por tu comentario!";
      window.setTimeout(() => {
        commentFeedback.textContent = "";
      }, 3200);
    });
  }

  // Admin Panel for Lulu (easy photo upload + catalog export)
  const adminModal = document.getElementById("admin-modal");
  const openAdminBtn = document.getElementById("open-admin-btn");
  const adminClose = document.getElementById("admin-close");
  const adminBackdrop = document.getElementById("admin-backdrop");
  const uploadForm = document.getElementById("admin-upload-form");
  const uploadPhotoInput = document.getElementById("upload-photo");
  const uploadPreview = document.getElementById("upload-preview");
  const uploadPreviewImg = document.getElementById("upload-preview-img");
  const uploadTitle = document.getElementById("upload-title");
  const uploadCategory = document.getElementById("upload-category");
  const uploadPrice = document.getElementById("upload-price");
  const uploadNote = document.getElementById("upload-note");
  const adminFeedback = document.getElementById("admin-feedback");
  const adminItemsList = document.getElementById("admin-items-list");
  const exportCatalogBtn = document.getElementById("export-catalog-btn");

  const compressImageFile = (file) =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("No se pudo leer la imagen."));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error("Formato de imagen no compatible."));
        img.onload = () => {
          const maxSide = 900;
          let { width, height } = img;
          if (width > maxSide || height > maxSide) {
            if (width >= height) {
              height = Math.round((height * maxSide) / width);
              width = maxSide;
            } else {
              width = Math.round((width * maxSide) / height);
              height = maxSide;
            }
          }
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL("image/jpeg", 0.84));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });

  const renderAdminList = () => {
    if (!adminItemsList) return;
    adminItemsList.innerHTML = "";
    catalogItems.forEach((item) => {
      const li = document.createElement("li");
      li.className = "admin-item";

      const img = document.createElement("img");
      img.src = item.photo;
      img.alt = item.title;

      const info = document.createElement("div");
      info.className = "admin-item-info";
      const strong = document.createElement("strong");
      strong.textContent = item.title;
      const span = document.createElement("span");
      span.textContent = `${categoryMap.get(item.category) || item.category} · ${item.price || "Consultar"}`;
      info.append(strong, span);

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "admin-delete-btn";
      delBtn.textContent = "Quitar";
      delBtn.addEventListener("click", () => {
        catalogItems = catalogItems.filter((x) => x.id !== item.id);
        saveCatalog(catalogItems);
        renderCatalogView();
        renderAdminList();
      });

      li.append(img, info, delBtn);
      adminItemsList.appendChild(li);
    });
  };

  const openAdminModal = () => {
    if (!adminModal) return;
    lastFocusedEl = document.activeElement;
    renderAdminList();
    adminModal.hidden = false;
    document.body.style.overflow = "hidden";
    adminClose.focus();
  };

  const closeAdminModal = () => {
    if (!adminModal || adminModal.hidden) return;
    adminModal.hidden = true;
    document.body.style.overflow = "";
    if (lastFocusedEl && typeof lastFocusedEl.focus === "function") lastFocusedEl.focus();
  };

  if (openAdminBtn) openAdminBtn.addEventListener("click", openAdminModal);
  if (adminClose) adminClose.addEventListener("click", closeAdminModal);
  if (adminBackdrop) adminBackdrop.addEventListener("click", closeAdminModal);

  if (uploadPhotoInput) {
    uploadPhotoInput.addEventListener("change", async () => {
      const file = uploadPhotoInput.files && uploadPhotoInput.files[0];
      if (!file) {
        pendingImageDataUrl = "";
        uploadPreview.hidden = true;
        return;
      }
      try {
        pendingImageDataUrl = await compressImageFile(file);
        uploadPreviewImg.src = pendingImageDataUrl;
        uploadPreview.hidden = false;
        adminFeedback.textContent = "";
      } catch (err) {
        pendingImageDataUrl = "";
        uploadPreview.hidden = true;
        adminFeedback.textContent = err.message;
      }
    });
  }

  if (uploadForm) {
    uploadForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const title = (uploadTitle.value || "").trim();
      if (!pendingImageDataUrl || !title) {
        adminFeedback.textContent = "Elige una foto y escribe el nombre de la pieza.";
        return;
      }

      const newItem = {
        id: `pieza-${Date.now()}`,
        title,
        category: uploadCategory.value || "fundas",
        price: (uploadPrice.value || "").trim() || "Consultar",
        note: (uploadNote.value || "").trim() || "Hecho con mimo bajo pedido.",
        photo: pendingImageDataUrl,
      };

      catalogItems.unshift(newItem);
      saveCatalog(catalogItems);
      activeCategory = newItem.category;
      renderCatalogView();
      renderAdminList();

      uploadForm.reset();
      pendingImageDataUrl = "";
      uploadPreview.hidden = true;
      adminFeedback.textContent = "¡Pieza añadida al catálogo!";
      window.setTimeout(() => {
        adminFeedback.textContent = "";
      }, 3200);
    });
  }

  if (exportCatalogBtn) {
    exportCatalogBtn.addEventListener("click", () => {
      const content =
        `const LULU_CONFIG = ${JSON.stringify(config, null, 2)};\n\n` +
        `const LULU_CATEGORIES = ${JSON.stringify(categories, null, 2)};\n\n` +
        `const LULU_YARN_LINES = ${JSON.stringify(yarnLines, null, 2)};\n\n` +
        `const LULU_PRICES = ${JSON.stringify(prices, null, 2)};\n\n` +
        `const LULU_CATALOG = ${JSON.stringify(catalogItems, null, 2)};\n`;
      const blob = new Blob([content], { type: "application/javascript;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "catalogo-data.js";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      adminFeedback.textContent = "Archivo catalogo-data.js descargado.";
    });
  }

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (mainNav && mainNav.classList.contains("is-open")) setMenuOpen(false);
      closeLightbox();
      closeAdminModal();
    }
  });

  // Dynamic Crochet Kitty Mascot perched on page elements while scrolling
  const kittyEl = document.getElementById("crochet-kitty");
  const kittyRig = document.getElementById("kitty-rig");

  if (kittyEl && kittyRig) {
    const PERCH_SELECTORS = [
      { sel: ".hero-frame", align: "right", mobileAlign: "center", inset: 26 },
      { sel: ".color-catalog", align: "right", inset: 22 },
      { sel: ".price-card", align: "right", inset: 18 },
      { sel: ".order-cta-box", align: "right", inset: 24 },
      { sel: ".comment-form", align: "right", inset: 18 },
      { sel: ".contact-card--lilac", align: "right", inset: 18 },
    ];

    let activePerchIdx = -1;
    let hopTimer = null;
    let rafPending = false;

    const getVisiblePerches = () =>
      PERCH_SELECTORS.map((cfg) => {
        const el = document.querySelector(cfg.sel);
        if (!el || el.offsetParent === null) return null;
        return { ...cfg, el };
      }).filter(Boolean);

    const placeKittyOn = (perch, animateHop = false, direction = "down") => {
      const rect = perch.el.getBoundingClientRect();
      const kittyW = kittyEl.offsetWidth || 118;
      const kittyH = kittyEl.offsetHeight || 92;
      const docW = document.documentElement.clientWidth;
      const isMobile = window.innerWidth <= 920;
      const align = isMobile && perch.mobileAlign ? perch.mobileAlign : perch.align;

      // Baseline y = 89 inside viewBox 122 so body bottom (92) and paws rest squarely on border
      const perchBaseline = kittyH * (89 / 122);
      let rawX;
      if (align === "center") {
        rawX = rect.left + window.scrollX + (rect.width - kittyW) / 2;
      } else if (align === "left") {
        rawX = rect.left + window.scrollX + perch.inset;
      } else {
        rawX = rect.right + window.scrollX - kittyW - perch.inset;
      }
      const x = Math.max(6, Math.min(docW - kittyW - 6, rawX));
      const y = Math.max(4, rect.top + window.scrollY - perchBaseline);

      if (!animateHop) {
        kittyEl.classList.add("is-instant");
      } else {
        kittyEl.classList.remove("is-instant");
      }

      kittyEl.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`;
      kittyEl.classList.add("is-ready");

      if (animateHop) {
        kittyRig.classList.remove("is-hopping-down", "is-hopping-up");
        void kittyRig.offsetWidth;
        kittyRig.classList.add(direction === "up" ? "is-hopping-up" : "is-hopping-down");
        if (hopTimer) window.clearTimeout(hopTimer);
        hopTimer = window.setTimeout(() => {
          kittyRig.classList.remove("is-hopping-down", "is-hopping-up");
        }, 650);
      } else {
        window.requestAnimationFrame(() => kittyEl.classList.remove("is-instant"));
      }
    };

    const syncKittyToScroll = (allowHop = true) => {
      const perches = getVisiblePerches();
      if (perches.length === 0) return;

      const focusY = window.scrollY + window.innerHeight * 0.38;
      let bestIdx = 0;
      let bestDist = Infinity;

      perches.forEach((p, idx) => {
        const r = p.el.getBoundingClientRect();
        const topDoc = r.top + window.scrollY;
        const dist = Math.abs(topDoc - focusY);
        if (dist < bestDist) {
          bestDist = dist;
          bestIdx = idx;
        }
      });

      if (window.scrollY < 80) bestIdx = 0;

      if (bestIdx !== activePerchIdx) {
        const direction = activePerchIdx !== -1 && bestIdx < activePerchIdx ? "up" : "down";
        const shouldHop = allowHop && activePerchIdx !== -1;
        activePerchIdx = bestIdx;
        placeKittyOn(perches[bestIdx], shouldHop, direction);
      } else if (!allowHop) {
        placeKittyOn(perches[bestIdx], false);
      }
    };

    const onScrollOrResize = (allowHop) => {
      if (rafPending) return;
      rafPending = true;
      window.requestAnimationFrame(() => {
        rafPending = false;
        syncKittyToScroll(allowHop);
      });
    };

    window.addEventListener("scroll", () => onScrollOrResize(true), { passive: true });
    window.addEventListener("resize", () => onScrollOrResize(false));
    window.addEventListener("load", () => syncKittyToScroll(false));
    if ("ResizeObserver" in window) {
      new ResizeObserver(() => syncKittyToScroll(false)).observe(document.body);
    }
    syncKittyToScroll(false);
  }
})();
