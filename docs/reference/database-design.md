> **Nguồn gốc:** [Database design.docx](https://docs.google.com/document/d/1DzxPdKeQhKDnzuM3kJ0SvbVIBduZmKMs/edit)  
> **Loại:** Nội dung tự động chuyển từ `.docx` sang Markdown; bản gốc tại `../source-docx/`.  
> **Lưu ý:** Có thể cần đối chiếu bản gốc đối với bảng phức tạp, hình vẽ và định dạng đặc biệt.

SMART STUDENT CARD

DATABASE DESIGN DOCUMENT — VERSION 1.0

**Project:** Smart Student Card  
**Database:** PostgreSQL  
**Backend:** NestJS + TypeScript  
**Architecture:** Modular Monolith + Smart Card Simulator Service  
**Version:** 1.0  
**Status:** Initial Design

1\. Tổng quan

1.1. Mục tiêu

Tài liệu này định nghĩa cấu trúc cơ sở dữ liệu cho hệ thống Smart Student Card, bao gồm:

- Quản lý tài khoản và phân quyền.

- Quản lý hồ sơ sinh viên.

- Quản lý vòng đời thẻ thông minh.

- Lưu trữ public key và thông tin xác thực thẻ.

- Quản lý ví và sổ cái giao dịch.

- Quản lý thanh toán và chữ ký giao dịch.

- Quản lý challenge chống replay attack.

- Lưu trữ audit log và security events.

- Hỗ trợ mở rộng NTAG/NDEF.

PostgreSQL là nguồn dữ liệu nghiệp vụ chính (source of truth). Java Card Applet chịu trách nhiệm giữ private key và thực hiện các thao tác xác thực trên thẻ.

1.2. Nguyên tắc thiết kế

| **Nguyên tắc**     | **Quy định**                                  |
|--------------------|-----------------------------------------------|
| Primary key        | UUID                                          |
| Naming convention  | snake_case                                    |
| Table name         | Số nhiều, chữ thường                          |
| Timestamp          | TIMESTAMPTZ                                   |
| Currency           | BIGINT, đơn vị VNĐ                            |
| Boolean            | BOOLEAN                                       |
| JSON               | JSONB, chỉ dùng khi dữ liệu thực sự linh hoạt |
| Soft delete        | Chỉ áp dụng cho dữ liệu phù hợp               |
| Financial records  | Không hard-delete                             |
| Password           | Lưu password hash, không lưu plaintext        |
| Card private key   | Không lưu trong PostgreSQL                    |
| Database migration | Quản lý bằng migration versioning             |

1.3. Phạm vi dữ liệu

Database chia thành 7 nhóm:

> 1\. Identity & Access Management.
>
> 2\. Student Management.
>
> 3\. Card Management.
>
> 4\. Wallet & Ledger.
>
> 5\. Payment & Signature.
>
> 6\. NFC/NDEF.
>
> 7\. Audit & Security.

2\. Database Architecture

2.1. Sơ đồ quan hệ tổng thể

<img src="../assets/database-design/media/153720e3c6352bdc573d138fcf563c27a6fa4de2.png" style="width:6.5in;height:2.1875in" />

Lưu ý: đây là ERD mức logic. Một số quan hệ sẽ được mở rộng bằng foreign key và unique constraint ở phần chi tiết.

3\. Identity & Access Management

Nhóm này chịu trách nhiệm xác thực người dùng và phân quyền.

3.1. users

Lưu tài khoản đăng nhập của toàn hệ thống.

| **Column**        | **Type**     | **Constraint**   | **Description**          |
|-------------------|--------------|------------------|--------------------------|
| id                | UUID         | PK               | ID tài khoản             |
| email             | VARCHAR(255) | UNIQUE, NOT NULL | Email đăng nhập          |
| password_hash     | VARCHAR(255) | NOT NULL         | Password hash            |
| full_name         | VARCHAR(150) | NOT NULL         | Họ tên                   |
| phone             | VARCHAR(20)  | NULL             | Số điện thoại            |
| status            | VARCHAR(20)  | NOT NULL         | ACTIVE, INACTIVE, LOCKED |
| email_verified_at | TIMESTAMPTZ  | NULL             | Thời điểm xác minh email |
| last_login_at     | TIMESTAMPTZ  | NULL             | Đăng nhập gần nhất       |
| created_at        | TIMESTAMPTZ  | NOT NULL         | Ngày tạo                 |
| updated_at        | TIMESTAMPTZ  | NOT NULL         | Ngày cập nhật            |

Quy tắc:

- Email phải unique, nên chuẩn hóa chữ thường trước khi lưu.

- Không lưu password gốc.

- Admin và Student cùng sử dụng bảng users.

- Tài khoản bị khóa không được đăng nhập.

3.2. roles

| **Column**  | **Type**     | **Constraint**   | **Description** |
|-------------|--------------|------------------|-----------------|
| id          | UUID         | PK               | Role ID         |
| code        | VARCHAR(50)  | UNIQUE, NOT NULL | ADMIN, STUDENT  |
| name        | VARCHAR(100) | NOT NULL         | Tên role        |
| description | TEXT         | NULL             | Mô tả           |
| created_at  | TIMESTAMPTZ  | NOT NULL         | Ngày tạo        |

MVP sử dụng:

- ADMIN

- STUDENT

Có thể mở rộng SUPER_ADMIN, CARD_OPERATOR hoặc AUDITOR.

3.3. permissions

| **Column**  | **Type**     | **Constraint**   | **Description** |
|-------------|--------------|------------------|-----------------|
| id          | UUID         | PK               | Permission ID   |
| code        | VARCHAR(100) | UNIQUE, NOT NULL | Mã quyền        |
| description | TEXT         | NULL             | Mô tả           |

Ví dụ:

- student.read

- student.create

- student.update

- card.issue

- card.block

- wallet.read

- payment.create

- payment.refund

3.4. user_roles

| **Column**  | **Type**    | **Constraint**    |
|-------------|-------------|-------------------|
| user_id     | UUID        | PK, FK → users.id |
| role_id     | UUID        | PK, FK → roles.id |
| assigned_at | TIMESTAMPTZ | NOT NULL          |

Composite primary key: (user_id, role_id).

3.5. role_permissions

| **Column**    | **Type** | **Constraint**          |
|---------------|----------|-------------------------|
| role_id       | UUID     | PK, FK → roles.id       |
| permission_id | UUID     | PK, FK → permissions.id |

Composite primary key: (role_id, permission_id).

3.6. refresh_tokens

Lưu refresh token phục vụ phiên đăng nhập.

| **Column**  | **Type**     | **Constraint**   |
|-------------|--------------|------------------|
| id          | UUID         | PK               |
| user_id     | UUID         | FK → users.id    |
| token_hash  | VARCHAR(255) | UNIQUE, NOT NULL |
| expires_at  | TIMESTAMPTZ  | NOT NULL         |
| revoked_at  | TIMESTAMPTZ  | NULL             |
| created_at  | TIMESTAMPTZ  | NOT NULL         |
| device_info | JSONB        | NULL             |
| ip_address  | INET         | NULL             |

Không lưu refresh token dạng plaintext. Khi logout hoặc phát hiện rủi ro, Backend có thể revoke token.

4\. Student Management

4.1. students

Lưu hồ sơ sinh viên.

| **Column**    | **Type**     | **Constraint**        | **Description**              |
|---------------|--------------|-----------------------|------------------------------|
| id            | UUID         | PK                    | Student ID                   |
| user_id       | UUID         | UNIQUE, FK → users.id | Tài khoản                    |
| student_code  | VARCHAR(30)  | UNIQUE, NOT NULL      | Mã sinh viên                 |
| faculty       | VARCHAR(150) | NULL                  | Khoa                         |
| major         | VARCHAR(150) | NULL                  | Ngành                        |
| class_name    | VARCHAR(100) | NULL                  | Lớp                          |
| academic_year | VARCHAR(20)  | NULL                  | Khóa học                     |
| date_of_birth | DATE         | NULL                  | Ngày sinh                    |
| gender        | VARCHAR(20)  | NULL                  | Giới tính                    |
| avatar_url    | TEXT         | NULL                  | Ảnh đại diện                 |
| status        | VARCHAR(20)  | NOT NULL              | ACTIVE, SUSPENDED, GRADUATED |
| created_at    | TIMESTAMPTZ  | NOT NULL              | Ngày tạo                     |
| updated_at    | TIMESTAMPTZ  | NOT NULL              | Ngày cập nhật                |

Quan hệ:

- Một Student liên kết với một User.

- Một User chỉ có tối đa một Student profile.

- Một Student có thể sở hữu nhiều Card theo lịch sử.

4.2. student_contacts

Lưu thông tin liên hệ bổ sung.

| **Column**    | **Type**     | **Constraint**   |
|---------------|--------------|------------------|
| id            | UUID         | PK               |
| student_id    | UUID         | FK → students.id |
| contact_type  | VARCHAR(30)  | NOT NULL         |
| contact_value | VARCHAR(255) | NOT NULL         |
| is_primary    | BOOLEAN      | DEFAULT FALSE    |
| created_at    | TIMESTAMPTZ  | NOT NULL         |

contact_type có thể là PERSONAL_EMAIL, PHONE, ADDRESS, EMERGENCY_CONTACT.

Không nên lưu thêm thông tin cá nhân không cần thiết cho phạm vi MVP.

5\. Card Management

Đây là nhóm dữ liệu quan trọng, kết nối nghiệp vụ Backend với Java Card Applet.

5.1. cards

Quản lý vòng đời thẻ.

| **Column**   | **Type**     | **Constraint**   | **Description**                            |
|--------------|--------------|------------------|--------------------------------------------|
| id           | UUID         | PK               | Card ID                                    |
| student_id   | UUID         | FK → students.id | Chủ thẻ                                    |
| card_serial  | VARCHAR(100) | UNIQUE, NOT NULL | Serial do hệ thống cấp                     |
| card_uid     | VARCHAR(100) | NULL             | UID vật lý nếu có                          |
| card_type    | VARCHAR(20)  | NOT NULL         | JAVACARD, NTAG                             |
| status       | VARCHAR(20)  | NOT NULL         | PENDING, ACTIVE, BLOCKED, REVOKED, EXPIRED |
| issued_at    | TIMESTAMPTZ  | NOT NULL         | Ngày phát hành                             |
| activated_at | TIMESTAMPTZ  | NULL             | Ngày kích hoạt                             |
| expires_at   | TIMESTAMPTZ  | NULL             | Ngày hết hạn                               |
| blocked_at   | TIMESTAMPTZ  | NULL             | Ngày khóa                                  |
| revoked_at   | TIMESTAMPTZ  | NULL             | Ngày thu hồi                               |
| created_at   | TIMESTAMPTZ  | NOT NULL         | Ngày tạo                                   |
| updated_at   | TIMESTAMPTZ  | NOT NULL         | Ngày cập nhật                              |

Quy tắc:

- Không xóa thẻ đã phát hành.

- Khi cấp lại, tạo record thẻ mới.

- Thẻ cũ chuyển sang REVOKED hoặc EXPIRED.

- Không dùng card_uid làm yếu tố xác thực duy nhất.

- Một sinh viên có thể có nhiều thẻ nhưng chỉ nên có tối đa một thẻ Java Card ACTIVE tại một thời điểm, nếu đó là quy tắc nghiệp vụ được chọn.

5.2. card_credentials

Lưu thông tin public key được đăng ký cho thẻ.

| **Column**      | **Type**     | **Constraint**        |
|-----------------|--------------|-----------------------|
| id              | UUID         | PK                    |
| card_id         | UUID         | UNIQUE, FK → cards.id |
| algorithm       | VARCHAR(30)  | NOT NULL              |
| public_key      | BYTEA        | NOT NULL              |
| key_fingerprint | VARCHAR(128) | UNIQUE, NOT NULL      |
| key_version     | INTEGER      | NOT NULL              |
| status          | VARCHAR(20)  | NOT NULL              |
| registered_at   | TIMESTAMPTZ  | NOT NULL              |
| revoked_at      | TIMESTAMPTZ  | NULL                  |

Thuật toán dự kiến:

- ECDSA với đường cong phù hợp khả năng Java Card.

- RSA chỉ khi có yêu cầu tương thích và tài nguyên thẻ cho phép.

Public key cần được lưu theo định dạng chuẩn hóa, có thể dùng X.509 SubjectPublicKeyInfo nếu phù hợp với thư viện xác minh ở Backend.

**Không lưu private key của Applet trong bảng này.**

Nếu muốn hỗ trợ nhiều credential hoặc lịch sử key rotation, cần bỏ unique constraint trên card_id và dùng thêm cơ chế xác định credential hiện hành.

5.3. card_events

Ghi nhận lịch sử vòng đời thẻ.

| **Column**      | **Type**    | **Constraint**      |
|-----------------|-------------|---------------------|
| id              | UUID        | PK                  |
| card_id         | UUID        | FK → cards.id       |
| event_type      | VARCHAR(50) | NOT NULL            |
| previous_status | VARCHAR(20) | NULL                |
| new_status      | VARCHAR(20) | NULL                |
| actor_user_id   | UUID        | FK → users.id, NULL |
| description     | TEXT        | NULL                |
| metadata        | JSONB       | NULL                |
| created_at      | TIMESTAMPTZ | NOT NULL            |

Ví dụ event:

- CARD_CREATED

- CARD_PROVISIONED

- CARD_ACTIVATED

- CARD_BLOCKED

- CARD_REISSUED

- CARD_REVOKED

6\. Wallet & Ledger

Đây là nhóm dữ liệu cần bảo đảm tính nhất quán tài chính.

6.1. wallets

Lưu ví của sinh viên.

| **Column** | **Type**    | **Constraint**           |
|------------|-------------|--------------------------|
| id         | UUID        | PK                       |
| student_id | UUID        | UNIQUE, FK → students.id |
| currency   | CHAR(3)     | NOT NULL                 |
| status     | VARCHAR(20) | NOT NULL                 |
| balance    | BIGINT      | NOT NULL, DEFAULT 0      |
| created_at | TIMESTAMPTZ | NOT NULL                 |
| updated_at | TIMESTAMPTZ | NOT NULL                 |

Quy tắc:

- MVP mỗi sinh viên có một ví.

- Currency mặc định là VND.

- balance là số dư snapshot để truy vấn nhanh.

- Ledger mới là dữ liệu tài chính có tính kiểm toán.

- Số dư không được cập nhật trực tiếp qua API tùy ý.

6.2. ledger_accounts

Mỗi ví được ánh xạ vào một tài khoản sổ cái. Hệ thống cũng cần tài khoản đối ứng như tài khoản nguồn tiền nạp hoặc tài khoản doanh thu/settlement.

| **Column**   | **Type**    | **Constraint**                |
|--------------|-------------|-------------------------------|
| id           | UUID        | PK                            |
| wallet_id    | UUID        | UNIQUE, FK → wallets.id, NULL |
| account_code | VARCHAR(50) | UNIQUE, NOT NULL              |
| account_type | VARCHAR(30) | NOT NULL                      |
| currency     | CHAR(3)     | NOT NULL                      |
| status       | VARCHAR(20) | NOT NULL                      |
| created_at   | TIMESTAMPTZ | NOT NULL                      |

account_type ví dụ:

- STUDENT_WALLET

- SYSTEM_CLEARING

- MERCHANT_SETTLEMENT

Tài khoản hệ thống có wallet_id = NULL.

6.3. ledger_transactions

Đại diện một nghiệp vụ ghi sổ.

| **Column**       | **Type**    | **Constraint** |
|------------------|-------------|----------------|
| id               | UUID        | PK             |
| reference_type   | VARCHAR(30) | NOT NULL       |
| reference_id     | UUID        | NOT NULL       |
| transaction_type | VARCHAR(30) | NOT NULL       |
| status           | VARCHAR(20) | NOT NULL       |
| currency         | CHAR(3)     | NOT NULL       |
| description      | TEXT        | NULL           |
| created_at       | TIMESTAMPTZ | NOT NULL       |
| posted_at        | TIMESTAMPTZ | NULL           |

Ví dụ transaction_type:

- TOP_UP

- PAYMENT

- REFUND

- ADJUSTMENT

Một ledger transaction chỉ được ghi nhận một lần cho một nghiệp vụ nguồn. Nên có unique constraint phù hợp trên (reference_type, reference_id).

6.4. ledger_entries

Các dòng debit/credit thuộc một ledger transaction.

| **Column**            | **Type**    | **Constraint**              |
|-----------------------|-------------|-----------------------------|
| id                    | UUID        | PK                          |
| ledger_transaction_id | UUID        | FK → ledger_transactions.id |
| ledger_account_id     | UUID        | FK → ledger_accounts.id     |
| entry_type            | VARCHAR(10) | NOT NULL                    |
| amount                | BIGINT      | NOT NULL                    |
| created_at            | TIMESTAMPTZ | NOT NULL                    |

entry_type:

- DEBIT

- CREDIT

amount luôn là số dương.

Ví dụ nạp 100.000 VNĐ:

| **Account**     | **Entry type** | **Amount** |
|-----------------|----------------|------------|
| SYSTEM_CLEARING | DEBIT          | 100000     |
| STUDENT_WALLET  | CREDIT         | 100000     |

Ví dụ thanh toán 30.000 VNĐ:

| **Account**         | **Entry type** | **Amount** |
|---------------------|----------------|------------|
| STUDENT_WALLET      | DEBIT          | 30000      |
| MERCHANT_SETTLEMENT | CREDIT         | 30000      |

Quy tắc bắt buộc:

- Mỗi giao dịch đã post phải có tối thiểu hai entry.

- Tổng DEBIT phải bằng tổng CREDIT trong cùng currency.

- Không sửa hoặc xóa entry đã post.

- Chỉ cho phép posting trong transaction database.

- Việc cập nhật wallets.balance và ghi ledger phải atomic.

Cần triển khai kiểm tra cân bằng ledger ở tầng nghiệp vụ và cơ chế database constraint/deferred trigger phù hợp. PostgreSQL không hỗ trợ trực tiếp CHECK constraint để kiểm tra tổng các dòng ở bảng khác.

7\. Payment & Signature

7.1. payment_requests

Lưu yêu cầu thanh toán do sinh viên tạo.

| **Column**      | **Type**     | **Constraint**   |
|-----------------|--------------|------------------|
| id              | UUID         | PK               |
| student_id      | UUID         | FK → students.id |
| card_id         | UUID         | FK → cards.id    |
| wallet_id       | UUID         | FK → wallets.id  |
| amount          | BIGINT       | NOT NULL         |
| currency        | CHAR(3)      | NOT NULL         |
| merchant_code   | VARCHAR(100) | NOT NULL         |
| description     | TEXT         | NULL             |
| status          | VARCHAR(20)  | NOT NULL         |
| idempotency_key | VARCHAR(100) | NOT NULL         |
| expires_at      | TIMESTAMPTZ  | NOT NULL         |
| authorized_at   | TIMESTAMPTZ  | NULL             |
| completed_at    | TIMESTAMPTZ  | NULL             |
| created_at      | TIMESTAMPTZ  | NOT NULL         |
| updated_at      | TIMESTAMPTZ  | NOT NULL         |

Unique constraint:

- (student_id, idempotency_key).

Status:

- PENDING

- AUTHORIZED

- COMPLETED

- FAILED

- CANCELLED

- EXPIRED

7.2. transaction_signatures

Lưu chữ ký được tạo bởi Smart Card.

| **Column**          | **Type**     | **Constraint**           |
|---------------------|--------------|--------------------------|
| id                  | UUID         | PK                       |
| payment_request_id  | UUID         | FK → payment_requests.id |
| card_id             | UUID         | FK → cards.id            |
| credential_id       | UUID         | FK → card_credentials.id |
| algorithm           | VARCHAR(30)  | NOT NULL                 |
| signature           | BYTEA        | NOT NULL                 |
| payload_hash        | VARCHAR(128) | NOT NULL                 |
| counter_value       | BIGINT       | NOT NULL                 |
| verified_at         | TIMESTAMPTZ  | NULL                     |
| verification_status | VARCHAR(20)  | NOT NULL                 |
| created_at          | TIMESTAMPTZ  | NOT NULL                 |

Chữ ký phải gắn với chính xác nội dung giao dịch đã được xác thực. Không chỉ ký số tiền đơn lẻ.

Payload cần ký nên bao gồm:

- Payment ID.

- Card ID.

- Amount.

- Currency.

- Merchant code.

- Challenge nonce.

- Counter.

- Expiration hoặc transaction timestamp theo quy ước giao thức.

Cần có một quy tắc canonical serialization thống nhất giữa Flutter, Applet và Backend. Không ký JSON tùy ý nếu không có quy định chuẩn hóa thứ tự field và encoding.

7.3. card_challenges

Lưu challenge chống replay attack.

| **Column**         | **Type**     | **Constraint**                 |
|--------------------|--------------|--------------------------------|
| id                 | UUID         | PK                             |
| card_id            | UUID         | FK → cards.id                  |
| payment_request_id | UUID         | FK → payment_requests.id, NULL |
| nonce_hash         | VARCHAR(128) | UNIQUE, NOT NULL               |
| purpose            | VARCHAR(30)  | NOT NULL                       |
| expires_at         | TIMESTAMPTZ  | NOT NULL                       |
| consumed_at        | TIMESTAMPTZ  | NULL                           |
| created_at         | TIMESTAMPTZ  | NOT NULL                       |

Quy tắc:

- Challenge được sinh bằng cryptographically secure random generator.

- Không sử dụng nonce lặp.

- Chỉ sử dụng một lần.

- Backend kiểm tra thời hạn và trạng thái đã tiêu thụ.

- Tiêu thụ challenge phải atomic với việc ghi nhận kết quả xác thực.

- Nên lưu hash của nonce thay vì nonce plaintext nếu Backend không cần truy xuất lại nonce sau khi tạo response.

8\. NFC / NDEF

8.1. nfc_payloads

Lưu metadata về payload NDEF đã tạo.

| **Column**      | **Type**     | **Constraint**      |
|-----------------|--------------|---------------------|
| id              | UUID         | PK                  |
| student_id      | UUID         | FK → students.id    |
| card_id         | UUID         | FK → cards.id, NULL |
| payload_version | INTEGER      | NOT NULL            |
| algorithm       | VARCHAR(30)  | NOT NULL            |
| nonce           | BYTEA        | NOT NULL            |
| ciphertext      | BYTEA        | NOT NULL            |
| auth_tag        | BYTEA        | NOT NULL            |
| key_reference   | VARCHAR(100) | NOT NULL            |
| status          | VARCHAR(20)  | NOT NULL            |
| expires_at      | TIMESTAMPTZ  | NULL                |
| created_at      | TIMESTAMPTZ  | NOT NULL            |

Định dạng đề xuất:

- AES-GCM.

- Nonce được sinh ngẫu nhiên và không tái sử dụng với cùng key.

- Authentication tag được giữ nguyên.

- Key không lưu trên NTAG.

- key_reference chỉ là tham chiếu tới hệ thống quản lý khóa, không phải khóa mã hóa.

Có thể serialize metadata thành JSON rồi Base64 để ghi vào NDEF Text Record.

Lưu ý: cần đo kích thước thực tế sau serialization và NDEF overhead để chọn NTAG215 hay NTAG216. Không nên mặc định toàn bộ dung lượng user memory là payload usable.

8.2. Giới hạn bảo mật NTAG

NTAG chỉ là nơi chứa dữ liệu. Một payload AES-GCM hợp lệ chứng minh dữ liệu không bị sửa đổi nếu key được bảo vệ, nhưng không tự chứng minh người đang cầm thẻ là chủ thẻ.

Không dùng NTAG làm phương thức xác thực thay thế cho chữ ký Java Card.

9\. Audit & Security

9.1. audit_logs

Ghi nhận hoạt động nghiệp vụ của người dùng.

| **Column**    | **Type**     | **Constraint**      |
|---------------|--------------|---------------------|
| id            | UUID         | PK                  |
| actor_user_id | UUID         | FK → users.id, NULL |
| action        | VARCHAR(100) | NOT NULL            |
| resource_type | VARCHAR(50)  | NOT NULL            |
| resource_id   | UUID         | NULL                |
| ip_address    | INET         | NULL                |
| user_agent    | TEXT         | NULL                |
| metadata      | JSONB        | NULL                |
| created_at    | TIMESTAMPTZ  | NOT NULL            |

Ví dụ:

- Admin tạo sinh viên.

- Admin cấp phát thẻ.

- Admin khóa thẻ.

- Student tạo thanh toán.

- Backend ghi nhận giao dịch.

Không ghi password, PIN, access token, refresh token hoặc private key vào metadata.

9.2. security_events

Ghi nhận các sự kiện liên quan đến bảo mật.

| **Column** | **Type**     | **Constraint**      |
|------------|--------------|---------------------|
| id         | UUID         | PK                  |
| user_id    | UUID         | FK → users.id, NULL |
| card_id    | UUID         | FK → cards.id, NULL |
| event_type | VARCHAR(100) | NOT NULL            |
| severity   | VARCHAR(20)  | NOT NULL            |
| source_ip  | INET         | NULL                |
| metadata   | JSONB        | NULL                |
| created_at | TIMESTAMPTZ  | NOT NULL            |

Ví dụ:

- INVALID_PIN_ATTEMPT

- INVALID_SIGNATURE

- REPLAY_ATTACK_DETECTED

- CARD_BLOCKED

- UNAUTHORIZED_SIMULATOR_ACCESS

10\. Constraints & Index Strategy

10.1. Các constraint quan trọng

| **Table**           | **Constraint**                        |
|---------------------|---------------------------------------|
| users               | UNIQUE(email)                         |
| students            | UNIQUE(user_id), UNIQUE(student_code) |
| cards               | UNIQUE(card_serial)                   |
| card_credentials    | UNIQUE(key_fingerprint)               |
| wallets             | UNIQUE(student_id)                    |
| ledger_accounts     | UNIQUE(account_code)                  |
| ledger_transactions | UNIQUE(reference_type, reference_id)  |
| payment_requests    | UNIQUE(student_id, idempotency_key)   |
| card_challenges     | UNIQUE(nonce_hash)                    |
| ledger_entries      | CHECK(amount \> 0)                    |
| payment_requests    | CHECK(amount \> 0)                    |
| wallets             | CHECK(balance \>= 0)                  |

Ngoài ra:

- amount phải lớn hơn 0.

- counter_value phải không âm.

- expires_at phải lớn hơn created_at.

- Các status chỉ nhận giá trị đã định nghĩa.

- Các FK quan trọng dùng ON DELETE RESTRICT để tránh xóa dữ liệu lịch sử.

10.2. Index đề xuất

| **Table**        | **Index**                      | **Lý do**               |
|------------------|--------------------------------|-------------------------|
| users            | email                          | Đăng nhập               |
| students         | student_code                   | Tìm kiếm sinh viên      |
| cards            | student_id, status             | Tìm thẻ theo sinh viên  |
| cards            | card_serial                    | Tra cứu thẻ             |
| card_events      | card_id, created_at DESC       | Lịch sử thẻ             |
| payment_requests | student_id, created_at DESC    | Lịch sử thanh toán      |
| payment_requests | status, expires_at             | Xử lý giao dịch hết hạn |
| ledger_entries   | ledger_transaction_id          | Truy vấn dòng ledger    |
| ledger_entries   | ledger_account_id, created_at  | Lịch sử tài khoản       |
| audit_logs       | actor_user_id, created_at DESC | Tra cứu audit           |
| security_events  | event_type, created_at DESC    | Giám sát bảo mật        |
| card_challenges  | card_id, expires_at            | Kiểm tra challenge      |

Không nên tạo index trên mọi cột. Chỉ tạo khi có truy vấn thực tế hoặc yêu cầu unique.

11\. Transaction & Data Consistency

11.1. Posting giao dịch

Quy trình posting ledger:

> 1\. Bắt đầu database transaction.
>
> 2\. Lock wallet bằng SELECT ... FOR UPDATE.
>
> 3\. Kiểm tra số dư.
>
> 4\. Kiểm tra payment chưa được hoàn tất.
>
> 5\. Kiểm tra challenge chưa được sử dụng.
>
> 6\. Ghi ledger transaction.
>
> 7\. Ghi debit/credit entries.
>
> 8\. Cập nhật wallet snapshot.
>
> 9\. Đánh dấu payment COMPLETED.
>
> 10\. Đánh dấu challenge đã tiêu thụ.
>
> 11\. Commit.

Nếu bất kỳ bước nào thất bại, rollback toàn bộ.

11.2. Idempotency

Client gửi Idempotency-Key trong request tạo thanh toán.

Backend:

- Kiểm tra key đã tồn tại chưa.

- Nếu đã tồn tại, trả lại kết quả của request tương ứng.

- Nếu chưa tồn tại, tạo request mới.

- Unique constraint ở PostgreSQL là lớp bảo vệ cuối cùng.

11.3. Ledger integrity

Không được cập nhật số dư bằng câu lệnh kiểu:

> UPDATE wallets  
> SET balance = balance - 50000  
> WHERE id = ...;

mà không đồng thời ghi ledger.

Mọi thay đổi số dư phải đi qua một nghiệp vụ có transaction và ghi sổ đầy đủ.

12\. Data Lifecycle

12.1. Student

> ACTIVE  
> \|  
> +--\> SUSPENDED  
> \|  
> +--\> GRADUATED

Không xóa sinh viên nếu đã có thẻ hoặc giao dịch tài chính liên quan. Nếu cần ẩn thông tin, sử dụng cơ chế ẩn danh hóa có kiểm soát và tuân thủ yêu cầu lưu trữ.

12.2. Card

> PENDING  
> \|  
> v  
> ACTIVE  
> \|  
> +--\> BLOCKED  
> \| \|  
> \| +--\> ACTIVE (nếu được mở khóa)  
> \|  
> +--\> REVOKED  
> \|  
> +--\> EXPIRED

Card bị REVOKED không được kích hoạt lại.

12.3. Payment

> PENDING  
> \|  
> +--\> AUTHORIZED  
> \| \|  
> \| +--\> COMPLETED  
> \|  
> +--\> FAILED  
> +--\> CANCELLED  
> +--\> EXPIRED

Chỉ giao dịch được COMPLETED sau khi ledger đã ghi nhận thành công.

13\. Migration Strategy

Đề xuất chia migration thành các nhóm:

| **Migration** | **Nội dung**                        |
|---------------|-------------------------------------|
| V001          | Create identity tables              |
| V002          | Create student tables               |
| V003          | Create card tables                  |
| V004          | Create wallet and ledger tables     |
| V005          | Create payment and signature tables |
| V006          | Create NFC tables                   |
| V007          | Create audit and security tables    |
| V008          | Add indexes and constraints         |
| V009          | Seed roles and permissions          |
| V010          | Seed system ledger accounts         |

Với NestJS có thể sử dụng TypeORM hoặc Prisma. Nếu sử dụng TypeORM, có thể quản lý migration bằng TypeORM CLI. Không sử dụng synchronize: true trong môi trường production.

14\. Seed Data

Các dữ liệu ban đầu cần tạo:

Roles

| **Code** | **Name**             |
|----------|----------------------|
| ADMIN    | System Administrator |
| STUDENT  | Student              |

Permissions

| **Code**       |
|----------------|
| student.read   |
| student.create |
| student.update |
| card.read      |
| card.issue     |
| card.activate  |
| card.block     |
| wallet.read    |
| payment.create |
| payment.read   |
| payment.refund |
| audit.read     |

System Ledger Accounts

| **Account Code** | **Account Type**    |
|------------------|---------------------|
| SYS-CLEARING-VND | SYSTEM_CLEARING     |
| SYS-MERCHANT-VND | MERCHANT_SETTLEMENT |

15\. Các quyết định còn cần xác nhận

| **ID** | **Vấn đề**        | **Đề xuất**                                                     |
|--------|-------------------|-----------------------------------------------------------------|
| DB-001 | ORM               | TypeORM hoặc Prisma; chọn một trước khi code                    |
| DB-002 | ID strategy       | UUID                                                            |
| DB-003 | Wallet            | Một ví mặc định mỗi sinh viên                                   |
| DB-004 | Currency          | VND                                                             |
| DB-005 | Ledger            | Double-entry                                                    |
| DB-006 | Key storage       | Chỉ lưu public key trong DB                                     |
| DB-007 | Card history      | Giữ lịch sử cấp phát                                            |
| DB-008 | Simulator session | Quản lý tại Simulator Service                                   |
| DB-009 | NDEF payload      | Lưu metadata/ciphertext nếu cần kiểm toán; không lưu secret key |
| DB-010 | Balance           | Snapshot + immutable ledger                                     |

16\. Kết luận

Database Design v1 được xây dựng với mục tiêu hỗ trợ đầy đủ các nghiệp vụ cốt lõi của Smart Student Card.

Các quyết định quan trọng nhất:

> 1\. PostgreSQL là nguồn dữ liệu chính cho nghiệp vụ.
>
> 2\. Student có thể sở hữu nhiều thẻ theo lịch sử.
>
> 3\. Java Card giữ private key và thực hiện ký giao dịch.
>
> 4\. Backend lưu public key để xác minh chữ ký.
>
> 5\. Wallet sử dụng double-entry ledger.
>
> 6\. Mọi giao dịch tài chính phải atomic và idempotent.
>
> 7\. Challenge và counter được sử dụng để chống replay.
>
> 8\. NTAG chỉ lưu payload mã hóa, không được xem là phương thức xác thực danh tính độc lập.

**Phạm vi của phiên bản này:** thiết kế logic và cấu trúc dữ liệu. Các phần cần hoàn thiện trước khi triển khai production gồm SQL DDL chính thức, kiểm thử constraint ledger, quy trình key rotation, chính sách lưu trữ dữ liệu và lựa chọn ORM.

**End of Document — Database Design v1.0**
