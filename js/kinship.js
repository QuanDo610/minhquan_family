/**
 * Bộ giải thuật tính toán xưng hô động tiếng Việt (Chuẩn vai vế Miền Nam - Tổng quát đa thế hệ)
 * Hỗ trợ:
 * - Trực hệ lên/xuống nhiều đời (Cao - Tằng - Tổ - Sơ - Cố - Ông Bà - Cha Mẹ - Con - Cháu - Chắt - Chút/Chít)
 * - Bên Nội (Bác/Chú/Cô/Thím/Dượng) & Bên Ngoại (Cậu/Dì/Mợ/Dượng)
 * - Anh/chị/em họ tính theo VAI VẾ nhánh cha mẹ (không tính theo tuổi hai đứa con)
 * - Bậc Ông/Bà họ, Cô/Chú/Cậu/Dì họ, Anh/chị/em họ nhiều đời
 * - Dâu/Rể ("Nhập gia tùy tục": gọi họ hàng bên vợ/chồng theo vai vế của vợ/chồng)
 * - Thông gia (cha mẹ của con dâu / con rể)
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

  function getOrdinalLabel(memberOrOrder) {
    if (typeof memberOrOrder === "object" && memberOrOrder !== null) {
      const nick = (memberOrOrder.nickname || "").toLowerCase();
      if (nick.includes("út") && !nick.includes("con")) {
        return "Út";
      }
      const ord = memberOrOrder.birthOrder;
      if (!ord || ord < 1) return "";
      return SOUTHERN_ORDINALS[ord] || `thứ ${ord + 1}`;
    }
    if (!memberOrOrder || memberOrOrder < 1) return "";
    return SOUTHERN_ORDINALS[memberOrOrder] || `thứ ${memberOrOrder + 1}`;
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
    if (!a || !b) return false;
    if (a.birthOrder && b.birthOrder && a.birthOrder !== b.birthOrder) {
      return a.birthOrder < b.birthOrder;
    }
    if (a.birthYear && b.birthYear && a.birthYear !== b.birthYear) {
      return a.birthYear < b.birthYear;
    }
    return false;
  }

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

      [...(node.spouseIds || []), ...(node.formerSpouseIds || [])].forEach((spId) => {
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
   * Giải mã chuỗi bước huyết thống thuần (U bước lên P_*, D bước xuống C, tùy chọn S ở cuối)
   */
  function resolveBloodline(baseViewer, path, map) {
    if (path.length === 0) {
      return { title: "Chính bạn", detail: "Hồ sơ của bạn" };
    }

    // Tách bước S ở cuối (nếu có)
    const endsWithSpouse = path[path.length - 1].step === "S";
    const corePath = endsWithSpouse ? path.slice(0, -1) : path;

    if (corePath.length === 0 && endsWithSpouse) {
      const sp = map.get(path[0].id);
      return {
        title: sp.gender === "M" ? "Chồng" : "Vợ",
        detail: "Bạn đời của bạn",
      };
    }

    // Kiểm tra dạng chuẩn: toàn P_* ở đầu, sau đó toàn C
    let upCount = 0;
    while (upCount < corePath.length && corePath[upCount].step.startsWith("P_")) {
      upCount++;
    }
    let downCount = 0;
    while (
      upCount + downCount < corePath.length &&
      corePath[upCount + downCount].step === "C"
    ) {
      downCount++;
    }

    const isPureBloodTree = upCount + downCount === corePath.length;
    const target = map.get(path[path.length - 1].id);
    const bloodTarget = map.get(corePath[corePath.length - 1].id);
    const ord = getOrdinalLabel(bloodTarget);

    if (!isPureBloodTree) {
      // Trường hợp đặc biệt: Thông gia (C -> S -> P_*)
      if (
        path.length === 3 &&
        path[0].step === "C" &&
        path[1].step === "S" &&
        path[2].step.startsWith("P_")
      ) {
        return {
          title: target.gender === "M" ? "Ông thông gia" : "Bà thông gia",
          detail: "Cha/mẹ của con dâu/rể",
        };
      }
      return { title: "Họ hàng (nhánh hôn nhân)", detail: "Liên kết qua hôn nhân" };
    }

    const sideIsPaternal = corePath[0].step === "P_F";
    const sideLabel = sideIsPaternal ? "bên Nội" : "bên Ngoại";

    // A. TRỰC HỆ ĐI LÊN (D = 0)
    if (downCount === 0 && !endsWithSpouse) {
      if (upCount === 1) {
        return sideIsPaternal
          ? { title: "Cha (Ba)", detail: "Thân sinh" }
          : { title: "Mẹ (Má)", detail: "Thân mẫu" };
      }
      if (upCount === 2) {
        return {
          title: `${bloodTarget.gender === "M" ? "Ông" : "Bà"} ${sideIsPaternal ? "Nội" : "Ngoại"}`,
          detail: sideIsPaternal ? "Bên Nội" : "Bên Ngoại",
        };
      }
      if (upCount === 3) {
        return {
          title: `${bloodTarget.gender === "M" ? "Ông Cố" : "Bà Cố"} ${sideIsPaternal ? "Nội" : "Ngoại"}`,
          detail: `Tổ tiên đời 3 (${sideLabel})`,
        };
      }
      if (upCount === 4) {
        return {
          title: `${bloodTarget.gender === "M" ? "Ông Sơ" : "Bà Sơ"}`,
          detail: `Tổ tiên đời 4 (${sideLabel})`,
        };
      }
      return {
        title: `${bloodTarget.gender === "M" ? "Cụ Ông" : "Cụ Bà"} (đời ${upCount})`,
        detail: `Tổ tiên (${sideLabel})`,
      };
    }

    // B. TRỰC HỆ ĐI XUỐNG (U = 0)
    if (upCount === 0) {
      if (downCount === 1) {
        if (endsWithSpouse) {
          return {
            title: target.gender === "M" ? "Con rể" : "Con dâu",
            detail: "Vợ/chồng của con",
          };
        }
        return {
          title: bloodTarget.gender === "M" ? "Con trai" : "Con gái",
          detail: `Con thứ ${ord || bloodTarget.birthOrder}`,
        };
      }
      if (downCount === 2) {
        if (endsWithSpouse) {
          return {
            title: target.gender === "M" ? "Cháu rể" : "Cháu dâu",
            detail: "Vợ/chồng của cháu",
          };
        }
        const midChild = map.get(corePath[0].id);
        return {
          title: midChild && midChild.gender === "M" ? "Cháu nội" : "Cháu ngoại",
          detail: "Đời cháu trực hệ",
        };
      }
      if (downCount === 3) {
        return {
          title: endsWithSpouse
            ? target.gender === "M"
              ? "Chắt rể"
              : "Chắt dâu"
            : bloodTarget.gender === "M"
            ? "Chắt trai"
            : "Chắt gái",
          detail: "Đời chắt (đời thứ 3)",
        };
      }
      return {
        title: "Chút / Chít",
        detail: `Hậu duệ đời thứ ${downCount}`,
      };
    }

    // C. NHÁNH ANH/CHỊ/EM RUỘT (U = 1, D >= 1)
    if (upCount === 1) {
      if (downCount === 1) {
        const older = isOlderThan(bloodTarget, baseViewer);
        if (endsWithSpouse) {
          return {
            title: older
              ? target.gender === "M"
                ? "Anh rể"
                : "Chị dâu"
              : target.gender === "M"
              ? "Em rể"
              : "Em dâu",
            detail: older ? "Vợ/chồng của anh chị ruột" : "Vợ/chồng của em ruột",
          };
        }
        if (older) {
          return {
            title: `${bloodTarget.gender === "M" ? "Anh" : "Chị"} ${ord}`.trim(),
            detail: "Anh/Chị ruột",
          };
        }
        return {
          title: `Em ${ord}`.trim(),
          detail: bloodTarget.gender === "M" ? "Em trai ruột" : "Em gái ruột",
        };
      }
      if (downCount === 2) {
        const sibling = map.get(corePath[1].id);
        const sibName = sibling ? sibling.nickname || sibling.fullName : "";
        if (endsWithSpouse) {
          return {
            title: target.gender === "M" ? "Cháu rể" : "Cháu dâu",
            detail: sibName ? `Vợ/chồng con của ${sibName}` : "Cháu dâu/rể",
          };
        }
        return {
          title: bloodTarget.gender === "M" ? "Cháu trai" : "Cháu gái",
          detail: sibName ? `Con của ${sibName}` : "Cháu ruột",
        };
      }
      if (downCount === 3) {
        return {
          title: bloodTarget.gender === "M" ? "Chắt trai" : "Chắt gái",
          detail: "Con của cháu ruột",
        };
      }
      return { title: "Chút / Chít", detail: "Hậu duệ nhánh anh chị em" };
    }

    // D. NHÁNH BÁC/CHÚ/CÔ/CẬU/DÌ & ANH CHỊ EM HỌ (U = 2, D >= 1)
    if (upCount === 2) {
      const myParent = map.get(corePath[0].id);
      const parentSibling = map.get(corePath[2].id);
      const pOrd = getOrdinalLabel(parentSibling);
      const olderBranch = isOlderThan(parentSibling, myParent);

      if (downCount === 1) {
        if (sideIsPaternal) {
          if (endsWithSpouse) {
            if (parentSibling.gender === "M") {
              return {
                title: olderBranch ? `Bác gái ${pOrd}`.trim() : `Thím ${pOrd}`.trim(),
                detail: "Bên Nội",
              };
            }
            return { title: `Dượng ${pOrd}`.trim(), detail: "Chồng của Cô (bên Nội)" };
          }
          if (bloodTarget.gender === "M") {
            return {
              title: `${olderBranch ? "Bác" : "Chú"} ${ord}`.trim(),
              detail: olderBranch ? "Anh của Cha (bên Nội)" : "Em của Cha (bên Nội)",
            };
          }
          return {
            title: `Cô ${ord}`.trim(),
            detail: olderBranch
              ? "Chị của Cha · Gọi thân quen: Mẹ"
              : "Em gái của Cha · Gọi thân quen: Mẹ",
          };
        } else {
          if (endsWithSpouse) {
            if (parentSibling.gender === "M") {
              return { title: `Mợ ${pOrd}`.trim(), detail: "Vợ của Cậu (bên Ngoại)" };
            }
            return { title: `Dượng ${pOrd}`.trim(), detail: "Chồng của Dì (bên Ngoại)" };
          }
          if (bloodTarget.gender === "M") {
            return {
              title: `Cậu ${ord}`.trim(),
              detail: olderBranch ? "Anh của Mẹ (bên Ngoại)" : "Em của Mẹ (bên Ngoại)",
            };
          }
          return {
            title: `Dì ${ord}`.trim(),
            detail: olderBranch ? "Chị của Mẹ (bên Ngoại)" : "Em gái của Mẹ (bên Ngoại)",
          };
        }
      }

      if (downCount === 2) {
        // Anh/chị/em họ: tính theo VAI VẾ nhánh Cha/Mẹ
        if (endsWithSpouse) {
          return {
            title: olderBranch
              ? target.gender === "M"
                ? "Anh rể họ"
                : "Chị dâu họ"
              : target.gender === "M"
              ? "Em rể họ"
              : "Em dâu họ",
            detail: `Vợ/chồng anh chị em họ (${sideLabel})`,
          };
        }
        if (olderBranch) {
          return {
            title: `${bloodTarget.gender === "M" ? "Anh" : "Chị"} họ`,
            detail: `Con của anh/chị của ${sideIsPaternal ? "Cha" : "Mẹ"} (${sideLabel})`,
          };
        }
        return {
          title: "Em họ",
          detail: `Con của em của ${sideIsPaternal ? "Cha" : "Mẹ"} (${sideLabel})`,
        };
      }

      if (downCount === 3) {
        return {
          title: endsWithSpouse
            ? target.gender === "M"
              ? "Cháu rể"
              : "Cháu dâu"
            : bloodTarget.gender === "M"
            ? "Cháu trai"
            : "Cháu gái",
          detail: `Con của anh/chị/em họ (${sideLabel})`,
        };
      }

      return { title: "Chắt", detail: `Thế hệ chắt (${sideLabel})` };
    }

    // E. BẬC CAO HƠN (U >= 3, D >= 1) — Ông/Bà họ, Cụ họ, Cô/Chú/Cậu/Dì họ...
    const diff = upCount - downCount;
    const ancestorOfViewer = map.get(corePath[upCount - 2].id);
    const ancestorOfTarget = map.get(corePath[upCount].id);
    const higherBranch = isOlderThan(ancestorOfTarget, ancestorOfViewer);

    if (diff === 2) {
      return {
        title: `${target.gender === "M" ? "Ông" : "Bà"} ${ord}`.trim(),
        detail: endsWithSpouse
          ? `Vợ/chồng của Ông/Bà họ (${sideLabel})`
          : `Anh/chị/em của Ông/Bà (${sideLabel})`,
      };
    }
    if (diff >= 3) {
      return {
        title: `${target.gender === "M" ? "Ông Cố" : "Bà Cố"} ${ord}`.trim(),
        detail: `Bậc Cố họ (${sideLabel})`,
      };
    }
    if (diff === 1) {
      const prefix = sideIsPaternal
        ? target.gender === "M"
          ? higherBranch
            ? "Bác"
            : "Chú"
          : "Cô"
        : target.gender === "M"
        ? "Cậu"
        : "Dì";
      return {
        title: `${prefix} ${ord} (họ)`.trim(),
        detail: `Bậc cha chú họ (${sideLabel})`,
      };
    }
    if (diff === 0) {
      return {
        title: higherBranch
          ? `${target.gender === "M" ? "Anh" : "Chị"} họ`
          : "Em họ",
        detail: `Cùng thế hệ (${sideLabel})`,
      };
    }
    if (diff === -1) {
      return {
        title: endsWithSpouse
          ? target.gender === "M"
            ? "Cháu rể"
            : "Cháu dâu"
          : target.gender === "M"
          ? "Cháu trai"
          : "Cháu gái",
        detail: "Thế hệ cháu",
      };
    }
    if (diff === -2) {
      return {
        title: target.gender === "M" ? "Chắt trai" : "Chắt gái",
        detail: "Thế hệ chắt",
      };
    }
    return { title: "Chút / Chít", detail: "Thế hệ sau" };
  }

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

    // "Nhập gia tùy tục": Nếu viewer đi qua vợ/chồng ở bước đầu tiên để tới họ hàng bên vợ/chồng
    if (path.length >= 2 && path[0].step === "S") {
      const spouse = map.get(path[0].id);
      const restPath = path.slice(1);
      const spouseView = resolveBloodline(spouse, restPath, map);

      // Một số điều chỉnh tự nhiên khi gọi bên nhà vợ/chồng
      if (restPath.length === 1 && restPath[0].step.startsWith("P_")) {
        const suffix = viewer.gender === "M" ? "vợ" : "chồng";
        return {
          title: restPath[0].step === "P_F" ? `Cha ${suffix}` : `Mẹ ${suffix}`,
          detail: "Bên nhà vợ/chồng",
        };
      }
      if (
        restPath.length === 2 &&
        restPath[0].step.startsWith("P_") &&
        restPath[1].step === "C"
      ) {
        const suffix = viewer.gender === "M" ? "vợ" : "chồng";
        const isOlder = isOlderThan(target, spouse);
        return {
          title: isOlder
            ? `${target.gender === "M" ? "Anh" : "Chị"} ${suffix}`
            : `Em ${suffix}`,
          detail: `Gọi theo ${spouse.nickname || spouse.fullName}`,
        };
      }

      return {
        title: spouseView.title,
        detail: `Bên ${viewer.gender === "M" ? "vợ" : "chồng"} · ${spouseView.detail}`,
      };
    }

    return resolveBloodline(viewer, path, map);
  }

  return {
    resolve,
    getOrdinalLabel,
  };
})();
