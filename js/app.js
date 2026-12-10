/**
 * Điều phối chính: Vào thẳng sơ đồ (góc nhìn mặc định: Đỗ Trọng Minh Quân) -> Tương tác & Xuất file
 * (Sẽ bổ sung lớp đăng nhập bằng Sheet tài khoản riêng ở giai đoạn sau)
 */
(function () {
  let allMembers = [];
  let dataSource = "sample";
  let currentViewer = null;
  let currentFilter = "all";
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

    const kinship = window.KinshipResolver.resolve(currentViewer.id, member.id, allMembers);
    const pill = document.getElementById("bio-kinship-pill");
    pill.textContent = kinship.detail ? `${kinship.title} · ${kinship.detail}` : kinship.title;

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
    allMembers
      .filter((x) => x.fatherId === member.id || x.motherId === member.id)
      .forEach((kid) => {
        relatedList.push({ label: kid.gender === "M" ? "Con trai" : "Con gái", person: kid });
      });

    const relationsHtml =
      relatedList.length > 0
        ? relatedList
            .map((rel) => {
              const relKinship = window.KinshipResolver.resolve(
                currentViewer.id,
                rel.person.id,
                allMembers
              );
              return `
                <div class="relation-item" data-member-id="${rel.person.id}">
                  <div>
                    <strong>${rel.person.fullName}</strong>
                    <div style="font-size:0.74rem;color:var(--ink-muted)">${rel.label} của ${member.nickname || member.fullName}</div>
                  </div>
                  <span class="relation-tag">${relKinship.title}</span>
                </div>
              `;
            })
            .join("")
        : `<p style="font-size:0.84rem;color:var(--ink-muted)">Chưa có thông tin liên kết trực tiếp.</p>`;

    const contentEl = document.getElementById("bio-drawer-content");
    contentEl.innerHTML = `
      <div class="bio-profile-top">
        <div class="bio-avatar">${avatarHtml}</div>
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

      <div class="bio-section-title">Gia đình trực hệ (Vai vế so với ${currentViewer.nickname || currentViewer.fullName})</div>
      <div class="bio-relations">${relationsHtml}</div>
    `;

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
  }

  document.addEventListener("DOMContentLoaded", init);
})();
