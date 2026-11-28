> **Nguồn gốc:** [Deployment Design Document.docx](https://docs.google.com/document/d/1QNmfPeVL0rO5mRUL87cWzgF9utqIii9B/edit)  
> **Loại:** Nội dung tự động chuyển từ `.docx` sang Markdown; bản gốc tại `../source-docx/`.  
> **Lưu ý:** Có thể cần đối chiếu bản gốc đối với bảng phức tạp, hình vẽ và định dạng đặc biệt.

Deployment Design Document

**Project:** Smart Student Card  
**Version:** 1.0  
**Status:** Proposed  
**Scope:** Docker, Environment Configuration, Logging, Monitoring, Backup & Recovery

1\. Overview

1.1. Purpose

Tài liệu mô tả chiến lược triển khai hệ thống Smart Student Card, bao gồm:

- Docker hóa các service.

- Quản lý cấu hình theo môi trường.

- Quản lý secrets và thông tin nhạy cảm.

- Logging và monitoring.

- Backup và phục hồi PostgreSQL.

- Chiến lược xử lý sự cố và khôi phục Simulator Service.

- Quy trình triển khai và rollback.

1.2. Deployment Scope

Các thành phần thuộc phạm vi triển khai:

| **Component**        | **Technology**             | **Deployment**                                   |
|----------------------|----------------------------|--------------------------------------------------|
| Backend API          | NestJS / Node.js           | Docker                                           |
| Admin Web            | Next.js                    | Docker                                           |
| Smart Card Simulator | Java + jCardSim            | Docker                                           |
| Database             | PostgreSQL                 | Docker ở local; managed hoặc Docker ở production |
| Reverse Proxy        | Nginx / Caddy              | Docker                                           |
| Student Mobile       | Flutter                    | Build artifact, cài trên thiết bị                |
| Backup Worker        | pg_dump / PostgreSQL tools | Scheduled job                                    |

Flutter Mobile không chạy như một server container. Ứng dụng được build thành APK/AAB hoặc iOS artifact và kết nối tới Backend API.

1.3. Deployment Principles

> 1\. Mỗi backend component là một service độc lập.
>
> 2\. Backend không truy cập trực tiếp database của Simulator.
>
> 3\. PostgreSQL là nguồn dữ liệu chính thức cho nghiệp vụ.
>
> 4\. Không lưu secrets trực tiếp trong source code hoặc Docker image.
>
> 5\. Mọi service cần có health check.
>
> 6\. Backup phải có khả năng restore và được kiểm thử định kỳ.
>
> 7\. Không phụ thuộc vào filesystem bên trong container để lưu dữ liệu lâu dài.
>
> 8\. Các service phải có thể restart độc lập khi xảy ra lỗi.

2\. Deployment Architecture

2.1. Logical Architecture

<img src="../assets/deployment-design/media/3fae1804f5325af3ebb479fb06387bce9312653b.png" style="width:6.5in;height:4.21875in" />

2.2. Network Architecture

Đề xuất chia Docker network thành hai nhóm:

**Public-facing network**

- Reverse Proxy.

- Backend API.

- Admin Web.

**Private internal network**

- Backend API.

- Simulator Service.

- PostgreSQL.

- Backup Worker.

PostgreSQL và Simulator Service không expose port trực tiếp ra Internet.

Chỉ Reverse Proxy expose HTTP/HTTPS port ra bên ngoài.

2.3. Service Responsibilities

| **Service** | **Responsibility**                                 |
|-------------|----------------------------------------------------|
| proxy       | HTTPS termination, routing, request limits         |
| backend     | REST API, authentication, business logic           |
| admin-web   | Admin interface                                    |
| simulator   | Java Card Applet execution, APDU processing        |
| postgres    | Persistent business data                           |
| backup      | Scheduled database backup                          |
| log         | Log aggregation, nếu triển khai hệ thống tập trung |

2.4. Deployment Topology

**Local Development**

Tất cả service chạy bằng Docker Compose, ngoại trừ Flutter có thể chạy trực tiếp trên máy phát triển.

**Staging**

Triển khai gần giống production để kiểm thử:

- API.

- Admin Web.

- Simulator.

- PostgreSQL.

- Backup.

- HTTPS và logging.

**Production**

Ưu tiên:

- Managed PostgreSQL hoặc PostgreSQL trên máy chủ riêng có persistent storage.

- Backend và Simulator chạy container riêng.

- Backup lưu ngoài máy chủ production.

- HTTPS bắt buộc.

- Monitoring và cảnh báo sự cố.

3\. Docker Design

3.1. Repository Structure

Đề xuất cấu trúc repository triển khai riêng:

> smart-student-card-deployment/  
> ├── docker-compose.yml  
> ├── docker-compose.dev.yml  
> ├── docker-compose.staging.yml  
> ├── docker-compose.prod.yml  
> │  
> ├── docker/  
> │ ├── backend/  
> │ │ └── Dockerfile  
> │ ├── admin-web/  
> │ │ └── Dockerfile  
> │ ├── simulator/  
> │ │ └── Dockerfile  
> │ └── proxy/  
> │ └── nginx.conf  
> │  
> ├── scripts/  
> │ ├── deploy.sh  
> │ ├── migrate.sh  
> │ ├── backup.sh  
> │ ├── restore.sh  
> │ └── health-check.sh  
> │  
> ├── backup/  
> │ └── README.md  
> │  
> ├── .env.example  
> └── README.md

Không commit .env, private key, database password hoặc backup chứa dữ liệu thật vào Git.

3.2. Docker Services

| **Service** | **Container name** | **Internal port** |
|-------------|--------------------|-------------------|
| Backend     | ssc-backend        | 3000              |
| Admin Web   | ssc-admin-web      | 3001              |
| Simulator   | ssc-simulator      | 8080              |
| PostgreSQL  | ssc-postgres       | 5432              |
| Nginx       | ssc-proxy          | 80 / 443          |

Các port trên là quy ước đề xuất, có thể điều chỉnh theo implementation.

3.3. Docker Compose Example

Ví dụ cấu hình dành cho local development:

> services:  
> postgres:  
> image: postgres:17  
> container_name: ssc-postgres  
> restart: unless-stopped  
> environment:  
> POSTGRES_DB: \${POSTGRES_DB}  
> POSTGRES_USER: \${POSTGRES_USER}  
> POSTGRES_PASSWORD: \${POSTGRES_PASSWORD}  
> volumes:  
> - postgres_data:/var/lib/postgresql/data  
> ports:  
> - "127.0.0.1:5432:5432"  
> healthcheck:  
> test: \["CMD-SHELL", "pg_isready -U \${POSTGRES_USER}"\]  
> interval: 10s  
> timeout: 5s  
> retries: 5  
> networks:  
> - internal  
>   
> simulator:  
> build:  
> context: ../smart-card-simulator  
> dockerfile: Dockerfile  
> container_name: ssc-simulator  
> restart: unless-stopped  
> expose:  
> - "8080"  
> environment:  
> APP_ENV: \${APP_ENV}  
> SIMULATOR_PORT: 8080  
> healthcheck:  
> test: \["CMD", "curl", "-f", "http://localhost:8080/health"\]  
> interval: 15s  
> timeout: 5s  
> retries: 3  
> networks:  
> - internal  
>   
> backend:  
> build:  
> context: ../smart-student-card-backend  
> dockerfile: Dockerfile  
> container_name: ssc-backend  
> restart: unless-stopped  
> expose:  
> - "3000"  
> environment:  
> NODE_ENV: \${NODE_ENV}  
> PORT: 3000  
> DATABASE_URL: \${DATABASE_URL}  
> SIMULATOR_BASE_URL: http://simulator:8080  
> JWT_ACCESS_SECRET: \${JWT_ACCESS_SECRET}  
> depends_on:  
> postgres:  
> condition: service_healthy  
> simulator:  
> condition: service_healthy  
> networks:  
> - internal  
> - public  
>   
> admin-web:  
> build:  
> context: ../smart-student-card-admin  
> dockerfile: Dockerfile  
> container_name: ssc-admin-web  
> restart: unless-stopped  
> expose:  
> - "3001"  
> environment:  
> NODE_ENV: \${NODE_ENV}  
> PORT: 3001  
> networks:  
> - public  
>   
> proxy:  
> image: nginx:alpine  
> container_name: ssc-proxy  
> restart: unless-stopped  
> ports:  
> - "80:80"  
> - "443:443"  
> volumes:  
> - ./docker/proxy/nginx.conf:/etc/nginx/nginx.conf:ro  
> depends_on:  
> - backend  
> - admin-web  
> networks:  
> - public  
>   
> volumes:  
> postgres_data:  
>   
> networks:  
> public:  
> internal:  
> internal: true

**Lưu ý triển khai:**

- Đây là cấu hình khởi đầu cho local development, không phải production Compose hoàn chỉnh.

- Cần bổ sung Dockerfile, migration job và health endpoint tương ứng.

- Không nên dùng depends_on như cơ chế đảm bảo service luôn sẵn sàng. Backend vẫn cần retry kết nối database và Simulator.

- Trong production, không nhất thiết chạy PostgreSQL trong cùng Compose stack.

- Không expose PostgreSQL ra Internet.

- Nếu dùng curl trong health check, image Simulator phải có curl; nếu không, sử dụng health check phù hợp với image.

3.4. Dockerfile Strategy

**Backend**

- Multi-stage build.

- Stage 1: install dependencies và build TypeScript.

- Stage 2: chỉ copy production dependencies và dist.

- Chạy bằng non-root user.

- Không copy .env vào image.

**Admin Web**

- Next.js standalone output.

- Multi-stage build.

- Chạy production server.

- Phân biệt build-time và runtime environment variables.

**Simulator**

- Build bằng JDK phù hợp với Java Card/jCardSim implementation.

- Runtime sử dụng JRE phù hợp.

- Chỉ copy artifact cần thiết.

- Chạy bằng non-root user.

- Không chứa private key production hoặc dữ liệu test nhạy cảm.

3.5. Image Versioning

Không sử dụng latest cho production deployment.

Đề xuất tag:

> ssc-backend:1.0.0  
> ssc-admin-web:1.0.0  
> ssc-simulator:1.0.0

Có thể bổ sung Git commit SHA:

> ssc-backend:1.0.0-a1b2c3d

Production deployment phải xác định rõ image version để hỗ trợ rollback.

4\. Environment Configuration

4.1. Environment Strategy

| **Environment** | **Purpose**               | **Database**     |
|-----------------|---------------------------|------------------|
| Local           | Development               | Local PostgreSQL |
| Test            | Automated testing         | Isolated test DB |
| Staging         | Pre-production validation | Staging DB       |
| Production      | Real operation            | Production DB    |

Không dùng chung database giữa staging và production.

Không copy dữ liệu production sang local/staging nếu chưa được phép và chưa có quy trình masking dữ liệu.

4.2. Environment Variables

Application

> APP_ENV=local  
> NODE_ENV=development  
> APP_NAME=smart-student-card  
> API_PREFIX=/api/v1  
> PORT=3000  
> LOG_LEVEL=debug

Database

> POSTGRES_HOST=postgres  
> POSTGRES_PORT=5432  
> POSTGRES_DB=smart_student_card  
> POSTGRES_USER=ssc_app  
> POSTGRES_PASSWORD=  
>   
> DATABASE_URL=

Production nên sử dụng database account riêng cho ứng dụng và account riêng cho migration/administration khi phù hợp.

Authentication

> JWT_ACCESS_SECRET=  
> JWT_REFRESH_SECRET=  
> JWT_ACCESS_TTL=15m  
> JWT_REFRESH_TTL=7d

Simulator

> SIMULATOR_BASE_URL=http://simulator:8080  
> SIMULATOR_TIMEOUT_MS=5000  
> SIMULATOR_CONNECT_TIMEOUT_MS=2000  
> SIMULATOR_MAX_RETRIES=1

Không retry mù quáng các APDU có side effect như tăng counter, thay PIN hoặc ký giao dịch. Phải phân loại command idempotent và non-idempotent.

CORS

> CORS_ORIGINS=http://localhost:3001

Production chỉ cho phép domain được khai báo rõ ràng.

4.3. Environment File Management

Quy ước:

> .env.example  
> .env.local  
> .env.staging  
> .env.production

- .env.example: commit lên Git, chỉ chứa placeholder.

- .env.local: máy developer, không commit.

- .env.staging: quản lý trong môi trường triển khai staging.

- .env.production: quản lý qua secret manager hoặc deployment platform.

Production secrets không nên được lưu dưới dạng file plaintext trong repository hoặc Docker image.

4.4. Secrets Management

Các thông tin cần bảo vệ:

- PostgreSQL credentials.

- JWT signing secrets.

- Refresh token secrets.

- Simulator service authentication credentials.

- TLS private key.

- Backup encryption key.

- Các khóa mật mã nghiệp vụ nếu có.

Nguyên tắc:

> 1\. Least privilege.
>
> 2\. Tách secrets theo environment.
>
> 3\. Có khả năng rotate.
>
> 4\. Không log secrets.
>
> 5\. Không gửi secrets cho frontend nếu không cần thiết.
>
> 6\. Backup phải được mã hóa khi lưu ngoài máy chủ.

4.5. Configuration Validation

Backend phải validate environment variables khi startup.

Nếu thiếu biến bắt buộc hoặc sai định dạng, service phải fail fast thay vì khởi động với cấu hình không an toàn.

Ví dụ:

> export default () =\> ({  
> port: Number(process.env.PORT ?? 3000),  
> databaseUrl: process.env.DATABASE_URL,  
> simulatorBaseUrl: process.env.SIMULATOR_BASE_URL,  
> logLevel: process.env.LOG_LEVEL ?? 'info',  
> });

Cần sử dụng schema validation thực tế, ví dụ Joi hoặc Zod, thay vì chỉ đọc biến môi trường trực tiếp.

5\. Logging Design

5.1. Logging Objectives

Logging phục vụ:

- Debug lỗi.

- Theo dõi request.

- Theo dõi giao tiếp Backend – Simulator.

- Điều tra sự cố bảo mật.

- Theo dõi payment lifecycle.

- Đối chiếu các thao tác nghiệp vụ.

5.2. Logging Architecture

MVP:

> Backend / Admin / Simulator  
> \|  
> v  
> Structured Logs  
> \|  
> v  
> Docker stdout/stderr  
> \|  
> v  
> Docker Logging Driver

Giai đoạn mở rộng:

> Services  
> \|  
> v  
> JSON Logs  
> \|  
> v  
> Promtail / Fluent Bit  
> \|  
> v  
> Loki  
> \|  
> v  
> Grafana

Không bắt buộc triển khai Loki/Grafana ngay trong MVP. Có thể bắt đầu với JSON logs và Docker log rotation.

5.3. Log Format

Sử dụng JSON structured logging.

Ví dụ:

> {  
> "timestamp": "2026-11-06T14:00:00.000Z",  
> "level": "info",  
> "service": "backend",  
> "environment": "production",  
> "message": "Payment authorization completed",  
> "requestId": "req_123",  
> "userId": "user_uuid",  
> "paymentId": "payment_uuid",  
> "durationMs": 120  
> }

Các field chuẩn:

| **Field**   | **Description**              |
|-------------|------------------------------|
| timestamp   | UTC timestamp                |
| level       | debug, info, warn, error     |
| service     | Service name                 |
| environment | Deployment environment       |
| message     | Human-readable message       |
| requestId   | Request correlation ID       |
| traceId     | Distributed trace ID, nếu có |
| userId      | User identifier khi phù hợp  |
| durationMs  | Execution duration           |
| errorCode   | Application error code       |

5.4. Log Levels

| **Level** | **Usage**                            |
|-----------|--------------------------------------|
| DEBUG     | Chi tiết phục vụ development         |
| INFO      | Các sự kiện nghiệp vụ quan trọng     |
| WARN      | Bất thường nhưng chưa gây gián đoạn  |
| ERROR     | Request hoặc operation thất bại      |
| FATAL     | Service không thể tiếp tục hoạt động |

Production mặc định INFO; chỉ bật DEBUG trong thời gian điều tra sự cố có kiểm soát.

5.5. Sensitive Data Policy

**Tuyệt đối không log:**

- PIN.

- Private key.

- JWT access/refresh token.

- Password.

- Full APDU chứa dữ liệu nhạy cảm.

- Raw card credentials.

- Backup encryption key.

- Thông tin xác thực Simulator Service.

Không log nguyên văn request body cho các API authentication, PIN, provisioning và payment authorization.

Có thể log:

- Card ID nội bộ.

- Payment ID.

- APDU INS và SW1/SW2.

- Operation ID.

- Kết quả thành công/thất bại.

- Duration.

- Error code.

Không log APDU payload nếu chưa được phân loại và loại bỏ dữ liệu nhạy cảm.

5.6. Request Correlation

Mỗi request cần có requestId.

Backend truyền correlation ID sang Simulator khi gọi internal API.

Mục tiêu là có thể truy vết một giao dịch theo chuỗi:

> Mobile Request  
> \|  
> v  
> Backend API  
> \|  
> v  
> Payment Service  
> \|  
> v  
> Simulator Service  
> \|  
> v  
> Java Card Applet

Không sử dụng một request ID duy nhất thay cho payment ID hoặc operation ID.

5.7. Log Retention

Đề xuất ban đầu:

| **Environment**             | **Retention**                    |
|-----------------------------|----------------------------------|
| Local                       | 3–7 ngày                         |
| Staging                     | 7–14 ngày                        |
| Production application logs | 30 ngày                          |
| Security audit logs         | 90–180 ngày hoặc theo chính sách |

Đây là mức khởi điểm, cần điều chỉnh theo dung lượng, yêu cầu pháp lý và chính sách lưu trữ.

Audit logs và application logs cần được phân biệt. Audit logs quan trọng không nên phụ thuộc hoàn toàn vào Docker log rotation.

6\. Monitoring & Health Check

6.1. Health Endpoints

Backend:

> GET /health  
> GET /health/ready  
> GET /health/live

Simulator:

> GET /health  
> GET /health/ready

Ý nghĩa:

- live: process còn hoạt động.

- ready: service sẵn sàng nhận request.

- health: thông tin trạng thái tổng quan, có thể bao gồm dependency status.

Không để health endpoint công khai trả về thông tin nhạy cảm như database credentials hoặc internal topology chi tiết.

6.2. Key Metrics

| **Metric**                | **Purpose**             |
|---------------------------|-------------------------|
| API request count         | Request volume          |
| API latency               | Response time           |
| API error rate            | Application reliability |
| Database connections      | Connection pool         |
| Database storage          | Capacity                |
| Simulator request latency | Simulator performance   |
| Simulator error rate      | APDU/service failures   |
| Payment success rate      | Business reliability    |
| Backup success/failure    | Data protection         |
| Backup age                | Recovery readiness      |

6.3. Alert Rules

Các cảnh báo cần có:

- Backend không healthy.

- PostgreSQL không kết nối được.

- Simulator không healthy.

- API error rate vượt ngưỡng.

- Disk usage cao.

- Database connection pool gần đầy.

- Backup job thất bại.

- Backup quá thời hạn.

- Payment authorization failure tăng bất thường.

Ngưỡng cụ thể sẽ được xác định sau khi có baseline hiệu năng thực tế.

7\. Database Backup Design

7.1. Backup Objectives

Mục tiêu:

- Khôi phục dữ liệu sau khi database bị lỗi.

- Khôi phục khi thao tác migration hoặc deployment gây lỗi.

- Bảo vệ dữ liệu khi server gặp sự cố.

- Hỗ trợ chuyển database sang server mới.

- Hạn chế mất dữ liệu trong tình huống production downtime.

7.2. Data Classification

| **Data**                | **Authoritative location** | **Backup requirement**         |
|-------------------------|----------------------------|--------------------------------|
| Users                   | PostgreSQL                 | Required                       |
| Students                | PostgreSQL                 | Required                       |
| Cards metadata          | PostgreSQL                 | Required                       |
| Card public keys        | PostgreSQL                 | Required                       |
| Wallets                 | PostgreSQL                 | Required                       |
| Ledger transactions     | PostgreSQL                 | Required                       |
| Payment records         | PostgreSQL                 | Required                       |
| Audit logs              | PostgreSQL                 | Required                       |
| Java Card private keys  | Applet / Simulator state   | Special handling               |
| Simulator session state | Simulator                  | Depends on implementation      |
| NTAG encrypted payload  | Physical NTAG              | Not a DB backup responsibility |

Không phải mọi dữ liệu đều có thể khôi phục bằng cách restore PostgreSQL.

7.3. Backup Strategy

Đề xuất kết hợp:

**A. Logical Backup**

Sử dụng pg_dump để backup database.

Ưu điểm:

- Dễ triển khai.

- Dễ chuyển môi trường.

- Dễ kiểm tra.

- Phù hợp MVP và quy mô đồ án.

Ví dụ:

> pg_dump \\  
> --format=custom \\  
> --no-owner \\  
> --no-acl \\  
> --dbname="\$DATABASE_URL" \\  
> --file="ssc\_\$(date -u +%Y%m%d\_%H%M%S).dump"

Restore:

> pg_restore \\  
> --clean \\  
> --if-exists \\  
> --no-owner \\  
> --dbname="\$RESTORE_DATABASE_URL" \\  
> ssc_backup.dump

Chỉ restore vào database đích đã xác nhận. Không chạy lệnh restore lên production đang hoạt động nếu chưa có quy trình phê duyệt và kế hoạch rollback.

**B. Physical Backup / WAL Archiving**

Khi cần RPO thấp hơn, xem xét:

- PostgreSQL base backup.

- WAL archiving.

- Point-in-Time Recovery (PITR).

PITR cho phép phục hồi database về một thời điểm trước khi xảy ra lỗi, với điều kiện base backup và WAL được lưu đầy đủ, liên tục.

Không cần triển khai PITR ngay từ MVP nếu chi phí vận hành vượt quá nhu cầu.

7.4. Backup Schedule

Đề xuất lịch ban đầu:

| **Backup**          | **Frequency**            | **Retention**   |
|---------------------|--------------------------|-----------------|
| Full logical backup | Daily                    | 7 days          |
| Weekly backup       | Weekly                   | 4 weeks         |
| Monthly archive     | Monthly                  | 3–6 months      |
| WAL archive         | Continuous, nếu bật PITR | Theo chính sách |

Đối với hệ thống tài chính, cần cân nhắc WAL/PITR hoặc managed database backup thay vì chỉ dựa vào một bản pg_dump mỗi ngày.

7.5. Backup Storage

Không lưu backup duy nhất trên cùng server đang chạy PostgreSQL.

Đề xuất:

> Production PostgreSQL  
> \|  
> v  
> Backup Worker  
> \|  
> v  
> Encrypt Backup  
> \|  
> v  
> Remote Object Storage

Ví dụ storage:

- S3-compatible Object Storage.

- Cloud object storage.

- Backup server độc lập.

Yêu cầu:

- Encryption at rest.

- TLS khi truyền dữ liệu.

- Access control.

- Retention policy.

- Versioning hoặc object lock nếu cần.

- Tách quyền đọc backup và quyền xóa backup.

7.6. Backup Encryption

Backup chứa dữ liệu sinh viên, tài khoản, thông tin giao dịch và public key.

Do đó:

- Mã hóa trước khi upload nếu storage không đảm bảo encryption phù hợp.

- Quản lý encryption key độc lập với backup.

- Không lưu encryption key cùng thư mục backup.

- Có quy trình khôi phục encryption key khi cần restore.

Nếu mất encryption key, backup có thể không sử dụng được.

7.7. Backup Verification

Một backup job thành công không đồng nghĩa backup có thể restore.

Cần thực hiện:

> 1\. Kiểm tra file tồn tại.
>
> 2\. Kiểm tra kích thước hợp lý.
>
> 3\. Kiểm tra command exit code.
>
> 4\. Kiểm tra checksum.
>
> 5\. Thử restore vào database riêng.
>
> 6\. Chạy các truy vấn kiểm tra dữ liệu sau restore.

Ví dụ kiểm tra:

> SELECT COUNT(\*) FROM users;  
> SELECT COUNT(\*) FROM students;  
> SELECT COUNT(\*) FROM cards;  
> SELECT COUNT(\*) FROM ledger_transactions;  
> SELECT COUNT(\*) FROM ledger_entries;

Với ledger, cần có thêm kiểm tra tính cân bằng debit/credit theo từng transaction.

7.8. Backup Script Example

> \#!/usr/bin/env bash  
>   
> set -euo pipefail  
>   
> TIMESTAMP=\$(date -u +%Y%m%d\_%H%M%S)  
> BACKUP_FILE="ssc\_\${TIMESTAMP}.dump"  
>   
> : "\${DATABASE_URL:?DATABASE_URL is required}"  
> : "\${BACKUP_DIR:?BACKUP_DIR is required}"  
>   
> mkdir -p "\$BACKUP_DIR"  
>   
> pg_dump \\  
> --format=custom \\  
> --no-owner \\  
> --no-acl \\  
> --dbname="\$DATABASE_URL" \\  
> --file="\${BACKUP_DIR}/\${BACKUP_FILE}"  
>   
> pg_restore --list "\${BACKUP_DIR}/\${BACKUP_FILE}" \>/dev/null  
>   
> sha256sum "\${BACKUP_DIR}/\${BACKUP_FILE}" \\  
> \> "\${BACKUP_DIR}/\${BACKUP_FILE}.sha256"  
>   
> echo "Backup completed: \${BACKUP_FILE}"

Script trên mới tạo và kiểm tra sơ bộ backup. Production cần bổ sung mã hóa, upload remote storage, retention, alerting và xử lý lỗi.

8\. Recovery & Disaster Recovery

8.1. Recovery Objectives

Đề xuất mục tiêu ban đầu cho đồ án:

| **Metric**         | **Target**                           |
|--------------------|--------------------------------------|
| RPO                | 24 hours với daily backup            |
| RTO                | 4 hours, mục tiêu ban đầu            |
| Database recovery  | Restore từ backup                    |
| API recovery       | Redeploy container                   |
| Simulator recovery | Recreate/reprovision theo trạng thái |

RPO 24 giờ có nghĩa là trong tình huống xấu nhất, có thể mất tối đa khoảng 24 giờ dữ liệu kể từ lần backup thành công gần nhất. Đây không phải mức phù hợp cho production payment thực tế nếu không có WAL/PITR hoặc cơ chế replication.

RTO là mục tiêu thiết kế, cần đo bằng các bài kiểm thử thực tế.

8.2. Failure Scenarios

| **Scenario**               | **Recovery**                        |
|----------------------------|-------------------------------------|
| Backend container crash    | Restart / redeploy                  |
| Admin Web crash            | Restart / redeploy                  |
| Simulator crash            | Restart và kiểm tra card state      |
| PostgreSQL container crash | Restart với persistent volume       |
| Database corruption        | Restore backup / PITR               |
| Production server failure  | Provision server mới, restore DB    |
| Backup storage unavailable | Retry, alert, không xóa bản cũ      |
| Simulator state lost       | Recreate card state theo chính sách |

8.3. PostgreSQL Recovery Procedure

> 1\. Xác định sự cố và thời điểm dữ liệu cần phục hồi.
>
> 2\. Ngăn các application service ghi vào database bị lỗi.
>
> 3\. Chuẩn bị database/server đích.
>
> 4\. Chọn backup phù hợp.
>
> 5\. Restore database.
>
> 6\. Chạy migration compatibility check.
>
> 7\. Kiểm tra dữ liệu nghiệp vụ.
>
> 8\. Kiểm tra ledger consistency.
>
> 9\. Kiểm tra user/card/payment records.
>
> 10\. Cập nhật connection string nếu chuyển server.
>
> 11\. Khởi động Backend.
>
> 12\. Chạy smoke test.
>
> 13\. Mở lại traffic.

8.4. Production – Development Fallback

Không được coi Development DB là bản thay thế tự động cho Production DB.

Hai database có thể dùng chung một cơ chế backup, nhưng phải:

- Có backup riêng.

- Có credentials riêng.

- Có storage namespace riêng.

- Có retention policy riêng.

- Không dùng chung dữ liệu ghi.

- Không cho Dev service tự động kết nối Production DB.

Nếu Production gặp sự cố, phương án đúng là:

> Production DB Failure  
> \|  
> v  
> Provision Recovery DB  
> \|  
> v  
> Restore Production Backup  
> \|  
> v  
> Validate Recovered Data  
> \|  
> v  
> Update Production DB Endpoint  
> \|  
> v  
> Restart / Reconnect Backend

Development environment có thể được sử dụng để hỗ trợ kiểm thử hoặc chạy một bản triển khai tạm thời, nhưng không thể thay thế dữ liệu production nếu không có bản sao dữ liệu production đã được đồng bộ và kiểm tra.

8.5. Simulator Recovery

Đây là điểm đặc thù của dự án.

jCardSim có thể chạy virtual card trong bộ nhớ process. Vì vậy cần phân biệt:

- **Simulator Service availability:** service có khởi động và nhận request được không.

- **Simulator session persistence:** card/session có tồn tại sau khi process restart không.

- **Applet state persistence:** PIN state, key pair, counter và card data có còn không.

Không được mặc định Docker volume tự động lưu được trạng thái jCardSim.

Trước khi production hóa cần thử nghiệm:

> 1\. Tạo virtual card.
>
> 2\. Initialize Applet.
>
> 3\. Generate key pair.
>
> 4\. Ghi nhận public key và counter.
>
> 5\. Restart Simulator container.
>
> 6\. Kiểm tra session và card state.
>
> 7\. Xác định khả năng export/import hoặc persistence của implementation.

Nếu state không thể phục hồi:

- Đánh dấu simulator card/session bị mất hoặc invalid.

- Không tự động tạo key pair mới rồi giữ nguyên card identity như chưa có sự cố.

- Không giả định private key cũ có thể tái tạo từ public key.

- Thực hiện quy trình revoke/reissue hoặc reprovision có kiểm soát.

- Đối chiếu public key đã đăng ký trong PostgreSQL trước khi cho phép card hoạt động.

**Production constraint:** Simulator dùng cho đồ án và test không nên được coi là secure hardware. Nếu triển khai thẻ vật lý thật, key lifecycle và backup phải theo mô hình bảo mật của thẻ và quy trình personalization; không sao lưu private key của thẻ vật lý vào backend.

9\. Deployment Pipeline

9.1. Deployment Flow

<img src="../assets/deployment-design/media/d2bcd166966d627c0f5a7ff9c18972efdc61cb49.png" style="width:2.125in;height:9.375in" />

9.2. CI Checks

Backend:

- Lint.

- Unit tests.

- Integration tests.

- Build.

- Database migration validation.

Simulator:

- Java compilation.

- Applet unit tests.

- APDU integration tests.

- Crypto compatibility tests.

- Restart/persistence tests.

Admin:

- Lint.

- Type check.

- Build.

9.3. Migration Strategy

Database migration phải được quản lý bằng migration tool của Backend.

Quy trình:

> 1\. Build image mới.
>
> 2\. Backup database trước migration quan trọng.
>
> 3\. Run migration job một lần.
>
> 4\. Kiểm tra migration thành công.
>
> 5\. Deploy Backend mới.
>
> 6\. Chạy smoke tests.

Không chạy migration đồng thời từ nhiều Backend replica.

Ưu tiên expand-and-contract migration:

- Thêm schema mới tương thích code cũ.

- Deploy code hỗ trợ cả schema cũ và mới.

- Chuyển dữ liệu.

- Xóa schema cũ ở release sau.

9.4. Rollback Strategy

Rollback application:

- Redeploy image version trước.

- Không tự động rollback database migration nếu migration đã thay đổi hoặc xóa dữ liệu.

Rollback database:

- Chỉ thực hiện khi có kế hoạch cụ thể.

- Ưu tiên restore vào database mới rồi chuyển endpoint.

- Không overwrite database hiện tại trước khi xác định tình trạng dữ liệu.

10\. Security Requirements

10.1. Network Security

- HTTPS bắt buộc ở staging/production.

- PostgreSQL chỉ truy cập từ internal network.

- Simulator chỉ nhận request từ Backend hoặc interaction gateway được xác thực.

- Không expose internal management endpoints ra public network.

- Cấu hình firewall chỉ mở port cần thiết.

10.2. Container Security

- Chạy container bằng non-root user.

- Dùng image version cố định.

- Không nhúng secrets vào image.

- Giới hạn Linux capabilities.

- Không mount Docker socket vào application container.

- Scan image dependencies.

- Cập nhật base image định kỳ.

10.3. Data Security

- TLS khi truyền dữ liệu.

- Encryption at rest cho backup.

- Phân quyền database tối thiểu.

- Không lưu PIN plaintext.

- Không lưu Java Card private key vào PostgreSQL.

- Không log APDU payload chứa dữ liệu nhạy cảm.

- Không cho phép backup storage public access.

10.4. Operational Access

- SSH key-based access.

- Hạn chế tài khoản có quyền quản trị.

- Tách quyền deploy, database admin và backup admin nếu có thể.

- Ghi lại hoạt động quản trị quan trọng.

11\. Operational Runbooks

Cần chuẩn bị các runbook sau:

| **Runbook**           | **Description**                                 |
|-----------------------|-------------------------------------------------|
| Backend unavailable   | Kiểm tra container, logs, DB và dependency      |
| Simulator unavailable | Restart, kiểm tra session/card state            |
| Database unavailable  | Kiểm tra storage, connection và PostgreSQL logs |
| Backup failed         | Kiểm tra credentials, storage, dung lượng       |
| Restore database      | Phục hồi từ backup/PITR                         |
| Rotate secrets        | Thay JWT, DB hoặc service credentials           |
| Deploy new version    | Build, migrate, deploy và smoke test            |
| Rollback              | Redeploy image cũ hoặc recovery DB              |

Mỗi runbook cần ghi rõ:

- Điều kiện kích hoạt.

- Người chịu trách nhiệm.

- Các bước thực hiện.

- Cách xác nhận phục hồi.

- Cách xử lý nếu phục hồi thất bại.

12\. Acceptance Criteria

Docker

- Backend chạy bằng Docker.

- Admin Web chạy bằng Docker.

- Simulator chạy bằng Docker.

- PostgreSQL có persistent volume.

- Các service giao tiếp qua internal network.

- Service có health check.

- Container restart không làm mất PostgreSQL data.

Environment

- Có cấu hình local, staging, production.

- Không commit secrets.

- Backend validate environment variables khi startup.

- Database và JWT secrets tách biệt theo environment.

- CORS được giới hạn theo domain.

Logging & Monitoring

- JSON structured logging.

- Request ID xuyên suốt Backend và Simulator.

- Không log PIN, token, private key hoặc raw sensitive APDU.

- Có health/readiness endpoint.

- Có cảnh báo khi DB hoặc Simulator unavailable.

Backup & Recovery

- Daily backup tự động.

- Backup được lưu ngoài production server.

- Backup được mã hóa.

- Có retention policy.

- Có checksum/integrity check.

- Restore test thành công.

- Có runbook database recovery.

- Đã kiểm thử tình huống Simulator restart và mất state.

Deployment

- CI build thành công.

- Có staging deployment.

- Migration chạy độc lập.

- Có image tagging.

- Có rollback application.

- Có smoke test sau deployment.

13\. Implementation Roadmap

Phase 1 – Local Docker Environment

- Tạo deployment repository.

- Dockerfile Backend.

- Dockerfile Admin Web.

- Dockerfile Simulator.

- Docker Compose.

- PostgreSQL volume.

- Health checks.

- .env.example.

**Deliverable:** Toàn bộ hệ thống chạy được trên máy local bằng Docker Compose.

Phase 2 – Environment Separation

- Tách local và staging.

- Thiết lập secrets.

- Thiết lập reverse proxy.

- HTTPS.

- Internal network.

- Database migration job.

**Deliverable:** Có staging environment độc lập.

Phase 3 – Logging & Monitoring

- Structured logging.

- Request correlation.

- Sensitive data filtering.

- Health endpoints.

- Basic metrics.

- Alerting.

**Deliverable:** Có khả năng theo dõi và điều tra lỗi.

Phase 4 – Backup & Recovery

- Automated pg_dump.

- Remote backup storage.

- Backup encryption.

- Retention.

- Restore script.

- Restore test.

- Simulator persistence test.

**Deliverable:** Có quy trình backup/restore được kiểm chứng.

Phase 5 – Production Deployment

- Production infrastructure.

- CI/CD.

- Production secrets.

- Production database.

- Monitoring.

- Recovery runbook.

- Deployment/rollback rehearsal.

**Deliverable:** Hệ thống có thể triển khai và phục hồi theo quy trình.

14\. Architecture Decisions

| **ID** | **Decision**                                      | **Status** |
|--------|---------------------------------------------------|------------|
| DEP-01 | Docker Compose cho local development              | Proposed   |
| DEP-02 | PostgreSQL là authoritative data store            | Accepted   |
| DEP-03 | Production DB ưu tiên managed PostgreSQL          | Proposed   |
| DEP-04 | Backup lưu ngoài production server                | Accepted   |
| DEP-05 | Daily logical backup cho MVP                      | Proposed   |
| DEP-06 | WAL/PITR khi cần RPO thấp                         | Proposed   |
| DEP-07 | JSON structured logging                           | Accepted   |
| DEP-08 | Docker stdout/stderr cho MVP logging              | Proposed   |
| DEP-09 | Loki/Grafana là hướng mở rộng                     | Proposed   |
| DEP-10 | Simulator state persistence phải được kiểm chứng  | Required   |
| DEP-11 | Dev DB không thay thế Production DB               | Accepted   |
| DEP-12 | Production secrets không nằm trong Git hoặc image | Accepted   |

15\. Open Questions

Các quyết định cần xác nhận trước khi triển khai production:

> 1\. **Database hosting:** Dùng managed PostgreSQL hay tự host PostgreSQL trên VPS?
>
> 2\. **Backup storage:** Sử dụng S3-compatible storage hay backup server riêng?
>
> 3\. **Backup target:** Chấp nhận RPO 24 giờ cho MVP hay cần WAL/PITR?
>
> 4\. **Logging:** Bắt đầu bằng Docker logs hay triển khai Loki/Grafana ngay?
>
> 5\. **Deployment:** Dùng một VPS chạy Docker Compose hay tách DB và application thành các máy chủ riêng?
>
> 6\. **Simulator persistence:** jCardSim implementation có hỗ trợ export/import trạng thái virtual card hay không?
>
> 7\. **Availability:** Có cần chạy nhiều Backend replicas hay một instance là đủ cho đồ án?

**Recommendation:** Với phạm vi đồ án hiện tại, nên bắt đầu bằng Docker Compose, một PostgreSQL instance có persistent volume, daily encrypted backup lên remote storage, JSON logs và health checks. Chưa cần Kubernetes, ELK hoặc hệ thống distributed monitoring phức tạp. Tuy nhiên, phải kiểm thử restore database và simulator state ngay từ đầu thay vì để đến giai đoạn cuối.
