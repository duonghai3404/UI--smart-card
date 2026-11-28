> **Nguồn gốc:** [Backend design.docx](https://docs.google.com/document/d/1YofnWceqfqtZpALQuvpp2ApKx2ki6d59/edit)  
> **Loại:** Nội dung tự động chuyển từ `.docx` sang Markdown; bản gốc tại `../source-docx/`.  
> **Lưu ý:** Có thể cần đối chiếu bản gốc đối với bảng phức tạp, hình vẽ và định dạng đặc biệt.

SMART STUDENT CARD

BACKEND DESIGN DOCUMENT — VERSION 1.0

**Project:** Smart Student Card  
**Backend Runtime:** Node.js  
**Framework:** NestJS + TypeScript  
**Database:** PostgreSQL  
**Architecture:** Modular Monolith  
**Smart Card Integration:** REST API → Java Simulator Service  
**API Style:** RESTful API  
**API Version:** v1  
**Status:** Initial Design

1\. Introduction

1.1. Purpose

Tài liệu này mô tả thiết kế Backend cho hệ thống Smart Student Card.

Backend đóng vai trò trung tâm trong việc xử lý nghiệp vụ và điều phối các thành phần:

- Admin Web — Next.js.

- Student Mobile App — Flutter.

- Smart Card Simulator — Java + jCardSim.

- Java Card Applet.

- PostgreSQL Database.

- NFC/NTAG Extension.

Backend chịu trách nhiệm quản lý tài khoản, sinh viên, thẻ, ví, giao dịch, xác minh chữ ký và ghi nhận lịch sử hoạt động.

1.2. Design Goals

| **Goal**               | **Description**                                      |
|------------------------|------------------------------------------------------|
| Maintainability        | Code được chia theo module nghiệp vụ                 |
| Scalability            | Có thể mở rộng module mà không phá vỡ kiến trúc      |
| Testability            | Business logic có thể kiểm thử độc lập               |
| Security               | Bảo vệ tài khoản, khóa, giao dịch và API             |
| Extensibility          | Có thể thay Simulator bằng thẻ vật lý                |
| Consistency            | Bảo đảm dữ liệu giao dịch nhất quán                  |
| Separation of Concerns | Tách Controller, Application Logic và Infrastructure |

1.3. Technology Stack

| **Component**     | **Technology**                      | **Purpose**                |
|-------------------|-------------------------------------|----------------------------|
| Runtime           | Node.js LTS                         | Backend runtime            |
| Framework         | NestJS                              | Application framework      |
| Language          | TypeScript                          | Type safety                |
| Database          | PostgreSQL                          | Persistent storage         |
| ORM               | Prisma (proposed)                   | Database access            |
| Authentication    | JWT                                 | Authentication             |
| Password Hashing  | Argon2id                            | Password protection        |
| Validation        | class-validator / class-transformer | Request validation         |
| API Documentation | Swagger / OpenAPI                   | API contract               |
| Logging           | Pino                                | Structured logging         |
| Testing           | Jest                                | Unit and integration tests |
| Containerization  | Docker                              | Deployment                 |

**ORM decision:** Prisma được đề xuất làm lựa chọn mặc định vì schema rõ ràng, type-safe và hỗ trợ migration. Tuy nhiên, cần xác nhận trước khi triển khai để tránh tạo hai cách truy cập database trong cùng dự án.

2\. Architecture Overview

2.1. Architecture Style

Sử dụng Modular Monolith.

Toàn bộ nghiệp vụ được triển khai trong một NestJS application, chia thành các module độc lập theo domain.

Không chia Backend thành nhiều microservice ở giai đoạn MVP.

Ngoại lệ: Smart Card Simulator được triển khai thành service riêng vì:

- Sử dụng Java thay vì Node.js.

- Có runtime và dependency riêng.

- Có vòng đời session mô phỏng độc lập.

- Có thể được thay thế bằng PC/SC adapter trong tương lai.

2.2. High-level Architecture

<img src="../assets/backend-design/media/c92af75a582c25349567f456e6c1e8e5764e8e3c.png" style="width:6.5in;height:4.46875in" />

2.3. Core Architectural Rules

> 1\. Controller không chứa business logic.
>
> 2\. Module không được truy cập trực tiếp repository nội bộ của module khác.
>
> 3\. Domain logic không phụ thuộc HTTP hoặc NestJS framework.
>
> 4\. Infrastructure implementation phải phụ thuộc abstraction, không ngược lại.
>
> 5\. Payment không được tự cập nhật số dư mà bỏ qua Ledger.
>
> 6\. Backend không lưu private key của Java Card.
>
> 7\. Backend không tin tưởng trạng thái xác thực do client tự gửi.
>
> 8\. Simulator không được quyền trực tiếp thay đổi dữ liệu nghiệp vụ trong PostgreSQL.

3\. Backend Module Design

3.1. Module Overview

| **Module**   | **Responsibility**                                 | **Priority** |
|--------------|----------------------------------------------------|--------------|
| Identity     | Authentication, authorization                      | P0           |
| Student      | Student profile management                         | P0           |
| Card         | Card lifecycle management                          | P0           |
| Smart Card   | APDU orchestration and simulator integration       | P0           |
| Crypto       | Signature verification and cryptographic utilities | P0           |
| Wallet       | Wallet and ledger management                       | P0           |
| Payment      | Payment orchestration                              | P0           |
| Audit        | Audit logs and security events                     | P0           |
| NFC          | NDEF payload management                            | P1           |
| Notification | Notifications                                      | P2           |

P0: Required for MVP.  
P1: Extension after core integration.  
P2: Optional enhancement.

3.2. Identity Module

Responsibility

- Login.

- Logout.

- Refresh token.

- Access token validation.

- User management.

- Role-based access control.

- Permission checking.

- Account status management.

Main Components

> identity/  
> ├── identity.module.ts  
> ├── presentation/  
> │ ├── auth.controller.ts  
> │ ├── users.controller.ts  
> │ └── dto/  
> ├── application/  
> │ ├── login.use-case.ts  
> │ ├── logout.use-case.ts  
> │ ├── refresh-token.use-case.ts  
> │ └── get-current-user.use-case.ts  
> ├── domain/  
> │ ├── entities/  
> │ ├── value-objects/  
> │ └── repositories/  
> └── infrastructure/  
> ├── persistence/  
> ├── strategies/  
> └── guards/

Main Use Cases

| **Use Case**   | **Description**         |
|----------------|-------------------------|
| Login          | Xác thực email/password |
| Logout         | Thu hồi refresh token   |
| RefreshToken   | Cấp access token mới    |
| GetCurrentUser | Lấy thông tin tài khoản |
| AssignRole     | Gán role cho tài khoản  |
| ChangePassword | Thay đổi mật khẩu       |

Authentication Flow

<img src="../assets/backend-design/media/69a25b070ec64b3de339ffec83e2fa5ef03dde6a.png" style="width:6.5in;height:4.04167in" />

Access token có thời hạn ngắn. Refresh token có thời hạn dài hơn, được lưu dưới dạng hash và có thể revoke.

3.3. Student Module

Responsibility

- Create student profile.

- Update student profile.

- Retrieve student information.

- Search and filter students.

- Manage student status.

- Manage contact information.

Main Use Cases

- CreateStudent.

- UpdateStudent.

- GetStudentById.

- GetStudentByCode.

- SearchStudents.

- SuspendStudent.

- GraduateStudent.

Business Rules

- Student phải liên kết với một User.

- Student Code là duy nhất.

- Student bị suspend không được thực hiện nghiệp vụ bị hạn chế.

- Không xóa vật lý sinh viên đã phát sinh giao dịch tài chính.

Student Module không trực tiếp quản lý Java Card hoặc xử lý thanh toán.

3.4. Card Module

Responsibility

Quản lý vòng đời thẻ sinh viên.

- Issue card.

- Provision card.

- Activate card.

- Block card.

- Revoke card.

- Reissue card.

- Retrieve card information.

- Retrieve card history.

Main Use Cases

| **Use Case**   | **Description**             |
|----------------|-----------------------------|
| IssueCard      | Tạo thẻ mới                 |
| ProvisionCard  | Khởi tạo thẻ trên Simulator |
| ActivateCard   | Kích hoạt thẻ               |
| BlockCard      | Khóa thẻ                    |
| UnblockCard    | Mở khóa nếu đủ điều kiện    |
| RevokeCard     | Thu hồi thẻ                 |
| ReissueCard    | Cấp lại thẻ                 |
| GetCardDetails | Chi tiết thẻ                |

Card Lifecycle

<img src="../assets/backend-design/media/701d855fae4a851f2910381a616f6a7e0338b65f.png" style="width:6.5in;height:7.33333in" />

Important Rule

Card Module là module duy nhất chịu trách nhiệm thay đổi trạng thái vòng đời thẻ.

Smart Card Module chỉ thực hiện các thao tác kỹ thuật với Applet. Nó không tự quyết định một thẻ có được kích hoạt về mặt nghiệp vụ hay không.

3.5. Smart Card Module

Responsibility

Đây là module trung gian giữa Backend và Smart Card Simulator.

- Create simulator session.

- Install applet.

- Send APDU.

- Receive APDU response.

- Parse Status Word.

- Handle timeout and simulator errors.

- Manage card communication session.

- Expose a technology-independent SmartCardPort.

Architecture

<img src="../assets/backend-design/media/c66c0569fc2e8f1fea54449fd8b85d9f35acb293.png" style="width:6.5in;height:8.0625in" />

SmartCardPort

> export interface SmartCardPort {  
> createSession(  
> cardId: string  
> ): Promise\<string\>;  
>   
> installApplet(  
> sessionId: string  
> ): Promise\<void\>;  
>   
> transmit(  
> sessionId: string,  
> commandApdu: string  
> ): Promise\<ApduResponse\>;  
>   
> reset(  
> sessionId: string  
> ): Promise\<void\>;  
>   
> closeSession(  
> sessionId: string  
> ): Promise\<void\>;  
> }

APDU Response

> export interface ApduResponse {  
> data: Buffer;  
> sw1: number;  
> sw2: number;  
> success: boolean;  
> }

Important Design Decision

Không nên để các module khác gọi trực tiếp Simulator REST API.

Tất cả thao tác phải thông qua SmartCardPort.

Lợi ích:

- Có thể thay simulator bằng PC/SC adapter.

- Có thể mock thẻ khi unit test.

- Không để nghiệp vụ phụ thuộc Java.

- Tập trung xử lý timeout, retry và APDU parsing.

3.6. Crypto Module

Responsibility

- Verify digital signature.

- Validate transaction payload.

- Generate and validate cryptographic challenges.

- Validate card credential.

- Manage key metadata.

- Support NFC payload encryption/decryption where applicable.

Main Components

> crypto/  
> ├── application/  
> │ ├── verify-signature.use-case.ts  
> │ └── validate-challenge.use-case.ts  
> ├── domain/  
> │ ├── signature-verifier.ts  
> │ └── cryptographic-payload.ts  
> └── infrastructure/  
> ├── node-signature-verifier.ts  
> └── secure-random.provider.ts

Important Rules

- Không lưu private key của Java Card.

- Không gửi PIN đến Crypto Module để xử lý thay Applet.

- Không sử dụng card UID làm secret.

- Signature verification phải sử dụng public key được Backend đăng ký.

- Payload phải có canonical serialization.

- Phải kiểm tra challenge, counter và thời hạn.

3.7. Wallet Module

Responsibility

- Create wallet.

- Get wallet balance.

- Get transaction history.

- Post ledger entries.

- Process wallet top-up.

- Process wallet debit/credit.

- Process refund.

- Enforce ledger integrity.

Main Components

> wallet/  
> ├── presentation/  
> │ └── wallets.controller.ts  
> ├── application/  
> │ ├── create-wallet.use-case.ts  
> │ ├── get-wallet.use-case.ts  
> │ ├── post-ledger.use-case.ts  
> │ └── get-wallet-transactions.use-case.ts  
> ├── domain/  
> │ ├── entities/  
> │ ├── services/  
> │ └── repositories/  
> └── infrastructure/  
> └── persistence/

Wallet Rules

> 1\. Không cập nhật balance trực tiếp từ Controller.
>
> 2\. Mọi biến động số dư phải có Ledger Transaction.
>
> 3\. Mọi giao dịch đã post phải cân bằng debit và credit.
>
> 4\. Không sửa/xóa ledger entry đã post.
>
> 5\. Sử dụng database transaction.
>
> 6\. Khóa wallet row khi thực hiện các nghiệp vụ cần kiểm soát số dư đồng thời.

Wallet Module không trực tiếp giao tiếp với Smart Card.

3.8. Payment Module

Responsibility

- Create payment request.

- Generate payment challenge.

- Request card signature.

- Verify payment authorization.

- Complete payment.

- Cancel payment.

- Expire payment.

- Refund payment.

Payment Flow

<img src="../assets/backend-design/media/8c3dbe4e327ca3295ef5a0bb2085f0ffbcc7e8d9.png" style="width:6.5in;height:3.84375in" />

Payment Rules

- Payment phải có trạng thái rõ ràng.

- Mỗi payment có idempotency key.

- Không cho phép hoàn tất hai lần.

- Signature phải gắn với đúng payment payload.

- Challenge chỉ được tiêu thụ một lần.

- Ledger posting và payment completion phải nằm trong cùng một database transaction.

- Nếu xác minh chữ ký thất bại, payment không được ghi sổ.

Cross-module Transaction Design

Payment là module điều phối nghiệp vụ.

Khi hoàn tất thanh toán:

> 1\. Payment lấy dữ liệu yêu cầu.
>
> 2\. Crypto xác minh chữ ký và challenge.
>
> 3\. Payment gọi Wallet để thực hiện posting.
>
> 4\. Wallet thực hiện ghi ledger.
>
> 5\. Payment cập nhật trạng thái giao dịch.

Các bước ghi dữ liệu trong cùng PostgreSQL transaction cần dùng chung transaction context. Không tạo transaction lồng nhau độc lập giữa các module.

Đề xuất dùng một application-level transaction coordinator hoặc Unit of Work abstraction. Các repository liên quan nhận cùng transaction client/context.

Không gọi Simulator hoặc dịch vụ mạng bên ngoài trong lúc đang giữ database transaction.

3.9. NFC Module

Responsibility

- Generate NDEF payload.

- Serialize payload.

- Encrypt payload.

- Verify payload.

- Manage payload version.

- Validate expiration.

Payload Format

> {  
> "version": 1,  
> "algorithm": "AES-256-GCM",  
> "nonce": "base64...",  
> "ciphertext": "base64...",  
> "tag": "base64..."  
> }

Payload có thể được serialize và Base64 để ghi vào NDEF Text Record.

NFC Module không chịu trách nhiệm xác thực danh tính bằng Java Card.

3.10. Audit Module

Responsibility

- Record user actions.

- Record card lifecycle events.

- Record payment events.

- Record security incidents.

- Provide audit query APIs.

Audit logs cần được ghi từ các nghiệp vụ quan trọng.

Không lưu PIN, password, private key, access token hoặc refresh token vào log.

4\. Dependency Rules

4.1. Module Dependency Matrix

| **Caller** | **Allowed Dependencies**                                                                  |
|------------|-------------------------------------------------------------------------------------------|
| Identity   | Common, Database                                                                          |
| Student    | Identity contracts, Common, Database                                                      |
| Card       | Student contracts, Smart Card contracts, Audit contracts                                  |
| Smart Card | Crypto contracts, Simulator adapter                                                       |
| Wallet     | Common, Database                                                                          |
| Payment    | Card contracts, Smart Card contracts, Crypto contracts, Wallet contracts, Audit contracts |
| Crypto     | Common, Database, Node crypto adapter                                                     |
| NFC        | Student contracts, Crypto contracts                                                       |
| Audit      | Database                                                                                  |

Các module không được import repository hoặc entity nội bộ của nhau.

Thay vào đó, chúng giao tiếp qua:

- Application service interface.

- Use case interface.

- Domain contract.

- Event contract.

4.2. Dependency Direction

<img src="../assets/backend-design/media/1df925be6d4e8def8af981b215cd78bb23d4f179.png" style="width:6.5in;height:4.875in" />

Domain không phụ thuộc NestJS, Prisma, HTTP hoặc Simulator.

Infrastructure triển khai các interface mà Application/Domain định nghĩa.

5\. Source Code Structure

5.1. Recommended Folder Structure

> smart-student-card-backend/  
> │  
> ├── src/  
> │ ├── main.ts  
> │ ├── app.module.ts  
> │ │  
> │ ├── common/  
> │ │ ├── decorators/  
> │ │ ├── guards/  
> │ │ ├── interceptors/  
> │ │ ├── filters/  
> │ │ ├── pipes/  
> │ │ ├── exceptions/  
> │ │ ├── interfaces/  
> │ │ └── utils/  
> │ │  
> │ ├── config/  
> │ │ ├── app.config.ts  
> │ │ ├── database.config.ts  
> │ │ ├── auth.config.ts  
> │ │ └── simulator.config.ts  
> │ │  
> │ ├── database/  
> │ │ ├── prisma/  
> │ │ └── database.module.ts  
> │ │  
> │ ├── modules/  
> │ │ ├── identity/  
> │ │ ├── student/  
> │ │ ├── card/  
> │ │ ├── smart-card/  
> │ │ ├── crypto/  
> │ │ ├── wallet/  
> │ │ ├── payment/  
> │ │ ├── nfc/  
> │ │ ├── audit/  
> │ │ └── notification/  
> │ │  
> │ └── integrations/  
> │ └── simulator/  
> │ ├── simulator-http.client.ts  
> │ ├── simulator.dto.ts  
> │ └── simulator.module.ts  
> │  
> ├── prisma/  
> │ ├── schema.prisma  
> │ ├── migrations/  
> │ └── seed.ts  
> │  
> ├── test/  
> │ ├── unit/  
> │ ├── integration/  
> │ └── e2e/  
> │  
> ├── docs/  
> ├── Dockerfile  
> ├── docker-compose.yml  
> ├── package.json  
> ├── tsconfig.json  
> └── .env.example

5.2. Module Internal Structure

Ví dụ Card Module:

> card/  
> ├── card.module.ts  
> │  
> ├── presentation/  
> │ ├── card.controller.ts  
> │ └── dto/  
> │ ├── issue-card.dto.ts  
> │ └── block-card.dto.ts  
> │  
> ├── application/  
> │ ├── use-cases/  
> │ │ ├── issue-card.use-case.ts  
> │ │ ├── provision-card.use-case.ts  
> │ │ ├── activate-card.use-case.ts  
> │ │ └── block-card.use-case.ts  
> │ └── ports/  
> │ └── card.repository.ts  
> │  
> ├── domain/  
> │ ├── entities/  
> │ │ └── card.entity.ts  
> │ ├── enums/  
> │ │ └── card-status.enum.ts  
> │ └── services/  
> │ └── card-lifecycle.service.ts  
> │  
> └── infrastructure/  
> ├── persistence/  
> │ └── prisma-card.repository.ts  
> └── mappers/

Không bắt buộc tạo mọi file ngay từ đầu. Tạo cấu trúc khi module thực sự có nhu cầu.

6\. API Design

6.1. API Convention

Base URL:

> /api/v1

Quy tắc:

- RESTful naming.

- Resource sử dụng danh từ số nhiều.

- JSON request/response.

- UUID cho resource identifier.

- ISO 8601 cho timestamp.

- Pagination dùng page, limit hoặc cursor.

- Validation thực hiện ở DTO.

- Không expose database entity trực tiếp.

6.2. Standard Response

Success:

> {  
> "success": true,  
> "data": {  
> "id": "uuid"  
> },  
> "meta": {  
> "timestamp": "2026-11-05T14:00:00Z"  
> }  
> }

Error:

> {  
> "success": false,  
> "error": {  
> "code": "CARD_NOT_ACTIVE",  
> "message": "Card is not active",  
> "details": null  
> },  
> "meta": {  
> "timestamp": "2026-11-05T14:00:00Z"  
> }  
> }

Các lỗi nghiệp vụ nên sử dụng error code ổn định, không phụ thuộc câu chữ hiển thị.

6.3. API Endpoint Catalog

Authentication

| **Method** | **Endpoint**          | **Description** |
|------------|-----------------------|-----------------|
| POST       | /auth/login           | Login           |
| POST       | /auth/refresh         | Refresh token   |
| POST       | /auth/logout          | Logout          |
| GET        | /auth/me              | Current user    |
| POST       | /auth/change-password | Change password |

Students

| **Method** | **Endpoint**           | **Description** |
|------------|------------------------|-----------------|
| POST       | /students              | Create student  |
| GET        | /students              | List students   |
| GET        | /students/:id          | Student detail  |
| PATCH      | /students/:id          | Update student  |
| POST       | /students/:id/suspend  | Suspend         |
| POST       | /students/:id/graduate | Graduate        |

Cards

| **Method** | **Endpoint**         | **Description** |
|------------|----------------------|-----------------|
| POST       | /cards/issue         | Issue card      |
| GET        | /cards               | List cards      |
| GET        | /cards/:id           | Card detail     |
| POST       | /cards/:id/provision | Provision card  |
| POST       | /cards/:id/activate  | Activate card   |
| POST       | /cards/:id/block     | Block card      |
| POST       | /cards/:id/unblock   | Unblock card    |
| POST       | /cards/:id/revoke    | Revoke card     |
| GET        | /cards/:id/events    | Card history    |

Wallet

| **Method** | **Endpoint**             | **Description**                      |
|------------|--------------------------|--------------------------------------|
| GET        | /wallets/me              | Get wallet                           |
| GET        | /wallets/me/transactions | Transaction history                  |
| GET        | /wallets/:id             | Wallet detail, authorized users only |

Payments

| **Method** | **Endpoint**            | **Description**  |
|------------|-------------------------|------------------|
| POST       | /payments               | Create payment   |
| GET        | /payments/:id           | Payment detail   |
| POST       | /payments/:id/authorize | Submit signature |
| POST       | /payments/:id/cancel    | Cancel payment   |
| POST       | /payments/:id/refund    | Refund payment   |

NFC

| **Method** | **Endpoint**         | **Description**  |
|------------|----------------------|------------------|
| POST       | /nfc/payloads        | Generate payload |
| POST       | /nfc/payloads/verify | Verify payload   |
| GET        | /nfc/payloads/:id    | Payload metadata |

6.4. Pagination

Request:

> GET /api/v1/students?page=1&limit=20&search=SV001

Response:

> {  
> "success": true,  
> "data": \[\],  
> "meta": {  
> "page": 1,  
> "limit": 20,  
> "total": 100,  
> "totalPages": 5  
> }  
> }

Đối với lịch sử giao dịch lớn, nên ưu tiên cursor pagination theo created_at và id.

7\. Simulator Integration Design

7.1. Communication

Backend giao tiếp với Simulator qua HTTP REST trong private network.

> NestJS Backend  
> \|  
> \| HTTP + JSON  
> v  
> Java Simulator Service  
> \|  
> v  
> jCardSim Runtime  
> \|  
> v  
> Java Card Applet

Simulator không được public endpoint quản trị trực tiếp ra Internet.

7.2. Simulator API Contract

| **Method** | **Endpoint**                          | **Purpose**    |
|------------|---------------------------------------|----------------|
| POST       | /api/v1/simulators                    | Create session |
| GET        | /api/v1/simulators/:id/status         | Session status |
| DELETE     | /api/v1/simulators/:id                | Close session  |
| POST       | /api/v1/simulators/:id/applet/install | Install Applet |
| POST       | /api/v1/simulators/:id/apdu           | Transmit APDU  |
| POST       | /api/v1/simulators/:id/reset          | Reset card     |

7.3. APDU Request

> {  
> "command": "00A4040007A0000000010101"  
> }

7.4. APDU Response

> {  
> "data": "",  
> "sw1": "90",  
> "sw2": "00",  
> "statusWord": "9000"  
> }

7.5. Session Management

Mỗi card instance phải có simulator session riêng.

Session cần có:

- Session ID.

- Card ID.

- Simulator instance ID.

- Created time.

- Last activity.

- Status.

- Expiration time.

Simulator session không phải dữ liệu nghiệp vụ authoritative.

Ở MVP, có thể lưu session trong memory của Simulator Service. Backend lưu mapping cần thiết nếu muốn quản lý vòng đời session. Khi Simulator restart, session cũ phải được xem là mất và được tạo lại/provision lại theo quy trình an toàn.

7.6. Timeout & Retry

Đề xuất:

- Timeout riêng cho từng APDU request.

- Retry chỉ với thao tác được xác định là idempotent.

- Không tự động retry lệnh thay đổi trạng thái thẻ nếu chưa biết lệnh trước đó đã được thực thi hay chưa.

- Có correlation ID để truy vết.

- Khi Simulator không phản hồi, trả lỗi SIMULATOR_UNAVAILABLE.

8\. Transaction Management

8.1. Database Transaction Boundary

Các thao tác thay đổi dữ liệu trong PostgreSQL phải nằm trong transaction phù hợp.

Ví dụ thanh toán:

> BEGIN  
>   
> Lock wallet row  
>   
> Validate payment status  
> Validate challenge status  
> Validate available balance  
>   
> Insert ledger transaction  
> Insert debit entry  
> Insert credit entry  
>   
> Update wallet snapshot  
> Mark payment COMPLETED  
> Mark challenge CONSUMED  
>   
> COMMIT

Nếu bất kỳ bước nào lỗi:

> ROLLBACK

8.2. External Service Boundary

Không giữ database transaction trong khi gọi Simulator.

Luồng đúng:

> 1\. Tạo payment và challenge trong database.
>
> 2\. Commit.
>
> 3\. Client tương tác với thẻ.
>
> 4\. Client gửi signature.
>
> 5\. Backend xác minh signature.
>
> 6\. Mở transaction database.
>
> 7\. Kiểm tra trạng thái và ghi ledger.
>
> 8\. Commit.

Việc xác minh chữ ký là thao tác cục bộ trên Backend, không cần gọi Simulator thêm lần nữa nếu chữ ký đã được gửi về.

8.3. Concurrency Control

- Lock wallet khi posting.

- Unique constraint cho idempotency key.

- Unique constraint cho ledger reference.

- Optimistic locking hoặc row locking cho trạng thái payment.

- Challenge chỉ được consume một lần.

- Không dựa vào kiểm tra trạng thái ở application memory.

9\. Security Design

9.1. Authentication

- Password hash bằng Argon2id.

- JWT access token thời hạn ngắn.

- Refresh token rotation.

- Refresh token lưu hash.

- Revoke session khi logout.

- Rate limit login.

9.2. Authorization

RBAC:

> ADMIN  
> ├── student.read  
> ├── student.create  
> ├── student.update  
> ├── card.issue  
> ├── card.block  
> ├── payment.read  
> └── audit.read  
>   
> STUDENT  
> ├── profile.read.self  
> ├── card.read.self  
> ├── wallet.read.self  
> └── payment.create.self

Backend phải kiểm tra quyền truy cập tài nguyên theo owner, không chỉ dựa vào role.

Ví dụ: Student A không thể xem Wallet của Student B bằng cách thay UUID trên URL.

9.3. Smart Card Security

- PIN chỉ được gửi tới thẻ qua APDU.

- Không log PIN.

- Không lưu private key.

- Public key phải được xác minh và gắn với đúng card.

- Signature phải bao gồm transaction context.

- Challenge phải có thời hạn và chỉ sử dụng một lần.

- Counter cần được kiểm tra chống replay.

- Blocked/revoked card không được thực hiện giao dịch.

9.4. Internal Service Security

Simulator API:

- Chỉ truy cập từ private network.

- Có service-to-service authentication.

- Không expose API không cần thiết.

- Validate APDU input.

- Có timeout và request size limit.

- Log request metadata nhưng không log dữ liệu bí mật.

10\. Error Handling

10.1. Error Categories

| **Category**       | **HTTP Status** | **Example**               |
|--------------------|-----------------|---------------------------|
| Validation         | 400             | INVALID_REQUEST           |
| Authentication     | 401             | INVALID_CREDENTIALS       |
| Authorization      | 403             | FORBIDDEN                 |
| Resource Not Found | 404             | CARD_NOT_FOUND            |
| Conflict           | 409             | PAYMENT_ALREADY_COMPLETED |
| Business Rule      | 422             | INSUFFICIENT_BALANCE      |
| Rate Limit         | 429             | TOO_MANY_REQUESTS         |
| Simulator Error    | 502             | SIMULATOR_UNAVAILABLE     |
| External Timeout   | 504             | SIMULATOR_TIMEOUT         |
| Internal Error     | 500             | INTERNAL_SERVER_ERROR     |

10.2. Business Error Codes

Identity

- INVALID_CREDENTIALS

- ACCOUNT_LOCKED

- ACCOUNT_INACTIVE

- REFRESH_TOKEN_REVOKED

Student

- STUDENT_NOT_FOUND

- STUDENT_CODE_ALREADY_EXISTS

- STUDENT_SUSPENDED

Card

- CARD_NOT_FOUND

- CARD_NOT_ACTIVE

- CARD_ALREADY_BLOCKED

- CARD_ALREADY_REVOKED

- CARD_PROVISION_FAILED

Payment

- PAYMENT_NOT_FOUND

- PAYMENT_ALREADY_COMPLETED

- PAYMENT_EXPIRED

- INSUFFICIENT_BALANCE

- INVALID_SIGNATURE

- CHALLENGE_EXPIRED

- CHALLENGE_ALREADY_USED

- INVALID_CARD_COUNTER

Simulator

- SIMULATOR_UNAVAILABLE

- SIMULATOR_SESSION_NOT_FOUND

- APPLET_NOT_INSTALLED

- APDU_EXECUTION_FAILED

- APDU_TIMEOUT

11\. Validation & Logging

11.1. Request Validation

Tất cả request đi qua DTO validation.

Ví dụ:

> export class CreatePaymentDto {  
> @IsUUID()  
> cardId: string;  
>   
> @IsInt()  
> @Min(1)  
> amount: number;  
>   
> @IsString()  
> @MaxLength(100)  
> merchantCode: string;  
> }

Với tiền, cần giới hạn giá trị phù hợp với PostgreSQL BIGINT và xử lý an toàn trong JavaScript. Không sử dụng JavaScript number cho những giá trị có thể vượt giới hạn an toàn Number.MAX_SAFE_INTEGER; nên dùng quy ước integer-safe hoặc BigInt trong tầng domain và serialization.

11.2. Logging

Sử dụng structured JSON logging.

Các trường log cơ bản:

- Timestamp.

- Log level.

- Request ID.

- Correlation ID.

- User ID nếu có.

- Module.

- Action.

- Error code.

- Duration.

Không log:

- Password.

- PIN.

- Private key.

- Access token.

- Refresh token.

- Full signature payload nếu chứa thông tin nhạy cảm.

- Dữ liệu cá nhân không cần thiết.

12\. Testing Strategy

12.1. Unit Testing

Test độc lập:

- Login use case.

- Student validation.

- Card lifecycle.

- APDU response parser.

- Signature verification.

- Challenge validation.

- Wallet balance.

- Ledger posting.

- Payment state transition.

12.2. Integration Testing

Kiểm thử:

- Repository với PostgreSQL test database.

- Authentication và RBAC.

- Wallet và ledger transaction.

- Payment idempotency.

- Concurrent payment.

- Simulator HTTP adapter.

- Timeout và lỗi Simulator.

12.3. End-to-End Testing

Các kịch bản chính:

> 1\. Admin đăng nhập.
>
> 2\. Admin tạo sinh viên.
>
> 3\. Admin phát hành thẻ.
>
> 4\. Backend tạo Simulator session.
>
> 5\. Backend provision Applet.
>
> 6\. Applet sinh key pair.
>
> 7\. Backend lưu public key.
>
> 8\. Admin kích hoạt thẻ.
>
> 9\. Student đăng nhập.
>
> 10\. Student tạo payment.
>
> 11\. Thẻ xác thực PIN và ký giao dịch.
>
> 12\. Backend verify signature.
>
> 13\. Backend ghi ledger.
>
> 14\. Student xem kết quả thanh toán.

13\. Environment & Deployment

13.1. Environment Variables

> NODE_ENV=development  
> PORT=3000  
>   
> DATABASE_URL=postgresql://user:password@localhost:5432/smart_student_card  
>   
> JWT_ACCESS_SECRET=  
> JWT_REFRESH_SECRET=  
>   
> SIMULATOR_BASE_URL=http://smart-card-simulator:8080  
> SIMULATOR_API_KEY=  
>   
> CORS_ORIGINS=http://localhost:3001

Secret thực tế phải được quản lý qua secret manager hoặc môi trường triển khai, không commit vào Git.

13.2. Docker Compose

> services:  
> backend:  
> build: ./backend  
> ports:  
> - "3000:3000"  
> depends_on:  
> postgres:  
> condition: service_healthy  
> simulator:  
> condition: service_started  
>   
> simulator:  
> build: ./simulator  
> expose:  
> - "8080"  
>   
> postgres:  
> image: postgres:17  
> environment:  
> POSTGRES_DB: smart_student_card  
> POSTGRES_USER: app  
> POSTGRES_PASSWORD: \${DB_PASSWORD}  
> volumes:  
> - postgres_data:/var/lib/postgresql/data  
> healthcheck:  
> test: \["CMD-SHELL", "pg_isready -U app"\]  
> interval: 5s  
> timeout: 5s  
> retries: 5  
>   
> volumes:  
> postgres_data:

Đây là cấu hình minh họa cho môi trường phát triển. Production cần secret management, network isolation, backup, health checks và migration job riêng.

13.3. Deployment Components

| **Component** | **Deployment**               |
|---------------|------------------------------|
| Backend       | Docker container             |
| Simulator     | Docker container             |
| PostgreSQL    | Dedicated database/container |
| Admin         | Web deployment               |
| Flutter       | Android/iOS application      |

Backend và Simulator cần có health check riêng. Backend vẫn có thể khởi động khi Simulator tạm thời unavailable, nhưng các nghiệp vụ cần Smart Card phải trả lỗi phù hợp.

14\. Development Roadmap

| **Phase** | **Task**               | **Deliverable**                         |
|-----------|------------------------|-----------------------------------------|
| 1         | NestJS foundation      | Project structure, config, health check |
| 2         | Database integration   | Prisma schema, migration, seed          |
| 3         | Identity               | Login, JWT, RBAC                        |
| 4         | Student                | CRUD and search                         |
| 5         | Simulator integration  | HTTP adapter and session management     |
| 6         | Card management        | Issue, provision, activate, block       |
| 7         | Java Card integration  | APDU and signature verification         |
| 8         | Wallet                 | Ledger and balance                      |
| 9         | Payment                | Challenge, signature, settlement        |
| 10        | Audit and Security     | Audit log, security events              |
| 11        | NFC extension          | NDEF payload                            |
| 12        | Testing and Deployment | E2E, Docker, documentation              |

15\. Architecture Decision Records

ADR-001: Modular Monolith

**Decision:** Use NestJS Modular Monolith.

**Reason:**

- MVP có quy mô vừa phải.

- Dễ triển khai và debug.

- Dễ chia module theo domain.

- Tránh chi phí vận hành microservices.

ADR-002: Simulator as Independent Service

**Decision:** Run Java + jCardSim as a separate REST service.

**Reason:**

- Runtime khác Backend.

- Tách biệt lifecycle.

- Dễ thay simulator bằng physical card adapter.

- Có thể kiểm thử độc lập.

ADR-003: SmartCardPort Abstraction

**Decision:** Backend chỉ giao tiếp với thẻ thông qua SmartCardPort.

**Reason:**

- Không phụ thuộc jCardSim.

- Dễ thay đổi implementation.

- Dễ mock trong testing.

ADR-004: Backend Ledger as Source of Truth

**Decision:** Backend quản lý số dư và giao dịch.

**Reason:**

- Dễ kiểm toán.

- Bảo đảm consistency.

- Không phụ thuộc trạng thái simulator.

- Phù hợp MVP online wallet.

ADR-005: Private Key Remains on Card

**Decision:** Private key được tạo và giữ trong Java Card Applet.

**Reason:**

- Thể hiện đúng vai trò của Smart Card.

- Giảm rủi ro lộ private key từ Backend.

- Backend chỉ cần public key để xác minh.

ADR-006: ORM

**Decision:** Prisma is proposed.

**Status:** Pending confirmation.

16\. Definition of Done

Backend MVP được xem là hoàn thành khi:

- NestJS project có cấu trúc module rõ ràng.

- PostgreSQL kết nối và migration hoạt động.

- Authentication và RBAC hoạt động.

- Admin tạo và quản lý sinh viên.

- Backend phát hành và quản lý thẻ.

- Backend giao tiếp Simulator qua REST.

- Backend gửi và nhận APDU.

- Backend xác minh chữ ký từ Java Card.

- Wallet sử dụng double-entry ledger.

- Payment có challenge và idempotency.

- Payment và ledger được xử lý atomic.

- Audit log hoạt động.

- Có unit, integration và E2E tests.

- Có Docker deployment và API documentation.

17\. Conclusion

Backend là trung tâm điều phối nghiệp vụ của Smart Student Card.

Kiến trúc được thiết kế theo hướng:

> 1\. NestJS Modular Monolith quản lý nghiệp vụ.
>
> 2\. PostgreSQL lưu dữ liệu authoritative.
>
> 3\. Smart Card Simulator là service Java độc lập.
>
> 4\. SmartCardPort tách biệt Backend khỏi công nghệ mô phỏng.
>
> 5\. Java Card giữ private key và thực hiện ký.
>
> 6\. Crypto Module xác minh chữ ký.
>
> 7\. Wallet Module quản lý ledger.
>
> 8\. Payment Module điều phối giao dịch.

Thiết kế này cho phép phát triển MVP bằng jCardSim, sau đó mở rộng sang thẻ Java Card vật lý mà không phải thay đổi toàn bộ Backend.

**End of Document — Backend Design v1.0**
