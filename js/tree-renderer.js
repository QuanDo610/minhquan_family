/**
 * Bộ vẽ Sơ đồ Org Chart 2 bên Nội - Ngoại với Pan & Zoom và đường nối SVG
 */
window.TreeRenderer = (function () {
  const CARD_W = 176;
  const CARD_H = 184;
  const COUPLE_GAP = 22;
  const SIBLING_GAP = 36;
  const GEN_GAP = 84;
  const PADDING_X = 90;
  const PADDING_Y = 128;

  let scale = 0.92;
  let panX = 40;
  let panY = 30;
  let isDragging = false;
  let startX = 0;
  let startY = 0;
  let nodePositions = new Map();

  function getDefaultAvatarSvg(member) {
    const isElder = member.birthYear && member.birthYear <= 1955;
    const hairColor = isElder ? "#d9d4cc" : "#3a2e26";
    const robeColor = member.gender === "M" ? "#2f4858" : "#8e281c";

    if (member.gender === "F") {
      return `
        <svg viewBox="0 0 64 64" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" fill="none">
          <rect width="64" height="64" fill="#f6efe2"/>
          <circle cx="32" cy="24" r="13" fill="${hairColor}"/>
          <circle cx="32" cy="25" r="10.5" fill="#f3d2b3"/>
          <path d="M21 23 C24 14, 40 14, 43 23 C38 19, 26 19, 21 23Z" fill="${hairColor}"/>
          <path d="M14 60 C16 44, 48 44, 50 60Z" fill="${robeColor}"/>
          <path d="M27 45 L32 51 L37 45" stroke="#e5d2a4" stroke-width="1.5"/>
        </svg>
      `;
    }

    return `
      <svg viewBox="0 0 64 64" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" fill="none">
        <rect width="64" height="64" fill="#f6efe2"/>
        <circle cx="32" cy="25" r="10.5" fill="#f3d2b3"/>
        <path d="M21 24 C21 14, 43 14, 43 24 C39 19, 25 19, 21 24Z" fill="${hairColor}"/>
        <path d="M14 60 C16 44, 48 44, 50 60Z" fill="${robeColor}"/>
        <path d="M28 45 L32 52 L36 45" stroke="#e5d2a4" stroke-width="1.5"/>
      </svg>
    `;
  }

  function formatYears(member) {
    if (!member.birthYear && !member.deathYear && !member.isDeceased) return "—";
    if (member.birthYear && member.deathYear) {
      return `${member.birthYear} – ${member.deathYear}`;
    }
    if (member.birthYear && member.isDeceased) {
      return `${member.birthYear} – Đã mất`;
    }
    if (member.isDeceased) return "Đã mất";
    return member.birthYear ? `Sinh ${member.birthYear}` : `Mất ${member.deathYear}`;
  }

  /**
   * Tính toán cấu trúc phân tầng & tọa độ tự động không chồng lấn
   */
  function computeLayout(members, filterMode) {
    const map = new Map();
    members.forEach((m) => map.set(m.id, m));

    // Tìm các cặp vợ chồng hoặc cá nhân làm gốc (không có cha mẹ trong danh sách)
    const childrenByCoupleKey = new Map();
    members.forEach((m) => {
      if (m.fatherId || m.motherId) {
        const p1 = m.fatherId || "";
        const p2 = m.motherId || "";
        const key = [p1, p2].sort().join("|");
        if (!childrenByCoupleKey.has(key)) childrenByCoupleKey.set(key, []);
        childrenByCoupleKey.get(key).push(m);
      }
    });

    // Sắp xếp con theo birthOrder hoặc birthYear
    childrenByCoupleKey.forEach((list) => {
      list.sort((a, b) => (a.birthOrder || 99) - (b.birthOrder || 99));
    });

    // Tìm các cặp gốc Đời 1 (Ông Bà Nội, Ông Bà Ngoại)
    const roots = [];
    const visitedRootPairs = new Set();

    members.forEach((m) => {
      if (!m.fatherId && !m.motherId) {
        // Kiểm tra xem người này có phải là dâu/rể của một người có cha mẹ không
        const allSpouses = [...(m.spouseIds || []), ...(m.formerSpouseIds || [])];
        const hasParentedSpouse = allSpouses.some((spId) => {
          const sp = map.get(spId);
          return sp && (sp.fatherId || sp.motherId);
        });
        if (hasParentedSpouse) return;

        const spId = (m.spouseIds && m.spouseIds[0]) || "";
        const pairKey = [m.id, spId].sort().join("|");
        if (visitedRootPairs.has(pairKey)) return;

        // Chỉ nhận làm root nếu có con hoặc không có cha mẹ
        const kids = childrenByCoupleKey.get(pairKey) || [];
        if (kids.length > 0 || (m.spouseIds || []).length > 0) {
          const sp = spId ? map.get(spId) : null;
          // Đặt chồng bên trái, vợ bên phải
          const primary = m.gender === "M" ? m : sp || m;
          const secondary = primary === m ? sp : m;
          const isPaternal = primary.id.includes("noi") || (primary.nickname || "").toLowerCase().includes("nội");
          const isMaternal = primary.id.includes("ngoai") || (primary.nickname || "").toLowerCase().includes("ngoại");

          // Chỉ đưa nhánh Ông Bà Nội & Ông Bà Ngoại lên cây Org Chart chính
          if (!isPaternal && !isMaternal && roots.length >= 2) return;
          visitedRootPairs.add(pairKey);

          roots.push({
            key: pairKey,
            primary,
            secondary,
            side: isMaternal ? "maternal" : "paternal",
          });
        }
      }
    });

    // Sắp xếp root: bên Nội trái, bên Ngoại phải
    roots.sort((a, b) => (a.side === "paternal" ? -1 : 1) - (b.side === "paternal" ? -1 : 1));

    const activeRoots = roots.filter((r) => {
      if (filterMode === "paternal") return r.side === "paternal";
      if (filterMode === "maternal") return r.side === "maternal";
      return true;
    });

    // Xây dựng cây đệ quy cho từng unit (cá nhân hoặc cặp vợ chồng)
    // Tránh vẽ trùng cặp giao điểm (Cha - Mẹ) khi filterMode === "all"
    const renderedUnitKeys = new Set();

    function buildUnitNode(person, forcedSpouse, fromRootSide) {
      const currentSpId = forcedSpouse ? forcedSpouse.id : (person.spouseIds && person.spouseIds[0]) || "";
      const currentSpouse = currentSpId ? map.get(currentSpId) : null;
      const formerSpId = !forcedSpouse && person.formerSpouseIds && person.formerSpouseIds[0] ? person.formerSpouseIds[0] : "";
      const formerSpouse = formerSpId ? map.get(formerSpId) : null;

      // Key đại diện cho toàn bộ cụm gia đình của person
      const unitKey = [person.id, currentSpouse ? currentSpouse.id : ""].sort().join("|");
      const alreadyRendered = renderedUnitKeys.has(unitKey);
      renderedUnitKeys.add(unitKey);

      // Gom con với vợ/chồng hiện tại lẫn vợ/chồng trước (nếu có)
      let kids = [];
      if (!alreadyRendered) {
        const currentKey = [person.id, currentSpouse ? currentSpouse.id : ""].sort().join("|");
        kids = [...(childrenByCoupleKey.get(currentKey) || [])];
        if (formerSpouse) {
          const formerKey = [person.id, formerSpouse.id].sort().join("|");
          kids = kids.concat(childrenByCoupleKey.get(formerKey) || []);
        }
        // Trường hợp người mẹ/cha đơn thân không nối với spouse
        if (currentSpouse || formerSpouse) {
          const soloKey = [person.id, ""].sort().join("|");
          kids = kids.concat(childrenByCoupleKey.get(soloKey) || []);
        }
      }

      const childUnits = kids.map((kid) => buildUnitNode(kid, null, fromRootSide));

      let cardCount = 1;
      if (currentSpouse) cardCount++;
      if (formerSpouse) cardCount++;
      const unitWidth = CARD_W * cardCount + COUPLE_GAP * (cardCount - 1);

      const childrenTotalWidth =
        childUnits.length > 0
          ? childUnits.reduce((acc, c) => acc + c.subtreeWidth, 0) +
            SIBLING_GAP * (childUnits.length - 1)
          : 0;

      return {
        unitKey,
        primary: person,
        secondary: currentSpouse,
        formerSpouse,
        side: fromRootSide,
        isDuplicateBridge: alreadyRendered,
        unitWidth,
        subtreeWidth: Math.max(unitWidth, childrenTotalWidth),
        children: childUnits,
      };
    }

    const forest = activeRoots.map((r) => buildUnitNode(r.primary, r.secondary, r.side));

    // Gán tọa độ X, Y
    const positions = new Map();
    const coupleLinks = [];
    const parentChildLinks = [];
    const banners = [];

    function assignCoords(node, startX, genIndex) {
      const y = PADDING_Y + genIndex * (CARD_H + GEN_GAP);
      const centerX = startX + node.subtreeWidth / 2;

      let parentAnchorX = centerX;
      let parentAnchorY = y + CARD_H;

      if (!node.isDuplicateBridge) {
        if (node.formerSpouse && node.secondary) {
          // Trường hợp có cả vợ/chồng cũ (trái, nét đứt) và vợ/chồng hiện tại (phải, nét liền):
          // [formerSpouse] --- [primary] === [secondary]
          const startLeft = centerX - node.unitWidth / 2;
          const formerX = startLeft;
          const primaryX = startLeft + CARD_W + COUPLE_GAP;
          const currentX = primaryX + CARD_W + COUPLE_GAP;

          positions.set(node.formerSpouse.id, { member: node.formerSpouse, x: formerX, y, gen: genIndex });
          positions.set(node.primary.id, { member: node.primary, x: primaryX, y, gen: genIndex });
          positions.set(node.secondary.id, { member: node.secondary, x: currentX, y, gen: genIndex });

          coupleLinks.push({
            x1: formerX + CARD_W,
            y1: y + CARD_H / 2,
            x2: primaryX,
            y2: y + CARD_H / 2,
            isFormer: true,
          });
          coupleLinks.push({
            x1: primaryX + CARD_W,
            y1: y + CARD_H / 2,
            x2: currentX,
            y2: y + CARD_H / 2,
            isFormer: false,
          });

          // Nhánh con đi xuống từ khoảng giữa cặp có con (giữa formerSpouse & primary)
          parentAnchorX = primaryX - COUPLE_GAP / 2;
          parentAnchorY = y + CARD_H / 2;
        } else if (node.formerSpouse && !node.secondary) {
          // Chỉ có hôn nhân trước (đã chia tay): nét đứt tinh tế
          const leftX = centerX - (CARD_W * 2 + COUPLE_GAP) / 2;
          const rightX = leftX + CARD_W + COUPLE_GAP;
          positions.set(node.primary.id, { member: node.primary, x: leftX, y, gen: genIndex });
          positions.set(node.formerSpouse.id, { member: node.formerSpouse, x: rightX, y, gen: genIndex });
          coupleLinks.push({
            x1: leftX + CARD_W,
            y1: y + CARD_H / 2,
            x2: rightX,
            y2: y + CARD_H / 2,
            isFormer: true,
          });
          parentAnchorX = centerX;
          parentAnchorY = y + CARD_H / 2;
        } else if (node.secondary) {
          const leftX = centerX - (CARD_W * 2 + COUPLE_GAP) / 2;
          const rightX = leftX + CARD_W + COUPLE_GAP;
          positions.set(node.primary.id, { member: node.primary, x: leftX, y, gen: genIndex });
          positions.set(node.secondary.id, { member: node.secondary, x: rightX, y, gen: genIndex });
          coupleLinks.push({
            x1: leftX + CARD_W,
            y1: y + CARD_H / 2,
            x2: rightX,
            y2: y + CARD_H / 2,
            isFormer: false,
          });
          parentAnchorX = centerX;
          parentAnchorY = y + CARD_H / 2;
        } else {
          const x = centerX - CARD_W / 2;
          positions.set(node.primary.id, { member: node.primary, x, y, gen: genIndex });
          parentAnchorX = centerX;
          parentAnchorY = y + CARD_H;
        }
      }

      if (node.children.length > 0) {

        const totalKidsW =
          node.children.reduce((acc, c) => acc + c.subtreeWidth, 0) +
          SIBLING_GAP * (node.children.length - 1);
        let curX = parentAnchorX - totalKidsW / 2;

        node.children.forEach((child) => {
          const childCenterX = curX + child.subtreeWidth / 2;
          const childTopY = PADDING_Y + (genIndex + 1) * (CARD_H + GEN_GAP);

          // Nếu child là bridge (đã vẽ ở nhánh Nội), vẫn nối dây tới vị trí thật của nó!
          let targetX = childCenterX;
          if (child.isDuplicateBridge && positions.has(child.primary.id)) {
            const p1 = positions.get(child.primary.id);
            const p2 = child.secondary ? positions.get(child.secondary.id) : null;
            targetX = p2 ? (p1.x + p2.x + CARD_W) / 2 : p1.x + CARD_W / 2;
          }

          parentChildLinks.push({
            x1: parentAnchorX,
            y1: parentAnchorY,
            x2: targetX,
            y2: childTopY,
          });

          if (!child.isDuplicateBridge) {
            assignCoords(child, curX, genIndex + 1);
          }
          curX += child.subtreeWidth + SIBLING_GAP;
        });
      }
    }

    let rootCurX = PADDING_X;
    forest.forEach((rootNode, idx) => {
      banners.push({
        text: rootNode.side === "paternal" ? "Nhánh Bên Nội" : "Nhánh Bên Ngoại",
        x: rootCurX + rootNode.subtreeWidth / 2,
        y: 84,
      });
      assignCoords(rootNode, rootCurX, 0);
      rootCurX += rootNode.subtreeWidth + (idx < forest.length - 1 ? 110 : 0);
    });

    // Tính kích thước tổng stage
    let maxX = 800;
    let maxY = 600;
    positions.forEach((pos) => {
      maxX = Math.max(maxX, pos.x + CARD_W + PADDING_X);
      maxY = Math.max(maxY, pos.y + CARD_H + PADDING_Y);
    });

    return { positions, coupleLinks, parentChildLinks, banners, width: maxX, height: maxY };
  }

  function render({ members, viewerId, filterMode, searchQuery, onSelectMember }) {
    const stageEl = document.getElementById("tree-stage");
    const linesEl = document.getElementById("tree-lines");
    const nodesEl = document.getElementById("tree-nodes");

    const layout = computeLayout(members, filterMode);
    nodePositions = layout.positions;

    stageEl.style.width = `${layout.width}px`;
    stageEl.style.height = `${layout.height}px`;
    linesEl.setAttribute("width", layout.width);
    linesEl.setAttribute("height", layout.height);

    // 1. Vẽ đường nối SVG
    let svgHtml = "";
    layout.coupleLinks.forEach((l) => {
      const midX = (l.x1 + l.x2) / 2;
      if (l.isFormer) {
        svgHtml += `<line x1="${l.x1}" y1="${l.y1}" x2="${l.x2}" y2="${l.y2}" stroke="#b8a894" stroke-width="1.6" stroke-dasharray="4 4" />`;
      } else {
        svgHtml += `<line x1="${l.x1}" y1="${l.y1}" x2="${l.x2}" y2="${l.y2}" stroke="#b8860b" stroke-width="2" />`;
        svgHtml += `<circle cx="${midX}" cy="${l.y1}" r="3.5" fill="#8e281c" />`;
      }
    });

    layout.parentChildLinks.forEach((l) => {
      const midY = l.y1 + (l.y2 - l.y1) * 0.55;
      svgHtml += `<path d="M ${l.x1} ${l.y1} L ${l.x1} ${midY} L ${l.x2} ${midY} L ${l.x2} ${l.y2}" fill="none" stroke="#c5b49a" stroke-width="1.8" />`;
    });
    linesEl.innerHTML = svgHtml;

    // 2. Vẽ Bức Hoành Phi + nhãn nhánh + các thẻ thành viên
    nodesEl.innerHTML = "";

    const cfg = window.APP_CONFIG || {};
    const hoanhPhi = document.createElement("div");
    hoanhPhi.className = "hoanh-phi-plaque";
    hoanhPhi.innerHTML = `
      <div class="hoanh-phi-title">${cfg.familyTitle || "Gia Phả Nhà Minh Quân"}</div>
      <div class="hoanh-phi-sub">${cfg.familySubtitle || "Cội Nguồn & Huyết Thống"}</div>
    `;
    nodesEl.appendChild(hoanhPhi);

    layout.banners.forEach((b) => {
      const banner = document.createElement("div");
      banner.className = "branch-banner";
      banner.style.left = `${b.x}px`;
      banner.style.top = `${b.y}px`;
      banner.textContent = b.text;
      nodesEl.appendChild(banner);
    });

    const q = (searchQuery || "").trim().toLowerCase();

    layout.positions.forEach((pos, id) => {
      const m = pos.member;
      const kinship = window.KinshipResolver.resolve(viewerId, m.id, members);

      const card = document.createElement("div");
      card.className = "member-card";
      if (m.id === viewerId) card.classList.add("is-viewer");
      if (m.deathYear || m.isDeceased) card.classList.add("is-deceased");

      if (q) {
        const matches =
          m.fullName.toLowerCase().includes(q) ||
          (m.nickname && m.nickname.toLowerCase().includes(q)) ||
          (m.birthYear && String(m.birthYear).includes(q));
        card.classList.add(matches ? "is-highlighted" : "is-dimmed");
      }

      card.style.left = `${pos.x}px`;
      card.style.top = `${pos.y}px`;

      const avatarHtml = m.avatarUrl
        ? `<img src="${m.avatarUrl}" alt="${m.fullName}" loading="lazy" />`
        : getDefaultAvatarSvg(m);

      const nameSizeStyle = m.fullName.length >= 22 ? ' style="font-size:0.78rem;"' : "";
      card.innerHTML = `
        <div class="card-avatar">${avatarHtml}</div>
        <div class="card-name"${nameSizeStyle} title="${m.fullName}">${m.fullName}</div>
        <div class="card-years">${formatYears(m)}</div>
      `;

      card.addEventListener("click", (e) => {
        e.stopPropagation();
        onSelectMember(m.id);
      });

      nodesEl.appendChild(card);
    });
  }

  function applyTransform(animate) {
    const stageEl = document.getElementById("tree-stage");
    if (!stageEl) return;
    stageEl.style.transition = animate
      ? "transform 0.36s cubic-bezier(0.22, 1, 0.36, 1)"
      : "none";
    stageEl.style.transform = `translate(${panX}px, ${panY}px) scale(${scale})`;
    const resetBtn = document.getElementById("btn-zoom-reset");
    if (resetBtn) resetBtn.textContent = `${Math.round(scale * 100)}%`;
  }

  function focusOnMember(memberId, drawerOpen) {
    const viewport = document.getElementById("canvas-viewport");
    const pos = nodePositions.get(memberId);
    if (!viewport || !pos) return;

    const vw = viewport.clientWidth;
    const vh = viewport.clientHeight;
    const isMobile = vw <= 768;

    // Tỉ lệ focus cân đối: đủ rõ mặt & chữ, đồng thời thấy được người thân xung quanh
    if (vw <= 480) {
      scale = 0.72;
    } else if (isMobile) {
      scale = 0.8;
    } else if (vw <= 1100) {
      scale = 0.85;
    } else {
      scale = 0.9;
    }

    const cardCenterX = pos.x + CARD_W / 2;
    const cardCenterY = pos.y + CARD_H / 2;

    if (isMobile) {
      panX = vw * 0.5 - cardCenterX * scale;
      // Nếu bottom sheet đang mở (chiếm ~78vh phía dưới), căn thẻ vào khoảng trống phía trên
      panY = (drawerOpen ? vh * 0.12 : vh * 0.44) - cardCenterY * scale;
    } else {
      const visibleWidth = drawerOpen ? Math.max(320, vw - 410) : vw;
      panX = visibleWidth * 0.5 - cardCenterX * scale;
      panY = vh * 0.44 - cardCenterY * scale;
    }

    applyTransform(true);
  }

  function focusOnHeader() {
    const viewport = document.getElementById("canvas-viewport");
    const stageEl = document.getElementById("tree-stage");
    if (!viewport || !stageEl) return;

    const vw = viewport.clientWidth;
    const stageW = parseFloat(stageEl.style.width) || 1200;

    if (vw <= 480) {
      scale = 0.62;
    } else if (vw <= 768) {
      scale = 0.72;
    } else if (vw <= 1100) {
      scale = 0.78;
    } else {
      scale = 0.85;
    }

    panX = vw * 0.5 - (stageW * 0.5) * scale;
    panY = 16;
    applyTransform(true);
  }

  function initPanZoom() {
    const viewport = document.getElementById("canvas-viewport");
    if (!viewport) return;

    // Chuột (Desktop)
    viewport.addEventListener("mousedown", (e) => {
      if (e.target.closest(".member-card") || e.target.closest(".zoom-controls")) return;
      isDragging = true;
      startX = e.clientX - panX;
      startY = e.clientY - panY;
    });

    window.addEventListener("mousemove", (e) => {
      if (!isDragging) return;
      panX = e.clientX - startX;
      panY = e.clientY - startY;
      applyTransform(false);
    });

    window.addEventListener("mouseup", () => {
      isDragging = false;
    });

    // Cảm ứng (Mobile: kéo 1 ngón + pinch zoom 2 ngón)
    let touchMode = null;
    let lastPinchDist = 0;

    viewport.addEventListener(
      "touchstart",
      (e) => {
        if (e.target.closest(".zoom-controls")) return;
        if (e.touches.length === 1) {
          touchMode = "pan";
          startX = e.touches[0].clientX - panX;
          startY = e.touches[0].clientY - panY;
        } else if (e.touches.length === 2) {
          touchMode = "pinch";
          lastPinchDist = Math.hypot(
            e.touches[0].clientX - e.touches[1].clientX,
            e.touches[0].clientY - e.touches[1].clientY
          );
        }
      },
      { passive: true }
    );

    viewport.addEventListener(
      "touchmove",
      (e) => {
        if (touchMode === "pan" && e.touches.length === 1) {
          e.preventDefault();
          panX = e.touches[0].clientX - startX;
          panY = e.touches[0].clientY - startY;
          applyTransform(false);
        } else if (touchMode === "pinch" && e.touches.length === 2) {
          e.preventDefault();
          const dist = Math.hypot(
            e.touches[0].clientX - e.touches[1].clientX,
            e.touches[0].clientY - e.touches[1].clientY
          );
          if (lastPinchDist > 0) {
            const factor = dist / lastPinchDist;
            const newScale = Math.min(1.8, Math.max(0.35, scale * factor));
            const rect = viewport.getBoundingClientRect();
            const midX = (e.touches[0].clientX + e.touches[1].clientX) / 2 - rect.left;
            const midY = (e.touches[0].clientY + e.touches[1].clientY) / 2 - rect.top;

            panX = midX - ((midX - panX) / scale) * newScale;
            panY = midY - ((midY - panY) / scale) * newScale;
            scale = newScale;
            applyTransform(false);
          }
          lastPinchDist = dist;
        }
      },
      { passive: false }
    );

    viewport.addEventListener("touchend", () => {
      touchMode = null;
      lastPinchDist = 0;
    });

    viewport.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        const delta = e.deltaY < 0 ? 0.08 : -0.08;
        const newScale = Math.min(1.8, Math.max(0.35, scale + delta));
        const rect = viewport.getBoundingClientRect();
        const mouseX = e.clientX - rect.left;
        const mouseY = e.clientY - rect.top;

        panX = mouseX - ((mouseX - panX) / scale) * newScale;
        panY = mouseY - ((mouseY - panY) / scale) * newScale;
        scale = newScale;
        applyTransform(false);
      },
      { passive: false }
    );

    document.getElementById("btn-zoom-in").addEventListener("click", () => {
      scale = Math.min(1.8, scale + 0.14);
      applyTransform(true);
    });

    document.getElementById("btn-zoom-out").addEventListener("click", () => {
      scale = Math.max(0.35, scale - 0.14);
      applyTransform(true);
    });

    document.getElementById("btn-zoom-reset").addEventListener("click", () => {
      focusOnHeader();
    });
  }

  return {
    render,
    focusOnMember,
    focusOnHeader,
    initPanZoom,
    getDefaultAvatarSvg,
    formatYears,
  };
})();
