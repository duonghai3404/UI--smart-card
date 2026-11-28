> **Nguồn gốc:** [System Design v1 — Smart Student Card.docx](https://docs.google.com/document/d/1ra8T_zcGZL5CVAXEST17NvO-eJFncOVp/edit)  
> **Loại:** Nội dung tự động chuyển từ `.docx` sang Markdown; bản gốc tại `../source-docx/`.  
> **Lưu ý:** Có thể cần đối chiếu bản gốc đối với bảng phức tạp, hình vẽ và định dạng đặc biệt.

# System Design v1 — Smart Student Card

Mình sẽ thiết kế hệ thống theo hướng có thể triển khai thành sản phẩm thực tế, nhưng vẫn giữ phạm vi vừa đủ cho đồ án Smart Card. Trọng tâm là Java Card Applet chạy trên jCardSim, Backend quản lý nghiệp vụ và giao dịch; NTAG là phần mở rộng NFC.

Trước tiên, mình thống nhất một số quyết định kiến trúc nền tảng:

| **Hạng mục** | **Quyết định thiết kế**                                                 |
|--------------|-------------------------------------------------------------------------|
| Backend      | NestJS + TypeScript (baseline; có thể đổi sang Go trước khi triển khai) |
| Admin        | Next.js                                                                 |
| Mobile       | Flutter                                                                 |
| Database     | PostgreSQL                                                              |
| Smart Card   | Java Card Applet                                                        |
| Simulator    | Java + jCardSim, chạy thành service riêng                               |
| Physical NFC | NTAG215/216, mở rộng sau                                                |
| Kiến trúc    | Modular Monolith + Simulator Service                                    |
| Giao tiếp    | REST API + OpenAPI                                                      |
| Deployment   | Docker Compose ở giai đoạn phát triển                                   |

Một nguyên tắc quan trọng: Backend là nơi quản lý nghiệp vụ và dữ liệu chính. Java Card chịu trách nhiệm xác thực thao tác bằng PIN và ký dữ liệu. Simulator chỉ mô phỏng thẻ, không thay thế Backend và không được tự quyết định kết quả giao dịch.

## 1. Phạm vi hệ thống

### 1.1. Các tác nhân

| **Actor**           | **Quyền và trách nhiệm**                                     |
|---------------------|--------------------------------------------------------------|
| Admin               | Quản lý sinh viên, cấp phát thẻ, khóa thẻ, quản lý giao dịch |
| Student             | Xem hồ sơ, trạng thái thẻ, số dư và lịch sử giao dịch        |
| Smart Card          | Xác thực PIN, lưu khóa riêng, ký yêu cầu giao dịch           |
| Simulator           | Mô phỏng Applet và thực thi APDU                             |
| NFC Reader / Mobile | Làm trung gian gửi lệnh đến thẻ hoặc đọc NDEF                |

### 1.2. Các chức năng trong MVP

Core — Bắt buộc

- Đăng nhập, phân quyền Admin và Student.

- Quản lý hồ sơ sinh viên.

- Phát hành, kích hoạt, khóa và cấp lại thẻ.

- Java Card Applet: khởi tạo, PIN, public/private key, ký dữ liệu.

- jCardSim Simulator Service và giao tiếp APDU.

- Ví sinh viên, nạp tiền, thanh toán và lịch sử giao dịch.

- Audit log và kiểm soát giao dịch.

Extension — Mở rộng

- Đọc/ghi NTAG215/216 bằng NFC.

- Mã hóa hồ sơ sinh viên thành NDEF payload.

- Đọc thông tin thẻ vật lý và đối chiếu với Backend.

- Tích hợp PC/SC reader và thẻ Java Card vật lý.

Chưa đưa các chức năng như điểm danh, thư viện, quản lý lớp học, học phí vào MVP. Chúng làm tăng phạm vi nghiệp vụ nhưng không giúp chứng minh rõ hơn phần Java Card.

## 2. Kiến trúc tổng thể

<img src="../assets/system-design/media/image3.png" style="width:7.57813in;height:7.03525in" />

### 2.1. Phân chia trách nhiệm

| **Thành phần**   | **Chịu trách nhiệm**                           | **Không chịu trách nhiệm**           |
|------------------|------------------------------------------------|--------------------------------------|
| Next.js          | Giao diện quản trị                             | Quyết định giao dịch                 |
| Flutter          | Giao diện sinh viên, NFC client                | Tự quyết định số dư                  |
| Backend          | Nghiệp vụ, phân quyền, ledger, xác minh chữ ký | Giữ private key của thẻ              |
| Simulator        | Mô phỏng APDU và trạng thái Applet             | Quản lý tài khoản, ví                |
| Java Card Applet | PIN, khóa riêng, ký dữ liệu                    | Quản lý toàn bộ hồ sơ sinh viên      |
| PostgreSQL       | Dữ liệu nghiệp vụ chính                        | Lưu private key của thẻ              |
| NTAG             | Chứa NDEF payload                              | Xác thực danh tính có độ tin cậy cao |

## 3. Thiết kế Backend

Mình chọn Modular Monolith thay vì Microservices. Backend triển khai thành một ứng dụng NestJS duy nhất nhưng chia module theo nghiệp vụ. Simulator là service riêng vì khác công nghệ và có vòng đời độc lập.

### 3.1. Các module chính

<img src="../assets/system-design/media/image1.png" style="width:6.26772in;height:3.09722in" />

| **Module**   | **Trách nhiệm**                                 |
|--------------|-------------------------------------------------|
| identity     | Đăng nhập, JWT, refresh token, RBAC             |
| student      | Hồ sơ sinh viên và thông tin cá nhân            |
| card         | Phát hành, kích hoạt, khóa, cấp lại thẻ         |
| smart-card   | Điều phối APDU, simulator adapter, card session |
| wallet       | Số dư và sổ cái kế toán                         |
| payment      | Tạo giao dịch, xác thực và hoàn tất giao dịch   |
| crypto       | Xác minh chữ ký, challenge, key utilities       |
| nfc          | Tạo và xác minh NDEF payload                    |
| audit        | Ghi nhận hoạt động và sự kiện bảo mật           |
| notification | Thông báo trạng thái giao dịch và thẻ           |

### 3.2. Cấu trúc source code Backend

> smart-student-card-backend/  
> ├── src/  
> │ ├── main.ts  
> │ ├── app.module.ts  
> │ ├── common/  
> │ │ ├── guards/  
> │ │ ├── decorators/  
> │ │ ├── filters/  
> │ │ ├── interceptors/  
> │ │ └── exceptions/  
> │ ├── config/  
> │ ├── database/  
> │ ├── modules/  
> │ │ ├── identity/  
> │ │ ├── student/  
> │ │ ├── card/  
> │ │ ├── smart-card/  
> │ │ ├── wallet/  
> │ │ ├── payment/  
> │ │ ├── crypto/  
> │ │ ├── nfc/  
> │ │ ├── audit/  
> │ │ └── notification/  
> │ └── integrations/  
> │ └── simulator/  
> ├── test/  
> ├── migrations/  
> ├── Dockerfile  
> └── docker-compose.yml

Trong mỗi module, nên phân chia controller, service, repository, dto, entities theo nhu cầu. Không cần ép mọi module phải có quá nhiều tầng nếu nghiệp vụ còn đơn giản.

### 3.3. Ranh giới giao tiếp với Simulator

Backend chỉ phụ thuộc vào một abstraction, không phụ thuộc class Java hoặc jCardSim.

> export interface SmartCardPort {  
> createSession(cardId: string): Promise\<string\>;  
>   
> installApplet(sessionId: string): Promise\<void\>;  
>   
> transmit(  
> sessionId: string,  
> commandApdu: string,  
> ): Promise\<ApduResponse\>;  
>   
> reset(sessionId: string): Promise\<void\>;  
> }

Adapter triển khai:

- JCardSimAdapter: gọi REST API của Simulator Service.

- PcscAdapter: tích hợp đầu đọc thẻ vật lý trong tương lai.

Nhờ đó, khi chuyển từ mô phỏng sang thẻ thật, phần lớn logic nghiệp vụ không phải thay đổi.

## 4. Thiết kế Database PostgreSQL

### 4.1. Các nhóm dữ liệu

Mình đề xuất mô hình dữ liệu theo các nhóm sau:

| **Nhóm** | **Bảng**                                                      | **Mục đích**                         |
|----------|---------------------------------------------------------------|--------------------------------------|
| Identity | users, roles, permissions, user_roles, refresh_tokens         | Tài khoản và phân quyền              |
| Student  | students, student_contacts                                    | Hồ sơ sinh viên                      |
| Card     | cards, card_credentials, card_events                          | Quản lý thẻ và khóa công khai        |
| Wallet   | wallets, ledger_accounts, ledger_transactions, ledger_entries | Ví và sổ cái                         |
| Payment  | payment_requests, transaction_signatures                      | Yêu cầu thanh toán và chữ ký         |
| Security | audit_logs, security_events, card_challenges                  | Theo dõi hoạt động và chống phát lại |

### 4.2. ERD mức khái niệm

<img src="../assets/system-design/media/image2.png" style="width:7.79542in;height:4.92879in" />

### 4.3. Một số quy tắc dữ liệu quan trọng

Users và Students

- Admin cũng là users, không phải students.

- Student liên kết với một user.

- Tài khoản có role, không hard-code quyền trong code.

- Một sinh viên có thể có nhiều thẻ trong lịch sử.

Cards

Các trường cốt lõi:

| **Field**    | **Ý nghĩa**                       |
|--------------|-----------------------------------|
| id           | UUID                              |
| student_id   | Chủ thẻ                           |
| card_uid     | Định danh thẻ nếu có              |
| card_type    | JAVACARD, NTAG                    |
| status       | PENDING, ACTIVE, BLOCKED, REVOKED |
| issued_at    | Ngày phát hành                    |
| activated_at | Ngày kích hoạt                    |

Không sử dụng UID của NTAG làm bằng chứng xác thực an toàn vì UID có thể bị sao chép hoặc giả lập tùy loại thẻ.

Card credentials

- Lưu public key và thuật toán.

- Không lưu private key.

- Có thể lưu fingerprint, version và trạng thái credential.

- Cần hỗ trợ thay đổi khóa khi cấp lại thẻ.

Wallet và Ledger

Đây là phần cần thiết kế cẩn thận nhất:

- Số tiền dùng BIGINT theo đơn vị VNĐ.

- Không dùng FLOAT hoặc DOUBLE để lưu tiền.

- Mọi giao dịch phải có debit và credit cân bằng.

- Không sửa hoặc xóa lịch sử ledger đã ghi nhận.

- Dùng idempotency_key để ngăn một yêu cầu thanh toán bị xử lý nhiều lần.

- Chỉ hoàn tất giao dịch sau khi xác minh chữ ký thành công.

Số dư có thể được tính từ ledger hoặc lưu thêm bản snapshot để tối ưu truy vấn. Nếu lưu snapshot, phải cập nhật đồng bộ trong cùng transaction database.

## 5. Luồng nghiệp vụ cốt lõi

### 5.1. Phát hành thẻ

<img src="../assets/system-design/media/image4.png" style="width:7.4031in;height:4.16918in" />

Quy tắc: nếu provisioning thất bại, thẻ không được chuyển sang ACTIVE. Backend cần ghi nhận lỗi và cho phép retry có kiểm soát.

### 5.2. Thanh toán bằng Smart Card

<img src="../assets/system-design/media/image5.png" style="width:7.00521in;height:4.94554in" />

Ở MVP, đây là luồng mô phỏng. Khi tích hợp thẻ vật lý, Flutter hoặc local bridge sẽ gửi APDU trực tiếp đến đầu đọc thay vì qua Simulator Service.

Một điểm bảo mật cần giữ: Backend không được tin vào success: true do client hoặc Simulator tự khai báo. Backend phải tự kiểm tra chữ ký bằng public key đã đăng ký, challenge còn hiệu lực, counter hợp lệ và trạng thái thẻ.

### 5.3. Trạng thái giao dịch

| **Trạng thái** | **Ý nghĩa**                         |
|----------------|-------------------------------------|
| PENDING        | Đã tạo yêu cầu                      |
| AUTHORIZED     | Chữ ký hợp lệ và đã được chấp thuận |
| COMPLETED      | Ledger đã ghi nhận thành công       |
| FAILED         | Xác thực hoặc xử lý thất bại        |
| CANCELLED      | Đã hủy                              |
| EXPIRED        | Challenge hoặc yêu cầu hết hạn      |

Không nên cho phép chuyển trạng thái tùy ý. Backend cần kiểm soát transition hợp lệ.

## 6. Thiết kế API Backend

Các API được version hóa bằng /api/v1.

| **Module** | **Method** | **Endpoint**                | **Mục đích**           |
|------------|------------|-----------------------------|------------------------|
| Auth       | POST       | /auth/login                 | Đăng nhập              |
| Auth       | POST       | /auth/refresh               | Làm mới token          |
| Auth       | GET        | /auth/me                    | Lấy tài khoản hiện tại |
| Student    | GET        | /students                   | Danh sách sinh viên    |
| Student    | POST       | /students                   | Tạo sinh viên          |
| Student    | GET        | /students/:id               | Chi tiết sinh viên     |
| Card       | POST       | /cards/issue                | Phát hành thẻ          |
| Card       | POST       | /cards/:id/activate         | Kích hoạt              |
| Card       | POST       | /cards/:id/block            | Khóa thẻ               |
| Card       | GET        | /cards/:id/events           | Lịch sử thẻ            |
| Smart Card | POST       | /smart-cards/:id/provision  | Provision thẻ          |
| Smart Card | POST       | /smart-cards/:id/challenges | Tạo challenge          |
| Smart Card | POST       | /smart-cards/:id/verify     | Xác minh chữ ký        |
| Wallet     | GET        | /wallets/me                 | Xem ví                 |
| Wallet     | GET        | /wallets/me/transactions    | Lịch sử ví             |
| Payment    | POST       | /payments                   | Tạo thanh toán         |
| Payment    | POST       | /payments/:id/authorize     | Gửi chữ ký             |
| Payment    | GET        | /payments/:id               | Trạng thái giao dịch   |
| NFC        | POST       | /nfc/payloads               | Tạo payload NDEF       |
| NFC        | POST       | /nfc/payloads/verify        | Xác minh payload       |

Lưu ý: endpoint /smart-cards/:id/verify là API Backend xác minh chữ ký, không phải API cho phép client yêu cầu Backend tin tưởng kết quả xác minh từ Simulator.

Simulator có API riêng, không public ra Internet:

> POST /api/v1/simulators  
> DELETE /api/v1/simulators/{id}  
> POST /api/v1/simulators/{id}/applet/install  
> POST /api/v1/simulators/{id}/apdu  
> GET /api/v1/simulators/{id}/status  
> POST /api/v1/simulators/{id}/reset

## 7. Thiết kế Java Card Applet và APDU

Đây là phần học thuật quan trọng nhất của đồ án.

### 7.1. Bộ lệnh APDU dự kiến

| **INS** | **Command**      | **Mục đích**                   |
|---------|------------------|--------------------------------|
| 0x10    | INITIALIZE_CARD  | Khởi tạo thẻ                   |
| 0x20    | VERIFY_PIN       | Xác thực PIN                   |
| 0x21    | CHANGE_PIN       | Đổi PIN                        |
| 0x30    | GET_INFO         | Đọc thông tin cơ bản           |
| 0x40    | GET_CARD_STATUS  | Đọc trạng thái                 |
| 0x50    | GET_PUBLIC_KEY   | Lấy public key                 |
| 0x51    | SIGN_TRANSACTION | Ký nội dung giao dịch          |
| 0x52    | UPDATE_PIN       | Cập nhật PIN nếu được xác thực |

Đây là danh sách sơ bộ, chưa phải APDU specification cuối cùng. Cần xác định thêm CLA, P1/P2, Lc/Le, dữ liệu đầu vào, dữ liệu đầu ra và Status Word cho từng lệnh.

Một số nguyên tắc:

- PIN phải được kiểm tra bên trong Applet.

- Giới hạn số lần nhập sai PIN.

- Private key được tạo và giữ trong môi trường thẻ.

- Backend chỉ nhận public key và chữ ký.

- Giao dịch cần có challenge và counter chống replay.

- Lệnh nạp tiền không được cho client tự chỉ định số tiền rồi tin tưởng kết quả. Backend phải xác thực yêu cầu nạp tiền và chỉ ghi ledger sau khi có căn cứ hợp lệ.

## 8. Bảo mật hệ thống

| **Rủi ro**                   | **Biện pháp**                                       |
|------------------------------|-----------------------------------------------------|
| Giả mạo tài khoản            | JWT, refresh token, RBAC                            |
| Giả mạo chữ ký thẻ           | Verify bằng public key đã đăng ký                   |
| Replay attack                | Challenge ngẫu nhiên, thời hạn, counter             |
| Thử PIN liên tục             | PIN retry counter trong Applet                      |
| Giả mạo yêu cầu thanh toán   | Ký toàn bộ transaction payload                      |
| Gửi lệnh simulator trái phép | Internal network, service authentication            |
| Giao dịch lặp                | Idempotency key và unique constraint                |
| Sửa lịch sử số dư            | Immutable ledger và audit log                       |
| Lộ khóa riêng                | Không lưu private key trong PostgreSQL hoặc Backend |
| Lộ payload NTAG              | AES-GCM, quản lý key ngoài NTAG                     |

Riêng với NTAG: Base64 chỉ là encoding, không phải encryption. NDEF payload cần có version, thuật toán, nonce, ciphertext và authentication tag. Không dùng UID của thẻ hoặc mã sinh viên làm khóa mã hóa.

## 9. Hạ tầng triển khai ban đầu

> smart-student-card/  
> ├── backend/  
> ├── simulator/  
> ├── applet/  
> ├── admin/  
> ├── mobile/  
> ├── docs/  
> └── infrastructure/  
> └── docker-compose.yml

Các container ban đầu:

| **Service** | **Container**        |
|-------------|----------------------|
| Backend     | backend-api          |
| Simulator   | smart-card-simulator |
| Database    | postgres             |
| Admin       | admin-web            |

Flutter chạy trên thiết bị hoặc emulator, không cần container.

Ở giai đoạn đầu, không cần Redis, Kafka hay Kubernetes. Khi cần mở rộng simulator, mới xem xét quản lý session phân tán và message queue.

## 10. Thứ tự hoàn thiện bộ System Design

Mình đề xuất chia tài liệu thành các phần có thể kiểm tra độc lập:

## System Design checklist

0/8 phần hoàn thành

0%

Architecture Design — kiến trúc tổng thể và ranh giới service

Database Design — ERD, bảng, field, constraint, index

Backend Design — module, folder structure, dependency rules

Simulator Design — REST contract và quản lý session

Java Card Design — Applet architecture và APDU specification

Security Design — key lifecycle, PIN, signature, anti-replay

API Design — OpenAPI request/response và error codes

Deployment Design — Docker, environment, logging và backup

Thứ tự làm tiếp: Database Design trước, sau đó Backend Design và Simulator Design. Khi ba phần này thống nhất, ta mới nên bắt đầu implement để tránh phải sửa lại API và schema nhiều lần.

Một quyết định cần xác nhận trước khi đi sâu vào thiết kế database: mình sẽ lấy NestJS + TypeScript làm baseline cho toàn bộ tài liệu tiếp theo. Nếu bạn muốn Go, nên đổi ở giai đoạn này, trước khi viết chi tiết module và code structure.
