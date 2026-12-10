# Feature Specification: Sơ đồ Gia phả Gia đình (MQHouse)

**Feature Branch**: `001-family-tree`  
**Created**: 2026-12-10  
**Status**: Approved  
**Data Mode**: Read-only từ Google Sheets (Publish CSV) + Dữ liệu mẫu fallback offline  
**Kinship Convention**: Miền Nam (Hai, Ba, Tư, Năm... Út)

## 1. Tổng quan & Mục tiêu (WHAT & WHY)
Xây dựng một ứng dụng web gọn nhẹ bằng **HTML, CSS, JavaScript thuần**, sử dụng **Google Sheets** làm nơi lưu trữ dữ liệu gia đình. Ứng dụng trực quan hóa sơ đồ gia phả dạng **Org Chart** kết hợp nền văn hóa Á Đông (họa tiết Trống đồng, Chim hạc chìm tinh tế). Mỗi thành viên có tài khoản riêng để đăng nhập, lấy chính mình làm trung tâm (entry point) và tự động nhìn thấy đúng vai vế xưng hô của tất cả mọi người trong họ hàng đối với bản thân mình.

---

## 2. Kịch bản người dùng (User Scenarios)

### Scenario 1: Đăng nhập & Entry Point cá nhân hóa
- **Hành động**: Thành viên mở web và đăng nhập bằng **Số điện thoại** (hoặc tài khoản/mật khẩu do admin cấp).
- **Kỳ vọng**:
  - Sau khi đăng nhập thành công, **entry point** sẽ mở/focus ngay vào **hồ sơ tiểu sử của chính người đó** và đánh dấu vị trí của họ trên sơ đồ gia phả.
  - Có nút chuyển nhanh để xem toàn bộ sơ đồ hoặc quay về vị trí của bản thân bất cứ lúc nào.

### Scenario 2: Xưng hô & Mối quan hệ động (Dynamic Kinship)
- **Hành động**: Người đang đăng nhập xem các thành viên khác trên sơ đồ hoặc bấm vào tiểu sử của họ.
- **Kỳ vọng**:
  - Hệ thống tự động tính toán và hiển thị **đúng vai vế xưng hô tương ứng với người đang đăng nhập** dựa trên cây huyết thống, bên Nội/Ngoại, giới tính và thứ bậc (Anh Hai, Chị Ba, Cậu Ba, Dì Tư, Chú, Bác, Cháu...).
  - *Ví dụ*: Khi **Cháu** đăng nhập và nhìn sang bạn → hiển thị vai vế **"Cậu Ba"**. Khi **Bạn** đăng nhập và nhìn sang cháu → hiển thị vai vế **"Cháu"**.

### Scenario 3: Xem sơ đồ gia phả & Chi tiết tiểu sử
- **Hành động**: Người dùng duyệt sơ đồ (kéo, zoom, lọc nhánh Nội/Ngoại, tìm kiếm) và bấm vào một thẻ thành viên.
- **Kỳ vọng**:
  - Thẻ bên ngoài hiển thị: **Ảnh đại diện**, **Họ tên**, **Năm sinh – Năm mất** (nếu có) và **nhãn vai vế tương đối** so với người đang đăng nhập.
  - Bấm vào thẻ sẽ mở Drawer/Modal hiển thị tiểu sử chi tiết, quê quán, ngày giỗ (nếu có) và mối quan hệ trực tiếp (cha mẹ, vợ/chồng, con cái).

### Scenario 4: Quản lý dữ liệu qua Google Sheets & Xuất bản
- **Hành động**: Cập nhật dữ liệu gia phả hoặc xuất sơ đồ để in ấn.
- **Kỳ vọng**:
  - Dữ liệu thành viên, quan hệ và tài khoản đăng nhập được lưu trữ tập trung trên **Google Sheets**.
  - Hỗ trợ xuất sơ đồ ra **PNG / PDF** để in ấn hoặc lưu trữ.

---

## 3. Yêu cầu chức năng (Functional Requirements)
- **FR-01**: Màn hình đăng nhập bằng SĐT / Username + Password (lưu session trên trình duyệt, có nút Đăng xuất).
- **FR-02**: Bộ tính toán quan hệ gia đình tiếng Việt (Kinship Resolver) hỗ trợ đa thế hệ, phân biệt Nội/Ngoại, thứ bậc (`birthOrder`: Hai, Ba, Tư... hoặc Cả/Út theo vùng miền) để suy ra danh xưng chính xác giữa 2 người bất kỳ trên cây.
- **FR-03**: Sơ đồ Org Chart đầy đủ 2 bên Nội – Ngoại (Ông Bà → Cha Mẹ & Cô/Chú/Bác/Cậu/Dì kèm dâu/rể → Đời con cháu), có pan/zoom, tìm kiếm, lọc nhánh.
- **FR-04**: Thẻ thành viên tối giản + Drawer/Modal tiểu sử chi tiết.
- **FR-05**: Kết nối dữ liệu với Google Sheets (có dữ liệu mẫu fallback offline để test ngay cả khi chưa gắn link Sheet).
- **FR-06**: Export sơ đồ ra PNG / PDF.

---

## 4. Định hướng thẩm mỹ & Kiến trúc
- **Tech stack**: HTML5, CSS3, Vanilla JavaScript (không cần build step phức tạp, dễ mở hoặc deploy lên GitHub Pages / Vercel / Netlify).
- **Visual**: Org Chart hiện đại, thẻ bo tròn, chữ rõ nét trên nền giấy ấm kết hợp **họa tiết SVG Trống đồng Đông Sơn & Chim Hạc** chìm tinh tế, thể hiện hào khí Á Đông.

---

## 5. Mô hình dữ liệu cốt lõi trên Google Sheets
- **Sheet `Members`**: `id`, `fullName`, `nickname` (tên gọi ở nhà / thứ bậc VD: Ba, Tư), `gender` (`M`/`F`), `birthYear`, `deathYear`, `birthOrder` (số thứ tự trong anh em: 1, 2, 3...), `fatherId`, `motherId`, `spouseIds`, `avatarUrl`, `birthPlace`, `biography`, `phone` (hoặc `username`), `password`, `role` (`admin`/`member`).
- **Quy ước thứ bậc Việt Nam**: Cần hỗ trợ cấu hình gọi theo miền (ví dụ miền Nam gọi con đầu là Hai, miền Bắc gọi là Cả/Bác) — mặc định theo ví dụ "Cậu Ba" của người dùng (kiểu miền Nam: Hai, Ba, Tư... hoặc tùy chỉnh).
