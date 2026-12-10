# Gia Phả Gia Đình — MQHouse

Ứng dụng web gọn nhẹ bằng **HTML, CSS, JavaScript thuần** hiển thị sơ đồ gia phả 2 bên **Nội – Ngoại**, kết hợp nền họa tiết **Trống đồng Đông Sơn & Chim Hạc**, hỗ trợ **đăng nhập theo số điện thoại** và **tự động tính xưng hô động** theo góc nhìn của người đang đăng nhập.

## 1. Dùng thử ngay (Dữ liệu mẫu)
Bạn chỉ cần mở file `index.html` qua một static server (ví dụ `npx serve .` hoặc Live Server trên VS Code).
Các tài khoản mẫu (mật khẩu mặc định `123456`):
- `0901000001`: **Mạc Quốc Quân (Bạn)** — khi đăng nhập sẽ thấy Bé Bo là **Cháu**.
- `0901000002`: **Lý Gia Bảo (Bé Bo - Cháu)** — khi đăng nhập sẽ thấy bạn là **Cậu Ba**.
- `0901000003`: **Nguyễn Thị Thanh (Mẹ)**.

## 2. Kết nối dữ liệu Google Sheets của gia đình bạn
1. Tạo một Google Sheet mới với **dòng đầu tiên (Header)** gồm đúng các tên cột sau:
   `id`, `fullName`, `nickname`, `gender`, `birthYear`, `deathYear`, `deathAnniversary`, `birthOrder`, `fatherId`, `motherId`, `spouseIds`, `avatarUrl`, `birthPlace`, `biography`, `phone`, `password`
2. Quy ước nhập liệu:
   - `id`: Mã duy nhất viết liền không dấu (VD: `ong_noi`, `ba_noi`, `cha`, `me`, `toi`).
   - `gender`: `M` (Nam) hoặc `F` (Nữ).
   - `birthOrder`: Số thứ tự trong anh/chị/em (`1` = Hai, `2` = Ba, `3` = Tư... theo quy ước Miền Nam).
   - `fatherId`, `motherId`: Điền `id` của Cha và Mẹ.
   - `spouseIds`: Điền `id` của vợ/chồng (nếu nhiều người cách nhau bằng dấu `;`).
   - `avatarUrl`: Link ảnh trực tiếp hoặc link chia sẻ Google Drive (công khai "Anyone with the link").
3. Trên Google Sheet: chọn **File → Share → Publish to web** → chọn tab chứa dữ liệu → chọn định dạng **Comma-separated values (.csv)** → nhấn **Publish** và copy đường link.
4. Mở file `js/config.js`, dán đường link CSV vào biến `googleSheetCsvUrl`.
