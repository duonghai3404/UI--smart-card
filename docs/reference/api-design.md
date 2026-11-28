> **Nguồn gốc:** [API DESIGN DOCUMENT.docx](https://docs.google.com/document/d/1_jrl1FVUhUYjPHh7ck4g9VKw7Rcl0arl/edit)  
> **Loại:** Nội dung tự động chuyển từ `.docx` sang Markdown; bản gốc tại `../source-docx/`.  
> **Lưu ý:** Có thể cần đối chiếu bản gốc đối với bảng phức tạp, hình vẽ và định dạng đặc biệt.

SMART STUDENT CARD

API DESIGN DOCUMENT

**Version:** 1.0  
**Status:** Draft  
**API Standard:** REST + OpenAPI 3.1  
**Backend:** NestJS Modular Monolith  
**Database:** PostgreSQL  
**Simulator:** Java + jCardSim  
**Clients:** Flutter Student App, Next.js Admin Web

1\. Overview

1.1. Purpose

Tài liệu định nghĩa API Contract giữa các thành phần của hệ thống Smart Student Card.

Mục tiêu:

- Chuẩn hóa REST API.

- Định nghĩa request/response schema.

- Định nghĩa authentication và authorization.

- Chuẩn hóa error response và error code.

- Định nghĩa API cho Student, Card, Wallet, Payment và Transaction.

- Định nghĩa internal API giữa Backend và Simulator Service.

- Làm cơ sở tạo OpenAPI Specification và generate client SDK.

1.2. API Architecture

> Flutter Student App ─────┐  
> │  
> Next.js Admin Web ───────┼──\> NestJS Backend  
> │ │  
> │ ├── Identity Module  
> │ ├── Student Module  
> │ ├── Card Module  
> │ ├── Wallet Module  
> │ ├── Payment Module  
> │ ├── Transaction Module  
> │ ├── Smart Card Module  
> │ └── Audit Module  
> │ │  
> │ ▼  
> │ PostgreSQL  
> │  
> └── Card Interaction Channel  
> │  
> ▼  
> Java Card Simulator

Backend cung cấp Public API cho Client.

Simulator Service cung cấp Internal API cho các hoạt động quản lý virtual card và provisioning. Kênh truyền APDU/PIN cần được thiết kế riêng để tránh Backend nhận hoặc ghi log PIN plaintext.

1.3. API Classification

| **API Type** | **Consumer**      | **Purpose**                |
|--------------|-------------------|----------------------------|
| Public API   | Flutter           | Student operations         |
| Admin API    | Next.js           | Administrative operations  |
| Internal API | Backend           | Simulator integration      |
| Callback API | Internal services | Event notification nếu cần |

Public API và Admin API có thể cùng sử dụng một NestJS API Gateway nhưng phải phân quyền theo role và permission.

2\. API Conventions

2.1. Base URL

Development:

> http://localhost:3000/api/v1

Production:

> https://api.example.com/api/v1

Internal Simulator API:

> http://simulator-service:8080/internal/v1

Không expose Internal API ra Internet.

2.2. HTTP Methods

| **Method** | **Purpose**                         |
|------------|-------------------------------------|
| GET        | Lấy dữ liệu                         |
| POST       | Tạo resource hoặc thực hiện action  |
| PATCH      | Cập nhật một phần                   |
| PUT        | Thay thế toàn bộ resource           |
| DELETE     | Xóa resource nếu nghiệp vụ cho phép |

Đối với Card, Payment và Ledger, ưu tiên action endpoint thay vì cho phép cập nhật tùy ý trạng thái bằng PATCH.

Ví dụ:

> POST /cards/{cardId}/suspend  
> POST /cards/{cardId}/provision  
> POST /payments/{paymentId}/authorize

2.3. Naming Convention

- URL sử dụng kebab-case.

- JSON field sử dụng camelCase.

- Enum sử dụng UPPER_SNAKE_CASE.

- ID sử dụng UUID.

- Timestamp sử dụng ISO 8601 UTC.

- Amount trong JSON sử dụng string để tránh sai lệch số nguyên lớn.

Ví dụ:

> {  
> "paymentId": "8bbf7a12-8e84-4a11-9f27-123456789abc",  
> "amount": "100000",  
> "currency": "VND",  
> "createdAt": "2026-11-06T14:30:00Z"  
> }

2.4. Common Headers

| **Header**      | **Required**                      | **Description**              |
|-----------------|-----------------------------------|------------------------------|
| Authorization   | Yes, except public auth endpoints | Bearer token                 |
| Content-Type    | Yes for request body              | application/json             |
| Accept          | Recommended                       | application/json             |
| X-Request-Id    | Optional                          | Client request identifier    |
| Idempotency-Key | Required for payment creation     | Duplicate request protection |

Backend tự tạo requestId nếu Client không gửi.

2.5. Date and Time

Tất cả timestamp API sử dụng ISO 8601 UTC.

Ví dụ:

> 2026-11-06T14:30:00.000Z

Không sử dụng local time hoặc Unix timestamp dạng giây trong JSON API thông thường.

Riêng binary APDU payload vẫn sử dụng Unix timestamp 64-bit theo APDU Specification.

3\. Common Response Format

3.1. Success Response

Các API trả về JSON envelope thống nhất:

> {  
> "success": true,  
> "data": {  
> "id": "8bbf7a12-8e84-4a11-9f27-123456789abc"  
> },  
> "meta": {  
> "requestId": "req_01JXYZ123"  
> }  
> }

3.2. List Response

> {  
> "success": true,  
> "data": \[  
> {  
> "id": "8bbf7a12-8e84-4a11-9f27-123456789abc",  
> "name": "Nguyen Van A"  
> }  
> \],  
> "meta": {  
> "requestId": "req_01JXYZ123",  
> "pagination": {  
> "page": 1,  
> "limit": 20,  
> "totalItems": 100,  
> "totalPages": 5  
> }  
> }  
> }

3.3. Error Response

> {  
> "success": false,  
> "error": {  
> "code": "CARD_NOT_FOUND",  
> "message": "Card was not found",  
> "details": null  
> },  
> "meta": {  
> "requestId": "req_01JXYZ123"  
> }  
> }

Quy tắc:

- code là mã lỗi ổn định.

- message phục vụ debug hoặc hiển thị mặc định.

- details chứa thông tin lỗi có cấu trúc, không chứa secret.

- Client nên xử lý theo code, không phụ thuộc vào message.

- Không trả stack trace trong production.

3.4. Validation Error

> {  
> "success": false,  
> "error": {  
> "code": "VALIDATION_ERROR",  
> "message": "Request validation failed",  
> "details": {  
> "fields": \[  
> {  
> "field": "amount",  
> "reason": "Must be a positive integer"  
> },  
> {  
> "field": "currency",  
> "reason": "Unsupported currency"  
> }  
> \]  
> }  
> },  
> "meta": {  
> "requestId": "req_01JXYZ123"  
> }  
> }

3.5. Pagination

Query parameters:

| **Parameter** | **Default** | **Description** |
|---------------|-------------|-----------------|
| page          | 1           | Page number     |
| limit         | 20          | Items per page  |
| sortBy        | createdAt   | Sorting field   |
| sortOrder     | DESC        | ASC / DESC      |

Ví dụ:

> GET /api/v1/transactions?page=1&limit=20&sortBy=createdAt&sortOrder=DESC

Backend phải giới hạn limit tối đa, đề xuất 100.

3.6. Filtering

Ví dụ:

> GET /api/v1/cards?status=ACTIVE&studentId={studentId}  
> GET /api/v1/transactions?type=PAYMENT&from=2026-11-01&to=2026-11-30

Chỉ cho phép filter theo các field được định nghĩa trong từng endpoint.

4\. Authentication API

Base path:

> /api/v1/auth

4.1. Login

POST /auth/login

Request:

> {  
> "username": "student001",  
> "password": "password"  
> }

Response 200 OK:

> {  
> "success": true,  
> "data": {  
> "accessToken": "eyJhbGciOi...",  
> "refreshToken": "opaque-refresh-token",  
> "tokenType": "Bearer",  
> "expiresIn": 900,  
> "user": {  
> "id": "f06b2d5a-9d41-4f0d-8f28-123456789abc",  
> "username": "student001",  
> "roles": \[  
> "STUDENT"  
> \]  
> }  
> },  
> "meta": {  
> "requestId": "req_01JXYZ123"  
> }  
> }

Quy ước:

- Access token đề xuất 15 phút.

- Refresh token có thể revoke.

- Refresh token không lưu plaintext trong database.

- Với Web, ưu tiên refresh token trong Secure HttpOnly Cookie.

- Với Flutter, sử dụng secure platform storage.

4.2. Refresh Token

POST /auth/refresh

Request:

> {  
> "refreshToken": "opaque-refresh-token"  
> }

Response: tương tự Login.

Nếu sử dụng Cookie, request body có thể không cần refreshToken.

Áp dụng refresh token rotation và phát hiện việc sử dụng lại token đã bị rotate.

4.3. Logout

POST /auth/logout

Request:

> {  
> "refreshToken": "opaque-refresh-token"  
> }

Response:

> {  
> "success": true,  
> "data": {  
> "loggedOut": true  
> },  
> "meta": {  
> "requestId": "req_01JXYZ123"  
> }  
> }

4.4. Get Current User

GET /auth/me

Response:

> {  
> "success": true,  
> "data": {  
> "id": "f06b2d5a-9d41-4f0d-8f28-123456789abc",  
> "username": "student001",  
> "roles": \[  
> "STUDENT"  
> \],  
> "permissions": \[  
> "student:read:self",  
> "payment:create"  
> \]  
> },  
> "meta": {  
> "requestId": "req_01JXYZ123"  
> }  
> }

5\. Student API

Base path:

> /api/v1/students

5.1. Get My Student Profile

GET /students/me

Permission: student:read:self

Response:

> {  
> "success": true,  
> "data": {  
> "id": "f06b2d5a-9d41-4f0d-8f28-123456789abc",  
> "studentCode": "SV20260001",  
> "fullName": "Nguyen Van A",  
> "email": "student@example.edu.vn",  
> "faculty": "Information Technology",  
> "major": "Software Engineering",  
> "className": "SE01",  
> "status": "ACTIVE"  
> },  
> "meta": {  
> "requestId": "req_01JXYZ123"  
> }  
> }

5.2. Get Student Detail

GET /students/{studentId}

Permission: student:read:any

Response: tương tự Student Profile.

5.3. Create Student

POST /students

Permission: student:create

Request:

> {  
> "studentCode": "SV20260001",  
> "fullName": "Nguyen Van A",  
> "email": "student@example.edu.vn",  
> "faculty": "Information Technology",  
> "major": "Software Engineering",  
> "className": "SE01"  
> }

Response: 201 Created.

5.4. Update Student

PATCH /students/{studentId}

Permission: student:update

Request:

> {  
> "email": "new-email@example.edu.vn",  
> "className": "SE02"  
> }

Response: 200 OK.

5.5. List Students

GET /students

Permission: student:read:any

Query:

> ?page=1&limit=20&keyword=SV2026&status=ACTIVE

Response: paginated Student list.

6\. Card Management API

Base path:

> /api/v1/cards

6.1. List Cards

GET /cards

Permission: card:read:any

Query:

> ?page=1&limit=20&status=ACTIVE&studentId={studentId}

Response:

> {  
> "success": true,  
> "data": \[  
> {  
> "id": "7ccf6e11-0a41-42b9-9a23-123456789abc",  
> "cardNumber": "SSC-2026-000001",  
> "studentId": "f06b2d5a-9d41-4f0d-8f28-123456789abc",  
> "cardType": "VIRTUAL",  
> "status": "ACTIVE",  
> "issuedAt": "2026-11-06T10:00:00Z"  
> }  
> \],  
> "meta": {  
> "requestId": "req_01JXYZ123",  
> "pagination": {  
> "page": 1,  
> "limit": 20,  
> "totalItems": 1,  
> "totalPages": 1  
> }  
> }  
> }

6.2. Get Card Detail

GET /cards/{cardId}

Permission:

- Student: card:read:self

- Admin: card:read:any

Response:

> {  
> "success": true,  
> "data": {  
> "id": "7ccf6e11-0a41-42b9-9a23-123456789abc",  
> "cardNumber": "SSC-2026-000001",  
> "studentId": "f06b2d5a-9d41-4f0d-8f28-123456789abc",  
> "cardType": "VIRTUAL",  
> "status": "ACTIVE",  
> "credential": {  
> "algorithm": "ECDSA",  
> "curve": "secp256r1",  
> "keyVersion": 1,  
> "status": "ACTIVE",  
> "fingerprint": "sha256:..."  
> },  
> "issuedAt": "2026-11-06T10:00:00Z"  
> },  
> "meta": {  
> "requestId": "req_01JXYZ123"  
> }  
> }

Không trả private key hoặc thông tin nội bộ của Applet.

6.3. Create Card

POST /cards

Permission: card:create

Request:

> {  
> "studentId": "f06b2d5a-9d41-4f0d-8f28-123456789abc",  
> "cardType": "VIRTUAL"  
> }

Response 201 Created:

> {  
> "success": true,  
> "data": {  
> "id": "7ccf6e11-0a41-42b9-9a23-123456789abc",  
> "cardNumber": "SSC-2026-000001",  
> "studentId": "f06b2d5a-9d41-4f0d-8f28-123456789abc",  
> "cardType": "VIRTUAL",  
> "status": "PENDING"  
> },  
> "meta": {  
> "requestId": "req_01JXYZ123"  
> }  
> }

6.4. Provision Card

POST /cards/{cardId}/provision

Permission: card:provision

Request:

> {  
> "provisioningMode": "GENERATE_KEY_PAIR"  
> }

Response 202 Accepted:

> {  
> "success": true,  
> "data": {  
> "operationId": "2e20f15e-4c5b-4a29-bf8c-123456789abc",  
> "cardId": "7ccf6e11-0a41-42b9-9a23-123456789abc",  
> "status": "PROCESSING"  
> },  
> "meta": {  
> "requestId": "req_01JXYZ123"  
> }  
> }

Provisioning có thể là một operation bất đồng bộ. Client kiểm tra trạng thái bằng operation ID hoặc Card Detail.

6.5. Suspend Card

POST /cards/{cardId}/suspend

Permission: card:suspend

Request:

> {  
> "reason": "LOST_CARD",  
> "note": "Student reported lost card"  
> }

Response:

> {  
> "success": true,  
> "data": {  
> "cardId": "7ccf6e11-0a41-42b9-9a23-123456789abc",  
> "status": "SUSPENDED",  
> "suspendedAt": "2026-11-06T10:30:00Z"  
> },  
> "meta": {  
> "requestId": "req_01JXYZ123"  
> }  
> }

6.6. Terminate Card

POST /cards/{cardId}/terminate

Permission: card:terminate

Request:

> {  
> "reason": "REPLACED"  
> }

Response: Card chuyển sang TERMINATED.

Đây là thao tác không thể đảo ngược trong MVP.

6.7. Get My Cards

GET /cards/me

Permission: card:read:self

Trả danh sách Card được liên kết với Student hiện tại.

7\. Card Interaction API

7.1. Design Principle

API này quản lý phiên tương tác với virtual card.

Cần phân biệt:

- Backend API quản lý quyền và cấp interaction ticket.

- Simulator Service thực thi APDU.

- PIN phải được truyền qua kênh tương tác thẻ được kiểm soát, không đi qua API Payment hoặc được ghi vào Backend log.

- Với thẻ vật lý, Client sử dụng NFC/PC-SC transport phù hợp.

Đối với Simulator MVP, có thể cấp một short-lived interaction ticket cho Client kết nối đến Simulator Gateway. Ticket chỉ được phép truy cập đúng Card và session đã được cấp.

7.2. Create Interaction Session

POST /cards/{cardId}/interaction-sessions

Permission: card:interact:self

Request:

> {  
> "transport": "VIRTUAL"  
> }

Response:

> {  
> "success": true,  
> "data": {  
> "sessionId": "2cde5f0e-0c8b-4c12-8f30-123456789abc",  
> "cardId": "7ccf6e11-0a41-42b9-9a23-123456789abc",  
> "transport": "VIRTUAL",  
> "channelUrl": "wss://simulator.example.com/card-channel",  
> "interactionToken": "short-lived-scoped-token",  
> "expiresAt": "2026-11-06T14:35:00Z"  
> },  
> "meta": {  
> "requestId": "req_01JXYZ123"  
> }  
> }

channelUrl và interactionToken chỉ được cấp khi Card có quyền sử dụng.

Yêu cầu bảo mật:

- Token có thời hạn ngắn.

- Token chỉ gắn với một Card và một Session.

- Không cho phép truy cập APDU của Card khác.

- Không log PIN hoặc APDU nhạy cảm.

- Không sử dụng token này thay cho User Access Token.

Đây là đề xuất giao tiếp cho virtual simulator; cần chốt transport implementation trong Simulator Design.

7.3. Close Interaction Session

DELETE /cards/{cardId}/interaction-sessions/{sessionId}

Response:

> {  
> "success": true,  
> "data": {  
> "sessionId": "2cde5f0e-0c8b-4c12-8f30-123456789abc",  
> "status": "CLOSED"  
> },  
> "meta": {  
> "requestId": "req_01JXYZ123"  
> }  
> }

Không cung cấp API public để đọc private key hoặc dump toàn bộ Card Memory.

8\. Wallet API

Base path:

> /api/v1/wallets

8.1. Get My Wallet

GET /wallets/me

Permission: wallet:read:self

Response:

> {  
> "success": true,  
> "data": {  
> "id": "f63f7f20-48ad-4ec3-b9f0-123456789abc",  
> "currency": "VND",  
> "balance": "1500000",  
> "status": "ACTIVE"  
> },  
> "meta": {  
> "requestId": "req_01JXYZ123"  
> }  
> }

8.2. Get Wallet Detail

GET /wallets/{walletId}

Permission:

- wallet:read:self

- wallet:read:any

Response tương tự Get My Wallet.

8.3. Get Wallet Transactions

GET /wallets/{walletId}/transactions

Query:

> ?page=1&limit=20&type=PAYMENT

Response: paginated ledger transaction list.

8.4. Top Up Wallet

POST /wallets/{walletId}/top-ups

Permission: wallet:topup

Request:

> {  
> "amount": "500000",  
> "currency": "VND",  
> "paymentMethod": "ADMIN_ADJUSTMENT",  
> "reference": "TOPUP-2026-001"  
> }

Response 201 Created:

> {  
> "success": true,  
> "data": {  
> "transactionId": "1bfe23b3-3cc1-4e23-8a5f-123456789abc",  
> "walletId": "f63f7f20-48ad-4ec3-b9f0-123456789abc",  
> "amount": "500000",  
> "currency": "VND",  
> "type": "TOP_UP",  
> "status": "COMPLETED"  
> },  
> "meta": {  
> "requestId": "req_01JXYZ123"  
> }  
> }

Nếu tích hợp payment gateway sau này, không được coi request từ Client là bằng chứng thanh toán. Backend phải xác minh webhook hoặc kết quả từ payment provider.

9\. Payment API

Base path:

> /api/v1/payments

Đây là nhóm API quan trọng nhất của hệ thống.

9.1. Payment Flow

> Flutter App  
> \|  
> \| 1. Create Payment  
> v  
> Backend  
> \|  
> \| 2. Create Challenge  
> \| 3. Store PENDING Payment  
> v  
> Flutter App  
> \|  
> \| 4. Interact with Card  
> \| 5. PIN Verification  
> \| 6. Sign Transaction  
> v  
> Java Card / Simulator  
> \|  
> \| 7. Signature + Counter  
> v  
> Flutter App  
> \|  
> \| 8. Submit Authorization  
> v  
> Backend  
> \|  
> \| 9. Verify Signature  
> \| 10. Anti-Replay  
> \| 11. Ledger Posting  
> v  
> PostgreSQL

9.2. Create Payment

POST /payments

Permission: payment:create

Headers:

> Authorization: Bearer \<token\>  
> Idempotency-Key: 8a7a0e8e-7f0d-4b2e-9a9a-123456789abc

Request:

> {  
> "cardId": "7ccf6e11-0a41-42b9-9a23-123456789abc",  
> "merchantId": "2b1b9b10-8f7e-4f5d-9b4c-123456789abc",  
> "amount": "100000",  
> "currency": "VND",  
> "description": "Canteen payment"  
> }

Response 201 Created:

> {  
> "success": true,  
> "data": {  
> "paymentId": "8bbf7a12-8e84-4a11-9f27-123456789abc",  
> "cardId": "7ccf6e11-0a41-42b9-9a23-123456789abc",  
> "merchantId": "2b1b9b10-8f7e-4f5d-9b4c-123456789abc",  
> "amount": "100000",  
> "currency": "VND",  
> "status": "PENDING",  
> "challenge": {  
> "value": "base64url-encoded-32-byte-challenge",  
> "expiresAt": "2026-11-06T14:35:00Z"  
> },  
> "signingPayload": {  
> "version": 1,  
> "domain": "SSC:PAYMENT:V1",  
> "paymentId": "8bbf7a12-8e84-4a11-9f27-123456789abc",  
> "cardId": "7ccf6e11-0a41-42b9-9a23-123456789abc",  
> "amount": "100000",  
> "currency": "VND",  
> "merchantHash": "base64url-encoded-sha256",  
> "challenge": "base64url-encoded-32-byte-challenge",  
> "expiresAt": 1793975700  
> }  
> },  
> "meta": {  
> "requestId": "req_01JXYZ123"  
> }  
> }

Lưu ý:

- amount là string ở JSON API.

- expiresAt trong JSON là Unix seconds để map sang APDU payload.

- merchantHash được Backend tính từ canonical merchant identifier.

- Client không được tự thay đổi các field này.

- Binary serialization phải tuân theo APDU Specification.

9.3. Authorize Payment

POST /payments/{paymentId}/authorize

Permission: payment:authorize:self

Request:

> {  
> "cardId": "7ccf6e11-0a41-42b9-9a23-123456789abc",  
> "counter": 125,  
> "signatureAlgorithm": "ECDSA_P256_SHA256",  
> "signatureFormat": "P1363",  
> "signature": "base64url-encoded-64-byte-signature"  
> }

Response 200 OK:

> {  
> "success": true,  
> "data": {  
> "paymentId": "8bbf7a12-8e84-4a11-9f27-123456789abc",  
> "status": "COMPLETED",  
> "amount": "100000",  
> "currency": "VND",  
> "transactionId": "1bfe23b3-3cc1-4e23-8a5f-123456789abc",  
> "completedAt": "2026-11-06T14:31:00Z"  
> },  
> "meta": {  
> "requestId": "req_01JXYZ123"  
> }  
> }

Nếu giao dịch cần xử lý bất đồng bộ, có thể trả 202 Accepted với trạng thái PROCESSING. Tuy nhiên MVP nên ưu tiên xử lý đồng bộ trong giới hạn thời gian hợp lý.

Backend phải:

> 1\. Tìm Payment.
>
> 2\. Kiểm tra Card và Credential.
>
> 3\. Kiểm tra Payment còn PENDING.
>
> 4\. Kiểm tra Challenge còn hạn và chưa sử dụng.
>
> 5\. Tái tạo canonical payload từ dữ liệu đã lưu.
>
> 6\. Xác minh chữ ký.
>
> 7\. Kiểm tra Counter.
>
> 8\. Thực hiện atomic ledger posting.
>
> 9\. Đánh dấu Payment COMPLETED.

Không nhận amount, merchantHash hoặc challenge từ request authorize làm nguồn dữ liệu chuẩn.

9.4. Get Payment Detail

GET /payments/{paymentId}

Permission:

- payment:read:self

- payment:read:any

Response:

> {  
> "success": true,  
> "data": {  
> "paymentId": "8bbf7a12-8e84-4a11-9f27-123456789abc",  
> "cardId": "7ccf6e11-0a41-42b9-9a23-123456789abc",  
> "amount": "100000",  
> "currency": "VND",  
> "status": "COMPLETED",  
> "transactionId": "1bfe23b3-3cc1-4e23-8a5f-123456789abc",  
> "createdAt": "2026-11-06T14:30:00Z",  
> "completedAt": "2026-11-06T14:31:00Z"  
> },  
> "meta": {  
> "requestId": "req_01JXYZ123"  
> }  
> }

9.5. Cancel Payment

POST /payments/{paymentId}/cancel

Permission: payment:cancel:self

Request:

> {  
> "reason": "USER_CANCELLED"  
> }

Response:

> {  
> "success": true,  
> "data": {  
> "paymentId": "8bbf7a12-8e84-4a11-9f27-123456789abc",  
> "status": "CANCELLED"  
> },  
> "meta": {  
> "requestId": "req_01JXYZ123"  
> }  
> }

Chỉ cho phép cancel nếu Payment chưa hoàn tất.

9.6. List Payments

GET /payments

Query:

> ?page=1&limit=20&status=COMPLETED&from=2026-11-01&to=2026-11-30

10\. Transaction API

Base path:

> /api/v1/transactions

10.1. List My Transactions

GET /transactions/me

Permission: transaction:read:self

Query:

> ?page=1&limit=20&type=PAYMENT

Response:

> {  
> "success": true,  
> "data": \[  
> {  
> "id": "1bfe23b3-3cc1-4e23-8a5f-123456789abc",  
> "type": "PAYMENT",  
> "amount": "100000",  
> "currency": "VND",  
> "direction": "DEBIT",  
> "status": "COMPLETED",  
> "description": "Canteen payment",  
> "createdAt": "2026-11-06T14:31:00Z"  
> }  
> \],  
> "meta": {  
> "requestId": "req_01JXYZ123",  
> "pagination": {  
> "page": 1,  
> "limit": 20,  
> "totalItems": 1,  
> "totalPages": 1  
> }  
> }  
> }

10.2. Get Transaction Detail

GET /transactions/{transactionId}

Permission:

- transaction:read:self

- transaction:read:any

Response bao gồm thông tin nghiệp vụ cần thiết, không trả toàn bộ nội dung nội bộ của ledger entries cho Student.

10.3. Admin Transaction Search

GET /admin/transactions

Permission: transaction:read:any

Query hỗ trợ:

- Student ID.

- Card ID.

- Payment ID.

- Transaction type.

- Date range.

- Status.

11\. Admin API

Base path:

> /api/v1/admin

Nhóm API dành cho thao tác quản trị có thể được tổ chức riêng để dễ phân quyền.

11.1. Dashboard Summary

GET /admin/dashboard/summary

Permission: dashboard:read

Response:

> {  
> "success": true,  
> "data": {  
> "totalStudents": 1200,  
> "activeCards": 1150,  
> "suspendedCards": 10,  
> "totalTransactionsToday": 320,  
> "totalPaymentAmountToday": "15000000"  
> },  
> "meta": {  
> "requestId": "req_01JXYZ123"  
> }  
> }

Các số liệu thống kê chỉ mang tính minh họa.

11.2. Card Security Events

GET /admin/security-events

Permission: security-event:read

Query:

> ?page=1&limit=20&severity=HIGH&eventType=REPLAY_ATTACK_DETECTED

11.3. Card Credential History

GET /admin/cards/{cardId}/credentials

Permission: card:credential:read

Response:

> {  
> "success": true,  
> "data": \[  
> {  
> "id": "d8b4c60f-bc1e-4d9b-aab0-123456789abc",  
> "algorithm": "ECDSA",  
> "curve": "secp256r1",  
> "keyVersion": 1,  
> "fingerprint": "sha256:...",  
> "status": "ACTIVE",  
> "createdAt": "2026-11-06T10:00:00Z"  
> }  
> \],  
> "meta": {  
> "requestId": "req_01JXYZ123"  
> }  
> }

Không bao giờ trả private key.

12\. Simulator Internal API

Base path:

> /internal/v1

Chỉ Backend được phép truy cập.

12.1. Create Virtual Card Instance

POST /simulator/cards

Request:

> {  
> "cardId": "7ccf6e11-0a41-42b9-9a23-123456789abc",  
> "appletVersion": "1.0.0"  
> }

Response:

> {  
> "success": true,  
> "data": {  
> "simulatorCardId": "sim-card-001",  
> "cardId": "7ccf6e11-0a41-42b9-9a23-123456789abc",  
> "status": "CREATED"  
> },  
> "meta": {  
> "requestId": "req_internal_001"  
> }  
> }

12.2. Provision Virtual Card

POST /simulator/cards/{cardId}/provision

Request:

> {  
> "operation": "GENERATE_KEY_PAIR"  
> }

Response:

> {  
> "success": true,  
> "data": {  
> "cardId": "7ccf6e11-0a41-42b9-9a23-123456789abc",  
> "status": "PROVISIONED",  
> "publicKey": {  
> "algorithm": "ECDSA",  
> "curve": "secp256r1",  
> "format": "X509_SPKI",  
> "value": "base64-encoded-public-key"  
> }  
> },  
> "meta": {  
> "requestId": "req_internal_001"  
> }  
> }

Không trả private key.

12.3. Get Simulator Session

GET /simulator/sessions/{sessionId}

Response:

> {  
> "success": true,  
> "data": {  
> "sessionId": "2cde5f0e-0c8b-4c12-8f30-123456789abc",  
> "cardId": "7ccf6e11-0a41-42b9-9a23-123456789abc",  
> "status": "ACTIVE",  
> "expiresAt": "2026-11-06T14:35:00Z"  
> },  
> "meta": {  
> "requestId": "req_internal_001"  
> }  
> }

12.4. Internal API Security

- Service-to-service authentication.

- Private network.

- Không dùng Student Access Token.

- Không log APDU chứa PIN.

- Không expose private key.

- Không cho phép Client gọi internal endpoint.

- Giới hạn quyền theo operation.

13\. Error Code Specification

13.1. Error Code Format

Quy ước:

> DOMAIN_SPECIFIC_ERROR

Ví dụ:

> AUTH_INVALID_CREDENTIALS  
> CARD_NOT_FOUND  
> PAYMENT_CHALLENGE_EXPIRED  
> SMART_CARD_SIGNATURE_INVALID

Error code phải ổn định qua các phiên bản API. Thay đổi nội dung message không được làm thay đổi code nếu ý nghĩa lỗi không thay đổi.

13.2. HTTP Status Mapping

| **HTTP Status** | **Meaning**                     |
|-----------------|---------------------------------|
| 400             | Bad Request                     |
| 401             | Unauthorized                    |
| 403             | Forbidden                       |
| 404             | Resource Not Found              |
| 409             | Conflict                        |
| 410             | Resource Expired or Gone        |
| 422             | Business Rule Validation Failed |
| 429             | Rate Limit Exceeded             |
| 500             | Internal Server Error           |
| 502             | Upstream Service Error          |
| 503             | Service Unavailable             |
| 504             | Upstream Timeout                |

13.3. Common Errors

| **Error Code**        | **HTTP** | **Description**                   |
|-----------------------|----------|-----------------------------------|
| VALIDATION_ERROR      | 400      | Request validation failed         |
| INVALID_REQUEST       | 400      | Invalid request                   |
| UNAUTHORIZED          | 401      | Missing or invalid authentication |
| FORBIDDEN             | 403      | Insufficient permission           |
| RESOURCE_NOT_FOUND    | 404      | Resource not found                |
| RESOURCE_CONFLICT     | 409      | Resource state conflict           |
| RATE_LIMIT_EXCEEDED   | 429      | Too many requests                 |
| INTERNAL_SERVER_ERROR | 500      | Unexpected server error           |
| SERVICE_UNAVAILABLE   | 503      | Service unavailable               |

13.4. Authentication Errors

| **Error Code**             | **HTTP** | **Description**                |
|----------------------------|----------|--------------------------------|
| AUTH_INVALID_CREDENTIALS   | 401      | Username or password incorrect |
| AUTH_TOKEN_EXPIRED         | 401      | Access token expired           |
| AUTH_TOKEN_INVALID         | 401      | Invalid token                  |
| AUTH_REFRESH_TOKEN_INVALID | 401      | Invalid refresh token          |
| AUTH_REFRESH_TOKEN_REVOKED | 401      | Refresh token revoked          |
| AUTH_ACCOUNT_DISABLED      | 403      | Account disabled               |
| AUTH_ACCOUNT_LOCKED        | 403      | Account locked                 |
| AUTH_PERMISSION_DENIED     | 403      | Missing permission             |

13.5. Student Errors

| **Error Code**          | **HTTP** | **Description**                    |
|-------------------------|----------|------------------------------------|
| STUDENT_NOT_FOUND       | 404      | Student not found                  |
| STUDENT_CODE_EXISTS     | 409      | Student code already exists        |
| STUDENT_EMAIL_EXISTS    | 409      | Email already exists               |
| STUDENT_INACTIVE        | 422      | Student is inactive                |
| STUDENT_HAS_ACTIVE_CARD | 409      | Student already has an active card |

13.6. Card Errors

| **Error Code**            | **HTTP** | **Description**          |
|---------------------------|----------|--------------------------|
| CARD_NOT_FOUND            | 404      | Card not found           |
| CARD_ALREADY_ACTIVE       | 409      | Card already active      |
| CARD_NOT_ACTIVE           | 422      | Card is not active       |
| CARD_SUSPENDED            | 403      | Card suspended           |
| CARD_BLOCKED              | 403      | Card blocked             |
| CARD_TERMINATED           | 403      | Card terminated          |
| CARD_PROVISIONING_FAILED  | 502      | Provisioning failed      |
| CARD_ALREADY_PROVISIONED  | 409      | Card already provisioned |
| CARD_CREDENTIAL_NOT_FOUND | 404      | Credential not found     |
| CARD_CREDENTIAL_REVOKED   | 403      | Credential revoked       |
| CARD_CREDENTIAL_INVALID   | 422      | Invalid credential       |

13.7. PIN Errors

| **Error Code**            | **HTTP** | **Description**           |
|---------------------------|----------|---------------------------|
| PIN_INVALID               | 422      | PIN verification failed   |
| PIN_BLOCKED               | 403      | PIN blocked               |
| PIN_FORMAT_INVALID        | 400      | PIN format invalid        |
| PIN_CHANGE_FAILED         | 422      | PIN change failed         |
| PIN_RETRY_LIMIT_EXCEEDED  | 403      | Maximum attempts exceeded |
| PIN_OPERATION_NOT_ALLOWED | 403      | PIN operation not allowed |

PIN error response không được chứa PIN hoặc thông tin giúp suy đoán PIN.

13.8. Smart Card Errors

| **Error Code**                   | **HTTP** | **Description**             |
|----------------------------------|----------|-----------------------------|
| SMART_CARD_NOT_CONNECTED         | 503      | Card not connected          |
| SMART_CARD_SESSION_EXPIRED       | 410      | Session expired             |
| SMART_CARD_SESSION_INVALID       | 401      | Invalid interaction session |
| SMART_CARD_APDU_FAILED           | 502      | APDU execution failed       |
| SMART_CARD_COMMAND_UNSUPPORTED   | 422      | Unsupported APDU command    |
| SMART_CARD_SIGNATURE_INVALID     | 422      | Invalid signature           |
| SMART_CARD_KEY_GENERATION_FAILED | 502      | Key generation failed       |
| SMART_CARD_COUNTER_OVERFLOW      | 422      | Counter reached maximum     |
| SMART_CARD_COUNTER_INVALID       | 422      | Invalid counter             |
| SMART_CARD_STATE_INVALID         | 409      | Invalid card state          |

Không trả raw stack trace hoặc dữ liệu nội bộ Applet trong production.

13.9. Payment Errors

| **Error Code**               | **HTTP** | **Description**               |
|------------------------------|----------|-------------------------------|
| PAYMENT_NOT_FOUND            | 404      | Payment not found             |
| PAYMENT_ALREADY_COMPLETED    | 409      | Payment completed             |
| PAYMENT_ALREADY_CANCELLED    | 409      | Payment cancelled             |
| PAYMENT_EXPIRED              | 410      | Payment expired               |
| PAYMENT_AMOUNT_INVALID       | 400      | Invalid amount                |
| PAYMENT_INSUFFICIENT_BALANCE | 422      | Insufficient balance          |
| PAYMENT_CARD_MISMATCH        | 403      | Card does not match payment   |
| PAYMENT_MERCHANT_INVALID     | 422      | Invalid merchant              |
| PAYMENT_CHALLENGE_INVALID    | 422      | Challenge mismatch            |
| PAYMENT_CHALLENGE_EXPIRED    | 410      | Challenge expired             |
| PAYMENT_CHALLENGE_REUSED     | 409      | Challenge already consumed    |
| PAYMENT_SIGNATURE_INVALID    | 422      | Signature verification failed |
| PAYMENT_COUNTER_REPLAYED     | 409      | Counter already used or stale |
| PAYMENT_IDEMPOTENCY_CONFLICT | 409      | Idempotency conflict          |
| PAYMENT_PROCESSING_FAILED    | 500      | Payment processing failed     |

13.10. Wallet Errors

| **Error Code**              | **HTTP** | **Description**         |
|-----------------------------|----------|-------------------------|
| WALLET_NOT_FOUND            | 404      | Wallet not found        |
| WALLET_INACTIVE             | 403      | Wallet inactive         |
| WALLET_INSUFFICIENT_BALANCE | 422      | Insufficient balance    |
| WALLET_CURRENCY_MISMATCH    | 422      | Currency mismatch       |
| WALLET_TRANSACTION_FAILED   | 500      | Ledger operation failed |

13.11. Simulator Errors

| **Error Code**                | **HTTP** | **Description**          |
|-------------------------------|----------|--------------------------|
| SIMULATOR_UNAVAILABLE         | 503      | Simulator unavailable    |
| SIMULATOR_SESSION_NOT_FOUND   | 404      | Session not found        |
| SIMULATOR_SESSION_EXPIRED     | 410      | Session expired          |
| SIMULATOR_CARD_NOT_FOUND      | 404      | Virtual card not found   |
| SIMULATOR_CARD_STATE_LOST     | 409      | Virtual card state lost  |
| SIMULATOR_PROVISIONING_FAILED | 502      | Provisioning failed      |
| SIMULATOR_APDU_TIMEOUT        | 504      | APDU timeout             |
| SIMULATOR_INTERNAL_ERROR      | 500      | Simulator internal error |

14\. Idempotency Specification

14.1. Purpose

Idempotency ngăn request bị xử lý lặp khi:

- Client timeout.

- Người dùng nhấn nút nhiều lần.

- Mạng bị ngắt sau khi Backend đã xử lý.

- Client retry request.

14.2. Required APIs

Bắt buộc có Idempotency-Key:

- POST /payments

- POST /wallets/{walletId}/top-ups

- Các API tạo ledger transaction.

14.3. Behavior

| **Situation**                 | **Behavior**                                         |
|-------------------------------|------------------------------------------------------|
| Key mới                       | Xử lý request                                        |
| Key đã tồn tại, payload giống | Trả lại kết quả cũ                                   |
| Key đã tồn tại, payload khác  | Trả conflict                                         |
| Request đang xử lý            | Trả trạng thái processing hoặc conflict có thể retry |

Backend lưu:

- Idempotency Key.

- Actor ID.

- Request fingerprint.

- Resource ID.

- Response status.

- Expiration.

Unique constraint nên được thiết kế theo phạm vi Actor và Operation.

15\. OpenAPI Specification Structure

15.1. File Organization

Đề xuất cấu trúc:

> docs/  
> └── api/  
> ├── openapi.yaml  
> ├── paths/  
> │ ├── auth.yaml  
> │ ├── students.yaml  
> │ ├── cards.yaml  
> │ ├── wallets.yaml  
> │ ├── payments.yaml  
> │ ├── transactions.yaml  
> │ └── admin.yaml  
> ├── schemas/  
> │ ├── common.yaml  
> │ ├── auth.yaml  
> │ ├── student.yaml  
> │ ├── card.yaml  
> │ ├── wallet.yaml  
> │ ├── payment.yaml  
> │ └── error.yaml  
> └── README.md

15.2. OpenAPI Root Example

> openapi: 3.1.0  
>   
> info:  
> title: Smart Student Card API  
> version: 1.0.0  
> description: REST API for Smart Student Card System  
>   
> servers:  
> - url: http://localhost:3000/api/v1  
> description: Development  
> - url: https://api.example.com/api/v1  
> description: Production  
>   
> security:  
> - bearerAuth: \[\]  
>   
> tags:  
> - name: Auth  
> - name: Students  
> - name: Cards  
> - name: Wallets  
> - name: Payments  
> - name: Transactions  
> - name: Admin  
>   
> components:  
> securitySchemes:  
> bearerAuth:  
> type: http  
> scheme: bearer  
> bearerFormat: JWT  
>   
> schemas:  
> ApiMeta:  
> type: object  
> properties:  
> requestId:  
> type: string  
>   
> ApiError:  
> type: object  
> required:  
> - code  
> - message  
> properties:  
> code:  
> type: string  
> message:  
> type: string  
> details:  
> type:  
> - object  
> - "null"  
> additionalProperties: true  
>   
> ErrorResponse:  
> type: object  
> required:  
> - success  
> - error  
> - meta  
> properties:  
> success:  
> type: boolean  
> const: false  
> error:  
> \$ref: "#/components/schemas/ApiError"  
> meta:  
> \$ref: "#/components/schemas/ApiMeta"  
>   
> SuccessResponse:  
> type: object  
> required:  
> - success  
> - data  
> - meta  
> properties:  
> success:  
> type: boolean  
> const: true  
> data: {}  
> meta:  
> \$ref: "#/components/schemas/ApiMeta"

Đây là skeleton ban đầu. Các endpoint cụ thể cần được khai báo đầy đủ trong các file paths/ và schema tương ứng.

15.3. Example Payment Schema

> Payment:  
> type: object  
> required:  
> - paymentId  
> - amount  
> - currency  
> - status  
> properties:  
> paymentId:  
> type: string  
> format: uuid  
> amount:  
> type: string  
> pattern: '^\[0-9\]+\$'  
> example: "100000"  
> currency:  
> type: string  
> enum:  
> - VND  
> status:  
> type: string  
> enum:  
> - PENDING  
> - PROCESSING  
> - COMPLETED  
> - FAILED  
> - CANCELLED  
> - EXPIRED

15.4. Example Error Response

> ErrorResponse:  
> type: object  
> required:  
> - success  
> - error  
> - meta  
> properties:  
> success:  
> type: boolean  
> const: false  
> error:  
> type: object  
> required:  
> - code  
> - message  
> properties:  
> code:  
> type: string  
> example: PAYMENT_CHALLENGE_EXPIRED  
> message:  
> type: string  
> example: Payment challenge has expired  
> details:  
> type:  
> - object  
> - "null"  
> additionalProperties: true  
> meta:  
> type: object  
> properties:  
> requestId:  
> type: string

16\. API Security Requirements

16.1. Authentication

- JWT Bearer Authentication.

- Short-lived Access Token.

- Refresh Token Rotation.

- Token Revocation.

- Không log token.

16.2. Authorization

Sử dụng permission-based authorization.

Ví dụ:

> student:read:self  
> student:read:any  
> student:create  
> student:update  
>   
> card:read:self  
> card:read:any  
> card:create  
> card:provision  
> card:suspend  
> card:terminate  
>   
> payment:create  
> payment:authorize:self  
> payment:read:self  
> payment:read:any  
>   
> wallet:read:self  
> wallet:read:any  
> wallet:topup  
>   
> security-event:read

16.3. Rate Limiting

Đề xuất giới hạn ban đầu:

| **API Group**     | **Limit**                  |
|-------------------|----------------------------|
| Login             | 5 requests/minute/account  |
| Refresh           | 10 requests/minute/account |
| Payment Create    | 10 requests/minute/user    |
| Payment Authorize | 10 requests/minute/user    |
| Card Interaction  | 30 requests/minute/session |
| General API       | 100 requests/minute/user   |

Các giá trị này là cấu hình khởi đầu, cần điều chỉnh theo tải thực tế.

16.4. Sensitive Data

Không trả:

- Private Key.

- PIN.

- Refresh Token hash.

- Internal Simulator Memory.

- Internal stack trace.

- Secret encryption material.

Không log:

- PIN APDU.

- Private key.

- Access token.

- Refresh token.

- Sensitive payload không cần thiết.

17\. API Acceptance Criteria

API Design được xem là đủ điều kiện triển khai khi:

> 1\. Tất cả Public API có request/response schema.
>
> 2\. Tất cả API có authentication/permission rõ ràng.
>
> 3\. Error response thống nhất.
>
> 4\. Error code không trùng lặp ý nghĩa.
>
> 5\. Payment API hỗ trợ idempotency.
>
> 6\. Payment authorization kiểm tra challenge và counter.
>
> 7\. Backend không tin dữ liệu thanh toán từ Client.
>
> 8\. API không expose private key hoặc PIN.
>
> 9\. Internal Simulator API được bảo vệ.
>
> 10\. OpenAPI có thể được dùng để generate documentation và client SDK.
>
> 11\. Flutter và Next.js sử dụng chung API contract.
>
> 12\. Có integration test cho các luồng quan trọng.

18\. Implementation Roadmap

Phase 1 – API Foundation

- Setup NestJS Swagger.

- Setup global validation.

- Setup response interceptor.

- Setup global exception filter.

- Define common error codes.

- Setup JWT authentication.

Phase 2 – Core Modules

- Auth API.

- Student API.

- Card API.

- Admin API.

Phase 3 – Smart Card Integration

- Card provisioning API.

- Interaction session API.

- Simulator internal API.

- Public key registration.

Phase 4 – Payment

- Create Payment.

- Generate Challenge.

- Authorize Payment.

- Verify Signature.

- Anti-Replay.

- Ledger Posting.

Phase 5 – Documentation & Testing

- OpenAPI validation.

- Swagger UI.

- API integration tests.

- Error contract tests.

- Generate Flutter API client nếu cần.

- Generate TypeScript API types cho Next.js.

19\. Open Decisions

| **ID** | **Question**           | **Proposed Decision**                 |
|--------|------------------------|---------------------------------------|
| API-01 | REST response envelope | Standard success/error envelope       |
| API-02 | API versioning         | URL /api/v1                           |
| API-03 | Amount representation  | Decimal integer string                |
| API-04 | Authentication         | JWT + Refresh Token                   |
| API-05 | Pagination             | Page-based for MVP                    |
| API-06 | Idempotency            | Required for financial writes         |
| API-07 | API documentation      | OpenAPI 3.1                           |
| API-08 | Simulator interaction  | Scoped short-lived interaction ticket |
| API-09 | Error format           | Domain-specific error code            |
| API-10 | API client generation  | Evaluate after contract stabilization |

20\. Final Architecture Decision

API Design của Smart Student Card sử dụng:

- REST API với URL versioning.

- OpenAPI 3.1.

- JSON request/response.

- Common success/error envelope.

- JWT Authentication.

- Permission-based Authorization.

- Idempotency cho các thao tác tài chính.

- Domain-specific Error Codes.

- Internal API riêng cho Simulator Service.

**Nguyên tắc quan trọng:** API là hợp đồng giữa các thành phần, không phải nơi chứa logic bảo mật cốt lõi. Backend vẫn phải tự xác minh trạng thái Card, Credential, Challenge, Counter, Signature và Ledger trước khi hoàn tất giao dịch.
