/**
 * Cấu hình Gia phả MQHouse
 * ---------------------------------------------------------
 * Để kết nối với Google Sheet của gia đình bạn:
 * 1. Mở Google Sheet -> File -> Share -> Publish to web
 * 2. Chọn Sheet chứa danh sách thành viên và định dạng "Comma-separated values (.csv)"
 * 3. Copy link CSV dán vào `googleSheetCsvUrl` bên dưới.
 *    (Để trống "" nếu muốn chạy bằng dữ liệu mẫu có sẵn trong `data-sample.js`)
 */
window.APP_CONFIG = {
  familyTitle: "Gia Phả Nhà Minh Quân",
  familySubtitle: "Cội Nguồn & Huyết Thống",
  googleSheetCsvUrl: "",
  // Quy ước thứ bậc miền Nam: con đầu là Hai (2), tiếp theo là Ba (3), Tư (4)...
  southernOrderOffset: true,
};
