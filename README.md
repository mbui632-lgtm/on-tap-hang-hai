# Ôn Tập Hàng Hải HK1 · 2026–2027 (Standalone Web App)

Web ôn thi độc lập cho **7 học phần ĐH Hàng Hải Việt Nam (HK1 2026–2027)** + **Mini Game Hải Vương Đấu Trí** (TTLL 94/94 & Địa văn 64/64).

## Cấu trúc thư mục
- `index.html` — Trang chính gồm đầy đủ 7 học phần, lịch thi, sơ đồ tư duy, flashcards, thi thử Azota, máy tính Mức 3, và tab Mini Game.
- `game.html` — Trang riêng chỉ gồm **Mini Game Hải Vương Đấu Trí** (1 mình vs Bot · 2 người cùng máy · 2–4 người chuyền tay Gold Quest · WiFi LAN).
- `lbt_imgs/` — 21 hình ảnh đề La bàn từ.
- `manifest.webmanifest`, `sw.js`, `icon.svg` — Cấu hình **PWA Offline** (cài ra màn hình chính điện thoại/máy tính, dùng không cần mạng).
- `netlify.toml`, `.nojekyll` — Cấu hình deploy sẵn cho Netlify / GitHub Pages.

## Cách đưa lên web riêng (miễn phí, có link vĩnh viễn)
### Cách 1: Netlify Drop (nhanh nhất — 10 giây)
1. Mở https://app.netlify.com/drop (đăng nhập miễn phí).
2. Kéo thả toàn bộ thư mục `on_tap_hang_hai_webapp` (hoặc file `On_Tap_Hang_Hai_Full_WebApp.zip`) vào.
3. Nhận ngay link `https://...netlify.app` (mở trang game riêng tại `/game.html`).

### Cách 2: GitHub Pages
1. Tạo 1 repository mới trên GitHub và upload toàn bộ file trong thư mục này.
2. Vào **Settings → Pages → Build and deployment → Source: Deploy from a branch (`main` / root)**.
3. Chờ ~30 giây là có link `https://<ten-ban>.github.io/<ten-repo>/`.

## Cài thành app trên điện thoại
- **iPhone (Safari):** mở link → bấm nút **Chia sẻ** → **Thêm vào MH chính**.
- **Android (Chrome):** mở link → bấm menu **⋮** → **Cài đặt ứng dụng / Thêm vào màn hình chính**.

## Chạy thử trên máy tính
Mở trực tiếp `index.html` (hoặc `game.html`) bằng Chrome/Edge.
