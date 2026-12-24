# Sổ Chi Tiêu

Sổ thu chi cá nhân cho người Việt, chạy ngay trên trình duyệt. Không tài khoản, không máy chủ, không thư viện ngoài. Dữ liệu nằm trên máy bạn.

## Tính năng

- **Ghi nhanh:** gõ `cà phê 35k`, `tiền điện 1tr2 5/12`, `bán hàng 450k momo`. App tự nhận số tiền, danh mục, ngày và ví.
- **Hôm nay còn tiêu được bao nhiêu:** chia phần ngân sách còn lại cho số ngày còn lại, không tính khoản cố định như tiền nhà.
- **Ngân sách** theo danh mục, báo khi sắp hết hoặc vượt.
- **Nhiều ví**, chuyển tiền giữa các ví không bị tính là chi tiêu.
- **Khoản định kỳ:** tới ngày thì nhắc, bấm một nút để ghi.
- **Mục tiêu tiết kiệm:** tính số cần góp mỗi tháng.
- **Báo cáo** 6 tháng, so với cùng số ngày của tháng trước.
- Sao lưu và khôi phục JSON, xuất CSV mở bằng Excel.
- Nền sáng, tối, ẩn số tiền, cài lên màn hình chính, dùng được khi mất mạng.

## Đưa lên GitHub Pages

1. Tạo repo mới trên GitHub, ví dụ `so-chi-tieu`. Gói miễn phí cần repo **Public**.
2. Chọn **Add file > Upload files**, kéo toàn bộ nội dung thư mục này vào, rồi **Commit changes**. `index.html` phải nằm ngay ngoài cùng.
3. Vào **Settings > Pages**, phần Source chọn **Deploy from a branch**, chọn `main` và `/ (root)`, bấm **Save**.
4. Chờ vài phút rồi mở `https://<tên-tài-khoản>.github.io/so-chi-tieu/`.

Chạy thử trên máy: mở thẳng `index.html`.

## Dữ liệu và riêng tư

- Repo chỉ chứa mã. Khoản thu chi lưu trong `localStorage` của trình duyệt và không được gửi đi đâu. Thẻ Content-Security-Policy trong `index.html` chặn mã của app kết nối ra mạng.
- Mỗi trình duyệt là một sổ riêng, chưa tự đồng bộ giữa máy tính và điện thoại. Chuyển máy bằng file sao lưu.
- Xóa dữ liệu duyệt web là mất sổ. Safari có thể tự xóa nếu lâu không mở, nên trên iPhone hãy thêm app vào màn hình chính và sao lưu đều.
- Dữ liệu và file sao lưu không được mã hóa. **Đừng tải file sao lưu lên repo.** `.gitignore` đã chặn sẵn khi dùng git, nhưng không chặn được khi kéo thả trên web.
- Các trang khác trên cùng `<tên-tài-khoản>.github.io` dùng chung vùng nhớ, nên chỉ đăng ở đó những trang bạn tin.

## Cấu trúc

```
index.html              khung trang
css/style.css           màu, chữ, bố cục
js/core.js              phép tính, không đụng giao diện
js/app.js               giao diện và lưu trữ
sw.js                   dùng khi mất mạng
tests/core.test.js      kiểm tra phép tính
```

Chạy kiểm tra (cần Node 18 trở lên): `node --test`

## Dự định

- [ ] Nhập sao kê CSV của ngân hàng
- [ ] Sổ nợ và cho vay
- [ ] Đồng bộ nhiều máy, có mã hóa
- [ ] Báo cáo lãi lỗ bán hàng
- [ ] Chụp hóa đơn

## Giấy phép

MIT. Phông chữ Be Vietnam Pro theo giấy phép SIL OFL, xem `fonts/OFL.txt`.
