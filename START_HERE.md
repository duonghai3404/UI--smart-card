# START HERE — Cách dùng bộ tài liệu với Codex

## Bước 1 — Giải nén và kiểm tra

Mở gói bằng VS Code (File > Open Folder). Kiểm tra:

```bash
python tools/verify_pack.py
```

Không chạy `npm install` hoặc tạo dự án Flutter/NestJS ngay; đây là bộ **specification trước khi coding**.

## Bước 2 — Mở Codex tại root

Mở Codex Extension trong VS Code hoặc chạy `codex` (nếu đã cài Codex CLI) từ root thư mục. Không mở riêng `docs/reference/` vì Codex sẽ không có ngữ cảnh từ `AGENTS.md`.

## Bước 3 — Giao việc đầu tiên

Dùng prompt P00 ở `PROMPTS.md`. Yêu cầu Codex chỉ đọc, đánh giá, và tạo **bản kế hoạch đề xuất**. Không duyệt những thay đổi `AGENTS.md` hoặc quyết định an ninh mà chưa review.

## Bước 4 — Chốt quyết định bắt buộc

Mở `DECISIONS.md`. Ít nhất cần chốt: ORM, kênh APDU/PIN giữa Mobile ↔ Simulator Gateway, cách provision PIN ban đầu, tình huống simulator restart, ECDSA format và phạm vi top-up/profile encryption. Chỉ thực hiện task phụ thuộc khi trạng thái phù hợp.

## Bước 5 — Bắt đầu POC Java Card

Nên ưu tiên POC ECDSA P-256, OwnerPIN, APDU encoding và persistence. Đây là bước kiểm chứng rủi ro, **không phải thanh toán production**. Nếu hạn chế của runtime làm thay đổi giao thức thì phải update quyết định và contract trước khi mở rộng code.

## Bước 6 — Theo dõi task

Dùng một task trong `TASKS.md` cho mỗi lần Codex triển khai. Yêu cầu Codex cập nhật `PROGRESS.md` và ghi lệnh test đã chạy / test chưa chạy. Kiểm tra `git diff` trước khi commit.

## Bước 7 — Làm UI đúng theo thiết kế

Tham khảo `docs/FIGMA_REFERENCE.md`. URL Figma được người dùng cung cấp nhưng **không có frame export nằm trong gói**. Trước khi code UI pixel-accurate, cung cấp Figma design context hoặc ảnh từng frame. Không tự suy đoán token/spacing chính xác.

## Prompt ngắn cho mọi task

```text
Read AGENTS.md, TASKS.md and the relevant docs/reference/*.md.
Implement only TASK-XX after checking its prerequisites and
unresolved items in DECISIONS.md. Write tests, run checks, document
actual outputs in PROGRESS.md, and provide a concise diff summary.
If blocked by an open architecture/security decision, stop and ask.
```
