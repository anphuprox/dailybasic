# DailyBasic

Quản lý mục tiêu **năm → quý → tuần**, việc hằng ngày và thói quen, kèm Pomodoro, nghe nhạc theo playlist và chế độ sáng/tối. Phải đăng nhập mới vào được trang chính. Dữ liệu được lưu trên máy và đồng bộ giữa các thiết bị qua Supabase.

Bản đang chạy: https://anphuprox.github.io/dailybasic/

## Cấu trúc thư mục

```
index.html              Khung HTML: trang đăng nhập (#gate) và trang chính (#shell)
css/
  tokens.css            Biến màu: bảng màu chính, 8 màu việc/thói quen, sáng và tối
  app.css               Toàn bộ giao diện
js/
  main.js               Điểm khởi động: đăng nhập trước, rồi mới nạp app.js
  app.js                Dựng trang chính (chỉ được nạp sau khi đăng nhập)
  theme.js              Chế độ sáng/tối (nạp sớm trong <head> để không nháy màu)
  config.js             Tự sinh (từ .env hoặc GitHub Secrets) – không commit
  core/                 Nền tảng, không phụ thuộc giao diện
    dates.js            Ngày, tuần ISO, quý, định dạng ngày
    store.js            Dữ liệu, lưu localStorage, theo dõi thay đổi, gộp dữ liệu
    ui-state.js         Tab đang xem và ngày đang xem
    utils.js            uid, esc (chống chèn HTML)
  domain/               Quy tắc nghiệp vụ
    goals.js            Mục tiêu và cách tính tiến độ
    tasks.js            Việc, ưu tiên, mục tiêu bằng số
    habits.js           Thói quen, lịch lặp, chuỗi ngày
    stats.js            Thống kê ngày cho lịch kiểu GitHub
    colors.js           Gán màu cho việc/thói quen
    focus.js            Phiên Pomodoro đã xong và cài đặt thời lượng
    playlist.js         Đổi link YouTube/Spotify/SoundCloud thành trình phát nhúng
  ui/                   Giao diện
    components.js       Thành phần nhỏ: thanh tiến độ, bộ đếm, lịch ô vuông…
    sections.js         Khối lớn: danh sách mục tiêu, việc, thói quen
    views.js            4 màn hình: Hôm nay, Tuần, Quý, Năm
    actions.js          Xử lý thao tác người dùng
    editor.js           Khung chỉnh sửa (nút ✎)
    dock.js             Thanh góc dưới, mở/đóng khung Pomodoro và Nhạc
    pomodoro.js         Đồng hồ Pomodoro
    music.js            Khung phát nhạc
  auth/
    auth.js             Cổng đăng nhập, kiểm tra quyền, đăng xuất
  sync/
    sync.js             Đồng bộ Supabase và khung tài khoản
supabase/
  schema.sql            Tạo bảng và quy tắc bảo mật (chạy 1 lần trong SQL Editor)
scripts/
  gen-config.ps1        Tạo js/config.js từ .env
  serve.ps1             Chạy app trên máy tại http://localhost:5500
.github/workflows/
  deploy.yml            Tự đưa lên GitHub Pages khi push lên main
.env.example            Mẫu biến môi trường
```

Chiều phụ thuộc: `ui/` và `sync/` → `domain/` → `core/`. Thư mục dưới không import thư mục trên. `auth/auth.js` không được import `core/store.js`, vì store đọc dữ liệu ngay khi được nạp.

## Chạy trên máy

App dùng ES modules nên phải mở qua một server, không mở trực tiếp file `index.html`.

```powershell
copy .env.example .env      # rồi điền giá trị thật vào .env
powershell -ExecutionPolicy Bypass -File scripts\gen-config.ps1
powershell -ExecutionPolicy Bypass -File scripts\serve.ps1
```

Bắt buộc có `.env`. Thiếu nó thì trang dừng ở màn hình đăng nhập.

## Đưa lên web

Push lên nhánh `main` là GitHub Actions tự build và đưa lên GitHub Pages. Workflow tạo `js/config.js` từ hai repository secret:

| Secret | Giá trị |
|---|---|
| `SUPABASE_URL` | `https://<project-ref>.supabase.co` |
| `SUPABASE_PUBLISHABLE_KEY` | `sb_publishable_…` |

Mỗi bản được đặt `css/` và `js/` trong một thư mục mang mã commit, để trình duyệt không trộn file cũ trong cache với file mới.

Chỉ `index.html`, `css/` và `js/` được đưa lên web. README, `scripts/`, `supabase/` và `.env` không bao giờ nằm trên trang.

## Đăng nhập

- Trang chính chỉ được nạp sau khi Supabase xác nhận phiên đăng nhập và email nằm trong `allowed_emails`.
- Máy đã đăng nhập thì lần sau vào thẳng. Khi không kết nối được Supabase, máy đó vẫn vào được với dữ liệu đã lưu; máy chưa đăng nhập thì không.
- **Đăng xuất** (bấm nút trạng thái đồng bộ) đẩy thay đổi lên tài khoản rồi xoá dữ liệu trên máy đó.
- Quên mật khẩu: đổi trong Supabase, mục Authentication → Users.

## Tài khoản được phép đăng nhập

App không có chức năng tạo tài khoản. Chỉ email nằm trong bảng `allowed_emails` mới vào được app. Database chặn mọi email khác bằng Row Level Security, kể cả khi họ có tài khoản.

**Thêm một người dùng:**
1. Supabase → **Authentication → Users → Add user → Create new user**: nhập email và mật khẩu, tick **Auto Confirm User**.
2. Supabase → **SQL Editor**:
   ```sql
   insert into public.allowed_emails (email, note) values (lower('email@example.com'), 'ghi chú');
   ```

**Xoá quyền:** `delete from public.allowed_emails where email = lower('email@example.com');`. Nên xoá luôn người dùng đó trong Authentication → Users.

**Bắt buộc:** tắt đăng ký trong **Authentication → Sign In / Providers → Email → Allow new users to sign up**.

Danh sách email không được lưu trong repo này.

## Bảo mật

- **Không có giá trị cấu hình nào nằm trong mã nguồn.** `.env` và `js/config.js` đã được `.gitignore` bỏ qua.
- **Publishable key vẫn xem được trên trang web đang chạy**, vì trình duyệt cần nó để gọi Supabase. Mọi app web chạy hoàn toàn trên trình duyệt đều như vậy, và key này được Supabase thiết kế để công khai. Dữ liệu được bảo vệ bằng Row Level Security trong `supabase/schema.sql`: mỗi tài khoản chỉ đọc và ghi được dữ liệu của chính mình.
- **Không bao giờ** đặt secret key (`sb_secret_…`) hoặc `service_role` key vào `.env`, secrets hay code. Script và workflow sẽ từ chối nếu phát hiện.
