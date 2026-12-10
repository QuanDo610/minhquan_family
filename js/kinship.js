/**
 * Bộ tính toán xưng hô động tiếng Việt (Quy ước Miền Nam: Hai, Ba, Tư, Năm... Út)
 * Dựa trên đồ thị huyết thống & hôn nhân từ `viewer` (người đang đăng nhập) -> `target`
 */
window.KinshipResolver = (function () {
  const SOUTHERN_ORDINALS = [
    "",
    "Hai",
    "Ba",
    "Tư",
    "Năm",
    "Sáu",
    "Bảy",
    "Tám",
    "Chín",
    "Mười",
    "Mười Một",
    "Mười Hai",
  ];

  function getOrdinalLabel(birthOrder) {
    if (!birthOrder || birthOrder < 1) return "";
    return SOUTHERN_ORDINALS[birthOrder] || `thứ ${birthOrder + 1}`;
  }

  function buildMap(members) {
    const map = new Map();
    members.forEach((m) => map.set(m.id, m));
    return map;
  }

  function getChildrenMap(members) {
    const childrenMap = new Map();
    members.forEach((m) => childrenMap.set(m.id, []));
    members.forEach((m) => {
      if (m.fatherId && childrenMap.has(m.fatherId)) {
        childrenMap.get(m.fatherId).push(m);
      }
      if (m.motherId && childrenMap.has(m.motherId)) {
        childrenMap.get(m.motherId).push(m);
      }
    });
    return childrenMap;
  }

  function isOlderThan(a, b) {
    if (a.birthYear && b.birthYear && a.birthYear !== b.birthYear) {
      return a.birthYear < b.birthYear;
    }
    if (a.birthOrder && b.birthOrder && a.birthOrder !== b.birthOrder) {
      return a.birthOrder < b.birthOrder;
    }
    return false;
  }

  /**
   * Tìm đường đi ngắn nhất từ viewerId -> targetId qua các bước:
   * P_F (lên cha), P_M (lên mẹ), C (xuống con), S (sang vợ/chồng)
   */
  function findPath(viewerId, targetId, map, childrenMap) {
    if (viewerId === targetId) return [];

    const queue = [{ id: viewerId, path: [] }];
    const visited = new Set([viewerId]);

    while (queue.length > 0) {
      const { id, path } = queue.shift();
      const node = map.get(id);
      if (!node) continue;

      const neighbors = [];

      if (node.fatherId && map.has(node.fatherId)) {
        neighbors.push({ id: node.fatherId, step: "P_F", fromId: id });
      }
      if (node.motherId && map.has(node.motherId)) {
        neighbors.push({ id: node.motherId, step: "P_M", fromId: id });
      }

      const kids = childrenMap.get(id) || [];
      kids.forEach((kid) => {
        neighbors.push({ id: kid.id, step: "C", fromId: id });
      });

      (node.spouseIds || []).forEach((spId) => {
        if (map.has(spId)) {
          neighbors.push({ id: spId, step: "S", fromId: id });
        }
      });

      for (const next of neighbors) {
        if (visited.has(next.id)) continue;
        const newPath = [...path, next];
        if (next.id === targetId) return newPath;
        visited.add(next.id);
        queue.push({ id: next.id, path: newPath });
      }
    }

    return null;
  }

  /**
   * Trả về { title: "Cậu Ba", detail: "Em trai của Mẹ", side: "Ngoại" }
   */
  function resolve(viewerId, targetId, members) {
    if (!viewerId || !targetId) return { title: "Thành viên", detail: "" };
    if (viewerId === targetId) {
      return { title: "Chính bạn", detail: "Hồ sơ của bạn" };
    }

    const map = buildMap(members);
    const childrenMap = getChildrenMap(members);
    const viewer = map.get(viewerId);
    const target = map.get(targetId);

    if (!viewer || !target) return { title: "Thành viên", detail: "" };

    const path = findPath(viewerId, targetId, map, childrenMap);
    if (!path) {
      return { title: "Họ hàng", detail: "Chưa nối nhánh trực tiếp" };
    }

    const steps = path.map((p) => p.step).join(",");
    const ord = getOrdinalLabel(target.birthOrder);

    // 1. Vợ / Chồng
    if (steps === "S") {
      return {
        title: target.gender === "M" ? "Chồng" : "Vợ",
        detail: "Bạn đời của bạn",
      };
    }

    // 2. Cha / Mẹ
    if (steps === "P_F") return { title: "Cha (Ba)", detail: "Thân sinh" };
    if (steps === "P_M") return { title: "Mẹ (Má)", detail: "Thân mẫu" };

    // 3. Con ruột
    if (steps === "C") {
      return {
        title: target.gender === "M" ? "Con trai" : "Con gái",
        detail: `Con thứ ${ord || target.birthOrder}`,
      };
    }

    // 4. Con dâu / Con rể
    if (steps === "C,S") {
      return {
        title: target.gender === "M" ? "Con rể" : "Con dâu",
        detail: "Vợ/chồng của con",
      };
    }

    // 5. Cha mẹ vợ / Cha mẹ chồng
    if (steps === "S,P_F") {
      return {
        title: viewer.gender === "M" ? "Cha vợ" : "Cha chồng",
        detail: "Bên nhà thông gia",
      };
    }
    if (steps === "S,P_M") {
      return {
        title: viewer.gender === "M" ? "Mẹ vợ" : "Mẹ chồng",
        detail: "Bên nhà thông gia",
      };
    }

    // 6. Ông Bà Nội / Ngoại
    if (steps === "P_F,P_F") return { title: "Ông Nội", detail: "Bên Nội" };
    if (steps === "P_F,P_M") return { title: "Bà Nội", detail: "Bên Nội" };
    if (steps === "P_M,P_F") return { title: "Ông Ngoại", detail: "Bên Ngoại" };
    if (steps === "P_M,P_M") return { title: "Bà Ngoại", detail: "Bên Ngoại" };

    // 7. Cháu nội / Cháu ngoại (con của con)
    if (steps === "C,C") {
      const midChild = map.get(path[0].id);
      const sideText = midChild && midChild.gender === "M" ? "Cháu nội" : "Cháu ngoại";
      return { title: sideText, detail: "Đời cháu trực hệ" };
    }

    // 8. Anh / Chị / Em ruột (P_F,C hoặc P_M,C)
    if (steps === "P_F,C" || steps === "P_M,C") {
      const older = isOlderThan(target, viewer);
      if (older) {
        return {
          title: `${target.gender === "M" ? "Anh" : "Chị"} ${ord}`.trim(),
          detail: "Anh/Chị ruột",
        };
      }
      return {
        title: `Em ${ord}`.trim(),
        detail: target.gender === "M" ? "Em trai ruột" : "Em gái ruột",
      };
    }

    // 9. Anh rể / Chị dâu / Em dâu / Em rể
    if (steps === "P_F,C,S" || steps === "P_M,C,S") {
      const sibling = map.get(path[1].id);
      const older = sibling ? isOlderThan(sibling, viewer) : false;
      if (older) {
        return {
          title: target.gender === "M" ? "Anh rể" : "Chị dâu",
          detail: "Vợ/chồng của anh chị ruột",
        };
      }
      return {
        title: target.gender === "M" ? "Em rể" : "Em dâu",
        detail: "Vợ/chồng của em ruột",
      };
    }

    // 10. Cháu (con của anh/chị/em ruột: P_*,C,C)
    if (steps === "P_F,C,C" || steps === "P_M,C,C") {
      const sibling = map.get(path[1].id);
      const sibName = sibling ? sibling.nickname || sibling.fullName : "";
      return {
        title: "Cháu",
        detail: sibName ? `Con của ${sibName}` : "Cháu ruột",
      };
    }

    // 11. Cô / Chú / Bác (bên Nội: P_F,P_*,C)
    if (steps === "P_F,P_F,C" || steps === "P_F,P_M,C") {
      const father = map.get(path[0].id);
      const olderThanFather = father ? isOlderThan(target, father) : false;
      if (target.gender === "M") {
        const prefix = olderThanFather ? "Bác" : "Chú";
        return {
          title: `${prefix} ${ord}`.trim(),
          detail: olderThanFather ? "Anh của Cha (bên Nội)" : "Em của Cha (bên Nội)",
        };
      }
      return {
        title: `Cô ${ord}`.trim(),
        detail: olderThanFather ? "Chị của Cha (bên Nội)" : "Em gái của Cha (bên Nội)",
      };
    }

    // 12. Vợ/chồng của Bác / Chú / Cô (bên Nội)
    if (steps === "P_F,P_F,C,S" || steps === "P_F,P_M,C,S") {
      const parentSibling = map.get(path[2].id);
      const father = map.get(path[0].id);
      if (parentSibling && parentSibling.gender === "M") {
        const older = father ? isOlderThan(parentSibling, father) : false;
        const pOrd = getOrdinalLabel(parentSibling.birthOrder);
        return {
          title: older ? `Bác gái ${pOrd}`.trim() : `Thím ${pOrd}`.trim(),
          detail: "Bên Nội",
        };
      }
      const pOrd = parentSibling ? getOrdinalLabel(parentSibling.birthOrder) : "";
      return {
        title: `Dượng ${pOrd}`.trim(),
        detail: "Chồng của Cô (bên Nội)",
      };
    }

    // 13. Cậu / Dì (bên Ngoại: P_M,P_*,C) -> Ví dụ "Cậu Ba"!
    if (steps === "P_M,P_F,C" || steps === "P_M,P_M,C") {
      const mother = map.get(path[0].id);
      const olderThanMother = mother ? isOlderThan(target, mother) : false;
      if (target.gender === "M") {
        return {
          title: `Cậu ${ord}`.trim(),
          detail: olderThanMother ? "Anh của Mẹ (bên Ngoại)" : "Em của Mẹ (bên Ngoại)",
        };
      }
      return {
        title: `Dì ${ord}`.trim(),
        detail: olderThanMother ? "Chị của Mẹ (bên Ngoại)" : "Em gái của Mẹ (bên Ngoại)",
      };
    }

    // 14. Vợ/chồng của Cậu / Dì (bên Ngoại)
    if (steps === "P_M,P_F,C,S" || steps === "P_M,P_M,C,S") {
      const parentSibling = map.get(path[2].id);
      const pOrd = parentSibling ? getOrdinalLabel(parentSibling.birthOrder) : "";
      if (parentSibling && parentSibling.gender === "M") {
        return {
          title: `Mợ ${pOrd}`.trim(),
          detail: "Vợ của Cậu (bên Ngoại)",
        };
      }
      return {
        title: `Dượng ${pOrd}`.trim(),
        detail: "Chồng của Dì (bên Ngoại)",
      };
    }

    // 15. Anh/Chị/Em họ (P_*,P_*,C,C)
    if (
      steps === "P_F,P_F,C,C" ||
      steps === "P_F,P_M,C,C" ||
      steps === "P_M,P_F,C,C" ||
      steps === "P_M,P_M,C,C"
    ) {
      const side = path[0].step === "P_F" ? "bên Nội" : "bên Ngoại";
      const older = isOlderThan(target, viewer);
      if (older) {
        return {
          title: `${target.gender === "M" ? "Anh" : "Chị"} họ`,
          detail: `Con Bác/Cô/Cậu/Dì (${side})`,
        };
      }
      return {
        title: "Em họ",
        detail: `Con Bác/Cô/Cậu/Dì (${side})`,
      };
    }

    // 16. Cháu gọi bằng Ông/Bà họ hoặc Chú/Bác/Cô/Cậu/Dì (đi xuống 2 đời từ anh chị em của cha mẹ)
    if (steps.endsWith(",C,C,C")) {
      return { title: "Cháu", detail: "Thế hệ cháu" };
    }

    // 17. Đi lên 3 đời (Cụ)
    if (steps.startsWith("P_F,P_F,P_") || steps.startsWith("P_M,P_M,P_")) {
      if (path.length === 3 && path.every((p) => p.step.startsWith("P_"))) {
        return {
          title: target.gender === "M" ? "Cụ Ông" : "Cụ Bà",
          detail: "Thế hệ Ông Bà Cố",
        };
      }
    }

    // Fallback theo độ sâu thế hệ
    const upCount = path.filter((p) => p.step.startsWith("P_")).length;
    const downCount = path.filter((p) => p.step === "C").length;
    const diff = upCount - downCount;

    if (diff === 2) return { title: target.gender === "M" ? "Ông" : "Bà", detail: "Họ hàng đời Ông Bà" };
    if (diff === 1) return { title: target.gender === "M" ? "Bác / Chú / Cậu" : "Cô / Dì", detail: "Bậc cha chú" };
    if (diff === 0) return { title: "Anh / Chị / Em", detail: "Cùng thế hệ" };
    if (diff <= -1) return { title: "Cháu", detail: "Thế hệ sau" };

    return { title: "Họ hàng", detail: "Thành viên gia đình" };
  }

  return {
    resolve,
    getOrdinalLabel,
  };
})();
