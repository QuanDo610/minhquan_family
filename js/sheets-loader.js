/**
 * Bộ đọc và phân tích Google Sheets CSV
 */
window.SheetsLoader = (function () {
  /**
   * Parse CSV chuẩn RFC 4180 (hỗ trợ dấu phẩy và xuống dòng trong ngoặc kép)
   */
  function parseCSV(csvText) {
    const rows = [];
    let currentRow = [];
    let currentVal = "";
    let inQuotes = false;

    for (let i = 0; i < csvText.length; i++) {
      const char = csvText[i];
      const nextChar = csvText[i + 1];

      if (inQuotes) {
        if (char === '"' && nextChar === '"') {
          currentVal += '"';
          i++;
        } else if (char === '"') {
          inQuotes = false;
        } else {
          currentVal += char;
        }
      } else {
        if (char === '"') {
          inQuotes = true;
        } else if (char === ",") {
          currentRow.push(currentVal.trim());
          currentVal = "";
        } else if (char === "\r" && nextChar === "\n") {
          currentRow.push(currentVal.trim());
          rows.push(currentRow);
          currentRow = [];
          currentVal = "";
          i++;
        } else if (char === "\n" || char === "\r") {
          currentRow.push(currentVal.trim());
          rows.push(currentRow);
          currentRow = [];
          currentVal = "";
        } else {
          currentVal += char;
        }
      }
    }

    if (currentVal.length > 0 || currentRow.length > 0) {
      currentRow.push(currentVal.trim());
      rows.push(currentRow);
    }

    return rows.filter((row) => row.some((cell) => cell !== ""));
  }

  /**
   * Chuyển đổi link Google Drive dạng /file/d/ID/view thành link ảnh trực tiếp
   */
  function normalizeAvatarUrl(url) {
    if (!url) return "";
    const driveMatch = url.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
    if (driveMatch && driveMatch[1]) {
      return `https://lh3.googleusercontent.com/d/${driveMatch[1]}=w400`;
    }
    const openMatch = url.match(/drive\.google\.com\/open\?id=([a-zA-Z0-9_-]+)/);
    if (openMatch && openMatch[1]) {
      return `https://lh3.googleusercontent.com/d/${openMatch[1]}=w400`;
    }
    return url;
  }

  function normalizeGender(val) {
    const v = (val || "").toString().trim().toLowerCase();
    if (v === "f" || v === "nữ" || v === "nu" || v === "female") return "F";
    return "M";
  }

  function rowsToMembers(rows) {
    if (rows.length < 2) return [];
    const headers = rows[0].map((h) => h.trim());
    const members = [];

    for (let i = 1; i < rows.length; i++) {
      const row = rows[i];
      const obj = {};
      headers.forEach((h, idx) => {
        obj[h] = row[idx] !== undefined ? row[idx] : "";
      });

      if (!obj.id || !obj.fullName) continue;

      members.push({
        id: obj.id.trim(),
        fullName: obj.fullName.trim(),
        nickname: (obj.nickname || "").trim(),
        gender: normalizeGender(obj.gender),
        birthDate: (obj.birthDate || "").trim(),
        birthYear: obj.birthYear ? parseInt(obj.birthYear, 10) || null : null,
        deathYear: obj.deathYear ? parseInt(obj.deathYear, 10) || null : null,
        deathAnniversary: (obj.deathAnniversary || "").trim(),
        birthOrder: obj.birthOrder ? parseInt(obj.birthOrder, 10) || 1 : 1,
        fatherId: (obj.fatherId || "").trim() || null,
        motherId: (obj.motherId || "").trim() || null,
        spouseIds: obj.spouseIds
          ? obj.spouseIds
              .split(/[;|,]/)
              .map((s) => s.trim())
              .filter(Boolean)
          : [],
        avatarUrl: normalizeAvatarUrl((obj.avatarUrl || "").trim()),
        birthPlace: (obj.birthPlace || "").trim(),
        biography: (obj.biography || "").trim(),
        phone: (obj.phone || "").trim(),
        password: (obj.password || "").trim(),
      });
    }

    return members;
  }

  async function loadMembers() {
    const url = window.APP_CONFIG && window.APP_CONFIG.googleSheetCsvUrl;
    if (!url) {
      return {
        source: "sample",
        members: window.SAMPLE_MEMBERS || [],
      };
    }

    try {
      const response = await fetch(url, { cache: "no-store" });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const csvText = await response.text();
      const rows = parseCSV(csvText);
      const members = rowsToMembers(rows);
      if (members.length === 0) {
        throw new Error("Không tìm thấy dữ liệu thành viên hợp lệ trong Sheet.");
      }
      return {
        source: "google_sheet",
        members,
      };
    } catch (err) {
      console.warn("Không thể tải Google Sheet CSV, chuyển sang dữ liệu mẫu:", err);
      return {
        source: "sample_fallback",
        error: err.message,
        members: window.SAMPLE_MEMBERS || [],
      };
    }
  }

  return {
    loadMembers,
    parseCSV,
    rowsToMembers,
  };
})();
