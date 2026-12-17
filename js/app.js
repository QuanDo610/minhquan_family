/**
 * Điều phối chính: Vào thẳng sơ đồ (góc nhìn mặc định: Đỗ Trọng Minh Quân) -> Tương tác & Xuất file
 * (Sẽ bổ sung lớp đăng nhập bằng Sheet tài khoản riêng ở giai đoạn sau)
 */
(function () {
  let allMembers = [];
  let dataSource = "sample";
  let currentViewer = null;
  let currentFilter = "paternal";
  let currentSearch = "";

  const bioDrawer = document.getElementById("bio-drawer");

  async function init() {
    applyBranding();
    const result = await window.SheetsLoader.loadMembers();
    allMembers = result.members;
    dataSource = result.source;

    updateDataSourceBadge();
    window.TreeRenderer.initPanZoom();
    bindEvents();

    const defaultViewer = allMembers.find((m) => m.id === "toi") || allMembers[0];
    if (defaultViewer) {
      enterApp(defaultViewer);
    }
  }

  function applyBranding() {
    const cfg = window.APP_CONFIG || {};
    if (cfg.familyTitle) {
      document.getElementById("app-title").textContent = cfg.familyTitle;
      document.title = cfg.familyTitle;
    }
  }

  function updateDataSourceBadge() {
    const badge = document.getElementById("data-source-badge");
    if (dataSource === "google_sheet") {
      badge.textContent = "Google Sheets";
    } else if (dataSource === "sample_fallback") {
      badge.textContent = "Dữ liệu mẫu (lỗi Sheet)";
    } else {
      badge.textContent = "Dữ liệu mẫu";
    }
  }

  function enterApp(member) {
    currentViewer = member;
    document.getElementById("viewer-badge").textContent = `Góc nhìn: ${member.fullName}`;

    renderTree();

    setTimeout(() => {
      openBioDrawer(member.id);
      window.TreeRenderer.focusOnMember(member.id, true);
    }, 80);
  }

  function renderTree() {
    if (!currentViewer) return;
    window.TreeRenderer.render({
      members: allMembers,
      viewerId: currentViewer.id,
      filterMode: currentFilter,
      searchQuery: currentSearch,
      onSelectMember: (memberId) => {
        openBioDrawer(memberId);
        window.TreeRenderer.focusOnMember(memberId, true);
      },
    });
  }

  function openBioDrawer(memberId) {
    const member = allMembers.find((m) => m.id === memberId);
    if (!member || !currentViewer) return;

    const pill = document.getElementById("bio-kinship-pill");
    pill.textContent = "Hồ sơ thành viên";

    const avatarHtml = member.avatarUrl
      ? `<img src="${member.avatarUrl}" alt="${member.fullName}" />`
      : window.TreeRenderer.getDefaultAvatarSvg(member);

    const relatedList = [];
    if (member.fatherId) {
      const f = allMembers.find((x) => x.id === member.fatherId);
      if (f) relatedList.push({ label: "Cha", person: f });
    }
    if (member.motherId) {
      const mo = allMembers.find((x) => x.id === member.motherId);
      if (mo) relatedList.push({ label: "Mẹ", person: mo });
    }
    (member.spouseIds || []).forEach((spId) => {
      const sp = allMembers.find((x) => x.id === spId);
      if (sp) relatedList.push({ label: sp.gender === "M" ? "Chồng" : "Vợ", person: sp });
    });
    (member.formerSpouseIds || []).forEach((spId) => {
      const sp = allMembers.find((x) => x.id === spId);
      if (sp) relatedList.push({ label: sp.gender === "M" ? "Chồng trước" : "Vợ trước", person: sp });
    });
    allMembers
      .filter((x) => x.fatherId === member.id || x.motherId === member.id)
      .forEach((kid) => {
        relatedList.push({ label: kid.gender === "M" ? "Con trai" : "Con gái", person: kid });
      });

    const relationsHtml =
      relatedList.length > 0
        ? relatedList
            .map(
              (rel) => `
                <div class="relation-item" data-member-id="${rel.person.id}">
                  <strong>${rel.person.fullName}</strong>
                  <span class="relation-tag">${rel.label}</span>
                </div>
              `
            )
            .join("")
        : `<p style="font-size:0.84rem;color:var(--ink-muted)">Chưa có thông tin liên kết trực hệ.</p>`;

    const contentEl = document.getElementById("bio-drawer-content");
    contentEl.innerHTML = `
      <div class="bio-profile-top">
        <div class="bio-avatar ${member.avatarUrl ? "has-photo" : ""}" id="bio-avatar-trigger" title="${member.avatarUrl ? "Bấm để xem ảnh gốc" : ""}">${avatarHtml}</div>
        ${member.avatarUrl ? `<div class="bio-photo-hint">Bấm vào ảnh để xem ảnh gốc</div>` : ""}
        <div>
          <h2 class="serif-title bio-name">${member.fullName}</h2>
          <div class="bio-submeta">${window.TreeRenderer.formatYears(member)}</div>
        </div>
      </div>

      <div class="bio-info-grid">
        <div>
          <div class="bio-info-label">Ngày sinh</div>
          <div><strong>${member.birthDate || member.birthYear || "—"}</strong></div>
        </div>
        <div>
          <div class="bio-info-label">Tên gọi / Thứ bậc</div>
          <div><strong>${member.nickname || "—"}</strong></div>
        </div>
        <div>
          <div class="bio-info-label">Quê quán</div>
          <div><strong>${member.birthPlace || "—"}</strong></div>
        </div>
        ${
          member.deathAnniversary
            ? `
          <div>
            <div class="bio-info-label">Ngày giỗ (Âm lịch)</div>
            <div><strong>${member.deathAnniversary}</strong></div>
          </div>
        `
            : ""
        }
      </div>

      <div class="bio-section-title">Tiểu sử &amp; Kỷ niệm</div>
      <div class="bio-text">${member.biography || "Chưa có ghi chép tiểu sử."}</div>

      <div class="bio-section-title">Gia đình trực hệ</div>
      <div class="bio-relations">${relationsHtml}</div>
    `;

    if (member.avatarUrl) {
      const avatarTrigger = document.getElementById("bio-avatar-trigger");
      if (avatarTrigger) {
        avatarTrigger.addEventListener("click", () => {
          openLightbox(member.avatarUrl, member.fullName);
        });
      }
    }

    contentEl.querySelectorAll(".relation-item").forEach((el) => {
      el.addEventListener("click", () => {
        const targetId = el.getAttribute("data-member-id");
        openBioDrawer(targetId);
        window.TreeRenderer.focusOnMember(targetId, true);
      });
    });

    bioDrawer.classList.remove("hidden");
    bioDrawer.setAttribute("aria-hidden", "false");
  }

  function closeBioDrawer() {
    bioDrawer.classList.add("hidden");
    bioDrawer.setAttribute("aria-hidden", "true");
  }

  function openLightbox(src, caption) {
    const lb = document.getElementById("image-lightbox");
    const img = document.getElementById("lightbox-img");
    const cap = document.getElementById("lightbox-caption");
    if (!lb || !img) return;
    img.src = src;
    img.alt = caption || "";
    if (cap) cap.textContent = caption || "";
    lb.classList.remove("hidden");
    lb.setAttribute("aria-hidden", "false");
  }

  function closeLightbox() {
    const lb = document.getElementById("image-lightbox");
    if (!lb) return;
    lb.classList.add("hidden");
    lb.setAttribute("aria-hidden", "true");
  }

  async function exportPng() {
    if (typeof window.html2canvas !== "function") {
      alert("Thư viện xuất ảnh đang tải hoặc bạn đang offline. Vui lòng thử lại sau.");
      return;
    }
    const stageEl = document.getElementById("tree-stage");
    const prevTransform = stageEl.style.transform;
    stageEl.style.transform = "translate(0px, 0px) scale(1)";

    try {
      const canvas = await window.html2canvas(stageEl, {
        backgroundColor: "#faf6ee",
        scale: 2,
      });
      const link = document.createElement("a");
      link.download = "gia-pha-gia-dinh.png";
      link.href = canvas.toDataURL("image/png");
      link.click();
    } finally {
      stageEl.style.transform = prevTransform;
    }
  }

  function bindEvents() {
    document.getElementById("btn-close-drawer").addEventListener("click", closeBioDrawer);

    document.getElementById("btn-focus-me").addEventListener("click", () => {
      if (!currentViewer) return;
      openBioDrawer(currentViewer.id);
      window.TreeRenderer.focusOnMember(currentViewer.id, true);
    });

    document.querySelectorAll(".filter-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".filter-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        currentFilter = btn.getAttribute("data-filter");
        renderTree();
        if (currentViewer) {
          setTimeout(() => window.TreeRenderer.focusOnMember(currentViewer.id, false), 40);
        }
      });
    });

    document.getElementById("search-input").addEventListener("input", (e) => {
      currentSearch = e.target.value;
      renderTree();
    });

    document.getElementById("btn-export-png").addEventListener("click", exportPng);
    document.getElementById("btn-export-pdf").addEventListener("click", () => window.print());

    // Lightbox events
    const lb = document.getElementById("image-lightbox");
    const lbClose = document.getElementById("btn-close-lightbox");
    if (lbClose) lbClose.addEventListener("click", closeLightbox);
    if (lb) {
      lb.addEventListener("click", (e) => {
        if (e.target === lb) closeLightbox();
      });
    }
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        closeLightbox();
        closeBioDrawer();
      }
    });

    // Bấm/chạm ra ngoài vùng trống trên canvas (không phải kéo pan) thì tự đóng Drawer
    const viewport = document.getElementById("canvas-viewport");
    if (viewport) {
      let downX = 0;
      let downY = 0;

      viewport.addEventListener("mousedown", (e) => {
        downX = e.clientX;
        downY = e.clientY;
      });
      viewport.addEventListener("mouseup", (e) => {
        if (e.target.closest(".member-card") || e.target.closest(".zoom-controls")) return;
        const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
        if (dist < 6 && !bioDrawer.classList.contains("hidden")) {
          closeBioDrawer();
        }
      });

      viewport.addEventListener(
        "touchstart",
        (e) => {
          if (e.touches.length === 1) {
            downX = e.touches[0].clientX;
            downY = e.touches[0].clientY;
          }
        },
        { passive: true }
      );
      viewport.addEventListener("touchend", (e) => {
        if (e.changedTouches.length !== 1) return;
        if (e.target.closest(".member-card") || e.target.closest(".zoom-controls")) return;
        const dist = Math.hypot(
          e.changedTouches[0].clientX - downX,
          e.changedTouches[0].clientY - downY
        );
        if (dist < 8 && !bioDrawer.classList.contains("hidden")) {
          closeBioDrawer();
        }
      });
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();
