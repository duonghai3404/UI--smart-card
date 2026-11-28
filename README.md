# Smart Student Card — Codex Starter Pack

> Tài liệu chuẩn bị cho **Codex** (không phải source code chạy được). Cập nhật: 27/11/2026.

## Mục tiêu

Cho phép coding agent đọc **đặc tả gốc** của Smart Student Card, hiểu ranh giới của Flutter Student App, Next.js Admin Web, NestJS Backend, PostgreSQL và Java Card/jCardSim, rồi triển khai **theo task nhỏ có kiểm thử**.

Gói này bao gồm **11 tài liệu Word gốc** từ thư mục Drive đã chia sẻ, Markdown được chuyển đổi từ chúng, các hình ảnh trích xuất được và các chỉ dẫn/plan cho Codex. **Không bao gồm bài tập POS-lite về tối ưu lập lịch** (khác dự án).

**Chưa bao gồm:** application code, Figma frame export, API OpenAPI `.yaml` chính thức, DDL/migration chính thức hoặc kết quả kiểm thử runtime. Không được tuyên bố đây là một dự án đã chạy được.

## Khởi động nhanh

1. Giải nén gói. Mở thư mục `smart-student-card-codex` trong VS Code hoặc terminal.
2. Kiểm tra `AGENTS.md` và `DECISIONS.md`. Tài liệu gốc nằm ở `docs/reference/`, DOCX gốc ở `docs/source-docx/`.
3. Chạy `python tools/verify_pack.py` để kiểm tra số lượng tài liệu và liên kết asset.
4. Đảm bảo Codex Extension hoặc Codex CLI đã được cài đặt và đăng nhập. Nếu dùng CLI, chạy `codex` trong **thư mục này**.
5. Dán prompt **P00** trong `PROMPTS.md` để Codex lập kế hoạch và phát hiện những quyết định cần chốt. **Chưa cho phép generate application code ngay.**
6. Sau khi xác nhận `DECISIONS.md`, làm lần lượt `TASKS.md` và kiểm tra từng commit.

Prompt đầu tiên (copy vào Codex):

```text
Read AGENTS.md, README.md, docs/INDEX.md, docs/ARCHITECTURE.md,
DECISIONS.md, PLANS.md and TASKS.md. Then read the relevant
original specifications in docs/reference/.
Audit inconsistencies and missing prerequisites. Produce a concrete
phase-0 execution plan and a decision checklist with source paths.
Do not generate application code yet. Do not make architectural
choices on behalf of the owner.
```

## Cấu trúc

```text
smart-student-card-codex/
├── AGENTS.md                 # Luật hoạt động cho Codex
├── START_HERE.md             # Hướng dẫn từng bước
├── README.md
├── PLANS.md                  # Lộ trình xây dựng
├── TASKS.md                  # Backlog + acceptance criteria
├── DECISIONS.md              # ADR & vấn đề chưa chốt
├── PROMPTS.md                # Prompt sẵn dùng
├── PROGRESS.md               # Nhật ký triển khai
├── docs/
│   ├── INDEX.md
│   ├── ARCHITECTURE.md
│   ├── REQUIREMENTS_TRACEABILITY.md
│   ├── ACCEPTANCE.md
│   ├── FIGMA_REFERENCE.md
│   ├── source-manifest.json
│   ├── reference/            # 11 tài liệu đầy đủ dạng Markdown
│   ├── assets/               # Hình ảnh lấy từ tài liệu DOCX
│   └── source-docx/          # 11 tài liệu Word gốc
└── tools/
    └── verify_pack.py
```

> Lưu ý: một vài DOCX có bảng phức tạp, embedded object hoặc sơ đồ. Markdown là bản thuận tiện cho LLM, **DOCX gốc là nơi đối chiếu cuối cùng** khi có khác biệt về hình hoặc bảng. Kiểm tra `docs/source-manifest.json` để truy vết tài liệu Drive.

## Nguyên tắc làm việc

- Luôn đọc `AGENTS.md` trước khi sửa file.
- Ưu tiên tính đúng đắn nghiệp vụ, giao dịch tài chính và bảo mật; không tối ưu tiến độ bằng cách giả lập chữ ký/PIN ở production code.
- Bất kỳ quyết định chưa chốt nào phải được ghi vào `DECISIONS.md`; không tự kết luận khi có mâu thuẫn.
- Một task = một phạm vi rõ + tiêu chí chấp nhận + test + review + commit.
- Giao diện **Sinh viên = Flutter Mobile**, **Admin/Operator = Next.js Web**.
- Smart Card **ký giao dịch**, Backend **quyết định và ghi sổ thanh toán**; Simulator không được cập nhật nghiệp vụ.

## Nguồn tài liệu

Thư mục đã chia sẻ: https://drive.google.com/drive/folders/1USNb0v_Ti5AF3p47WvSO_JaXrT_x1vtA

Nguồn liên kết của từng file có trong `docs/INDEX.md`. Các tài liệu được sao chép và chuyển đổi vào gói tại thời điểm tạo; nếu nguồn Drive thay đổi sau đó thì cần đồng bộ lại.
