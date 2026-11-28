> **Nguồn gốc:** [Simulator Service Design Document.docx](https://docs.google.com/document/d/1tDCN6j0kAfrxzEEvrK7amQfXdpxkjQeD/edit)  
> **Loại:** Nội dung tự động chuyển từ `.docx` sang Markdown; bản gốc tại `../source-docx/`.  
> **Lưu ý:** Có thể cần đối chiếu bản gốc đối với bảng phức tạp, hình vẽ và định dạng đặc biệt.

Simulator Service Design Document

**Phiên bản:** 1.0  
**Trạng thái:** Draft  
**Phạm vi:** Java Card Simulator Service sử dụng Java + jCardSim  
**Tích hợp:** NestJS Backend

1\. Tổng quan

1.1. Mục tiêu

Simulator Service là một service độc lập mô phỏng hoạt động của Java Card nhằm phục vụ phát triển, kiểm thử và trình diễn hệ thống Smart Student Card mà không cần thẻ vật lý.

Service sử dụng jCardSim để:

- Tạo môi trường Java Card ảo.

- Cài đặt Java Card Applet vào card instance.

- Thực thi các APDU Command.

- Nhận và trả về APDU Response.

- Quản lý vòng đời của từng card instance.

- Cung cấp trạng thái và thông tin phiên mô phỏng.

- Hỗ trợ reset, terminate và khởi tạo lại simulator.

Simulator không quản lý nghiệp vụ sinh viên, ví tiền hoặc thanh toán. Các nghiệp vụ này thuộc Backend.

1.2. Phạm vi

In scope

- Quản lý simulator session.

- Khởi tạo Java Card instance.

- Install Applet.

- Select Applet.

- Gửi APDU và nhận response.

- Reset card instance.

- Quản lý timeout và session expiration.

- Quản lý lỗi và trạng thái simulator.

- Cung cấp REST API cho NestJS Backend.

Out of scope

- Quản lý tài khoản sinh viên.

- Quản lý ví và ledger.

- Xác thực JWT của người dùng cuối.

- Xử lý nghiệp vụ thanh toán.

- Lưu trữ dữ liệu nghiệp vụ.

- Quản lý khóa riêng của Backend.

- Mô phỏng giao tiếp NFC vật lý hoặc PC/SC reader.

1.3. Công nghệ

| **Thành phần**       | **Công nghệ**      |
|----------------------|--------------------|
| Runtime              | Java               |
| Java Card Simulation | jCardSim           |
| API Framework        | Spring Boot        |
| API Format           | REST / JSON        |
| Build                | Maven              |
| Validation           | Jakarta Validation |
| Logging              | SLF4J + Logback    |
| Testing              | JUnit 5            |
| Container            | Docker             |

**Lưu ý:** Spring Boot là lựa chọn đề xuất để xây dựng REST API. Có thể thay thế bằng framework Java khác mà không ảnh hưởng đến kiến trúc lõi.

2\. Kiến trúc tổng thể

2.1. System Context

<img src="../assets/simulator-design/media/45434522b674b509a8bb7714bb5c5d1b02e30412.png" style="width:6.5in;height:1.14583in" />

Simulator Service chỉ giao tiếp trực tiếp với Backend.

Flutter và Next.js không được gọi Simulator trực tiếp trong kiến trúc triển khai chính thức.

2.2. Internal Architecture

<img src="../assets/simulator-design/media/403bdbf781364d2c98bfb985a2ef0df22fcf24da.png" style="width:5.5625in;height:9.375in" />

Trách nhiệm từng thành phần

| **Component**                 | **Trách nhiệm**                        |
|-------------------------------|----------------------------------------|
| REST Controller               | Nhận request và trả response           |
| Request Validation            | Kiểm tra format, dữ liệu đầu vào       |
| Simulator Application Service | Điều phối use case                     |
| Session Manager               | Tạo, quản lý, reset, terminate session |
| Session Registry              | Lưu trữ và tra cứu session             |
| jCardSim Adapter              | Che giấu API cụ thể của jCardSim       |
| jCardSim Runtime              | Mô phỏng Java Card                     |
| Java Card Applet              | Thực thi logic của thẻ                 |

**Nguyên tắc quan trọng:** Không để REST Controller phụ thuộc trực tiếp vào jCardSim. Toàn bộ thao tác với thư viện phải đi qua Adapter.

3\. Session Management

Đây là phần quan trọng nhất của Simulator Service.

3.1. Khái niệm Session

Một Simulator Session đại diện cho một Java Card instance đang chạy trong bộ nhớ.

Ví dụ:

> Simulator Session: sim_abc123  
> \|  
> +-- Card Instance  
> \| \|  
> \| +-- jCardSim Runtime  
> \| +-- Java Card Applet  
> \| +-- Applet State  
> \|  
> +-- Session Metadata  
> \|  
> +-- Status  
> +-- Created At  
> +-- Last Activity  
> +-- Expiration

Một session có thể chứa:

- Một card instance.

- Một jCardSim runtime.

- Một applet instance.

- Trạng thái applet và dữ liệu runtime.

- Metadata phục vụ quản lý vòng đời.

Không nên tạo một jCardSim runtime dùng chung cho tất cả card session nếu các card cần trạng thái độc lập.

3.2. Session Lifecycle

Các trạng thái được đề xuất:

| **Status**       | **Ý nghĩa**                                        |
|------------------|----------------------------------------------------|
| CREATED          | Session đã được tạo                                |
| INITIALIZING     | Đang khởi tạo card runtime                         |
| READY            | Runtime sẵn sàng, chưa nhất thiết đã cài Applet    |
| APPLET_INSTALLED | Applet đã cài đặt                                  |
| ACTIVE           | Applet đã được select và có thể nhận APDU          |
| IDLE             | Không có hoạt động trong khoảng thời gian quy định |
| ERROR            | Session gặp lỗi không thể tiếp tục                 |
| TERMINATED       | Session đã bị hủy                                  |
| EXPIRED          | Session hết thời gian sống                         |

Quy tắc chuyển trạng thái:

<img src="../assets/simulator-design/media/0ad3b38dcd5554add310907dbbb6a4d78747a640.png" style="width:5.4375in;height:9.375in" />

Lưu ý:

- READY: Card runtime đã được tạo.

- APPLET_INSTALLED: Applet đã được cài đặt.

- ACTIVE: Applet đã được select.

- IDLE: Session vẫn tồn tại nhưng không hoạt động.

- TERMINATED và EXPIRED: Không thể tiếp tục sử dụng session.

Việc chuyển trạng thái phải được kiểm soát bởi Session Manager, không được cập nhật tùy ý từ Controller.

3.3. Session Data Model

Đề xuất model:

> public class SimulatorSession {  
>   
> private String sessionId;  
>   
> private String cardId;  
>   
> private SessionStatus status;  
>   
> private CardSimulator cardSimulator;  
>   
> private String appletAid;  
>   
> private Instant createdAt;  
>   
> private Instant lastActivityAt;  
>   
> private Instant expiresAt;  
>   
> private String errorCode;  
>   
> }

Trong đó:

- sessionId: ID duy nhất của phiên mô phỏng.

- cardId: ID tham chiếu đến card nghiệp vụ nếu có.

- cardSimulator: Đối tượng runtime của jCardSim.

- appletAid: AID của Applet được cài đặt.

- lastActivityAt: Thời điểm APDU hoặc thao tác hợp lệ gần nhất.

- expiresAt: Thời điểm session hết hạn.

- errorCode: Mã lỗi cuối cùng nếu session gặp lỗi.

cardSimulator chỉ tồn tại trong bộ nhớ và không được serialize vào database hoặc REST response.

3.4. Session Registry

MVP sử dụng In-memory Session Registry.

> public interface SessionRegistry {  
>   
> void save(SimulatorSession session);  
>   
> Optional\<SimulatorSession\> findById(String sessionId);  
>   
> void remove(String sessionId);  
>   
> boolean exists(String sessionId);  
>   
> List\<SimulatorSession\> findExpiredSessions();  
>   
> }

Implementation:

> @Component  
> public class InMemorySessionRegistry  
> implements SessionRegistry {  
>   
> private final Map\<String, SimulatorSession\> sessions =  
> new ConcurrentHashMap\<\>();  
>   
> }

Vì sao chọn In-memory?

jCardSim runtime là đối tượng có trạng thái phức tạp, không phù hợp để serialize và phục hồi nguyên trạng từ PostgreSQL.

Do đó:

- PostgreSQL không lưu runtime object.

- Redis không phải nơi lưu runtime object.

- Session Registry quản lý runtime trong RAM.

- Backend chỉ lưu metadata cần thiết nếu có nhu cầu audit hoặc tracking.

Giới hạn

Khi Simulator Service restart:

- Toàn bộ session trong RAM bị mất.

- Những session cũ không thể tiếp tục sử dụng.

- Backend phải tạo session mới.

- Card instance phải được khởi tạo và provision lại.

Không được giả định rằng session ID cũ có thể phục hồi sau khi service restart.

3.5. Session Timeout

Đề xuất cấu hình ban đầu:

| **Configuration**       | **Giá trị**  |
|-------------------------|--------------|
| Session TTL             | 30 phút      |
| Idle Timeout            | 10 phút      |
| Cleanup Interval        | 60 giây      |
| Max APDU Request Size   | 65,535 bytes |
| Max Concurrent Sessions | Configurable |

Các giá trị trên là cấu hình MVP để kiểm thử, không phải giới hạn cố định của jCardSim.

Quy tắc timeout

- Session được tạo với TTL mặc định 30 phút.

- Mỗi thao tác hợp lệ cập nhật lastActivityAt.

- Session không hoạt động quá 10 phút chuyển sang IDLE hoặc EXPIRED tùy chính sách.

- Session hết TTL chuyển thành EXPIRED.

- Cleanup Job định kỳ xóa runtime đã hết hạn khỏi Registry.

Cần phân biệt:

- Idle Timeout: Không hoạt động trong một khoảng thời gian.

- Absolute TTL: Tổng thời gian sống tối đa của session.

Không nên tự động gia hạn absolute TTL vô hạn chỉ vì client liên tục gửi request.

3.6. Concurrent Access

Một session không nên xử lý đồng thời nhiều APDU Command.

Lý do:

- Applet có trạng thái nội bộ.

- APDU Command có thể thay đổi trạng thái PIN, counter hoặc dữ liệu.

- Hai lệnh chạy đồng thời có thể gây sai lệch thứ tự thực thi.

Giải pháp MVP:

- Mỗi session có một execution lock.

- APDU trên cùng session được xử lý tuần tự.

- Các session khác nhau vẫn được xử lý song song.

Ví dụ:

> Session A:  
> APDU 1 ----\> APDU 2 ----\> APDU 3  
>   
> Session B:  
> APDU 1 ----\> APDU 2  
>   
> Session A và B có thể chạy đồng thời.

Nếu một session đang xử lý APDU, request tiếp theo có thể nhận HTTP 409 SESSION_BUSY thay vì chờ vô hạn.

4\. REST API Contract

Base URL:

> /api/v1

Content-Type:

> Content-Type: application/json

Tất cả API quản lý session đều yêu cầu xác thực service-to-service trong môi trường triển khai. Không public Simulator Service trực tiếp ra Internet.

4.1. Create Simulator Session

**Endpoint**

> POST /api/v1/simulators

Mục đích:

Tạo một Java Card simulator session mới.

Request:

> {  
> "cardId": "card_123",  
> "profile": "STUDENT_CARD_V1",  
> "metadata": {  
> "environment": "development"  
> }  
> }

| **Field** | **Type** | **Required** | **Description**    |
|-----------|----------|--------------|--------------------|
| cardId    | string   | No           | ID card nghiệp vụ  |
| profile   | string   | Yes          | Cấu hình simulator |
| metadata  | object   | No           | Metadata tùy chọn  |

Response 201 Created:

> {  
> "success": true,  
> "data": {  
> "sessionId": "sim_abc123",  
> "cardId": "card_123",  
> "status": "READY",  
> "createdAt": "2026-11-05T10:00:00Z",  
> "expiresAt": "2026-11-05T10:30:00Z"  
> }  
> }

Luồng xử lý:

> 1\. Validate request.
>
> 2\. Kiểm tra giới hạn concurrent sessions.
>
> 3\. Sinh session ID.
>
> 4\. Khởi tạo jCardSim runtime.
>
> 5\. Đăng ký session vào Registry.
>
> 6\. Trả metadata cho Backend.

Nếu khởi tạo thất bại, không đăng ký một session giả ở trạng thái READY.

4.2. Get Session Status

**Endpoint**

> GET /api/v1/simulators/{sessionId}/status

Response:

> {  
> "success": true,  
> "data": {  
> "sessionId": "sim_abc123",  
> "cardId": "card_123",  
> "status": "ACTIVE",  
> "applet": {  
> "installed": true,  
> "selected": true,  
> "aid": "A00000000101"  
> },  
> "createdAt": "2026-11-05T10:00:00Z",  
> "lastActivityAt": "2026-11-05T10:05:00Z",  
> "expiresAt": "2026-11-05T10:30:00Z"  
> }  
> }

Không trả về:

- Private key.

- PIN.

- Runtime object.

- Dữ liệu nhạy cảm của Applet.

4.3. Install Applet

**Endpoint**

> POST /api/v1/simulators/{sessionId}/applet/install

Request:

> {  
> "appletAid": "A00000000101",  
> "packageAid": "A000000001",  
> "installParameters": "01020304"  
> }

Mô tả:

- appletAid: AID của Applet.

- packageAid: AID của package.

- installParameters: Install data dạng HEX.

Response:

> {  
> "success": true,  
> "data": {  
> "sessionId": "sim_abc123",  
> "status": "APPLET_INSTALLED",  
> "appletAid": "A00000000101",  
> "installedAt": "2026-11-05T10:01:00Z"  
> }  
> }

Quy tắc:

- Chỉ cho phép install khi session ở trạng thái READY.

- Kiểm tra AID hợp lệ.

- Không cho phép install lại cùng Applet một cách tùy tiện.

- Nếu cài đặt thất bại, trả lỗi rõ ràng và cập nhật trạng thái phù hợp.

4.4. Select Applet

Có thể thực hiện select Applet thông qua APDU SELECT thay vì tạo một API riêng.

APDU ví dụ:

> 00 A4 04 00 07 A0 00 00 00 01 01 00

Trong đó AID cần khớp với Applet được cài đặt.

Select thành công sẽ chuyển session sang ACTIVE.

4.5. Transmit APDU

**Endpoint**

> POST /api/v1/simulators/{sessionId}/apdu

Mục đích:

Gửi APDU Command đến Java Card instance và nhận APDU Response.

Request:

> {  
> "command": "00A4040007A0000000010100"  
> }

Response thành công ở tầng HTTP:

> {  
> "success": true,  
> "data": {  
> "sessionId": "sim_abc123",  
> "command": "00A4040007A0000000010100",  
> "response": "9000",  
> "data": "",  
> "sw1": "90",  
> "sw2": "00",  
> "statusWord": "9000",  
> "executionTimeMs": 3  
> }  
> }

Response khi Applet trả về lỗi nghiệp vụ Java Card:

> {  
> "success": true,  
> "data": {  
> "sessionId": "sim_abc123",  
> "command": "0020000004",  
> "response": "6300",  
> "data": "",  
> "sw1": "63",  
> "sw2": "00",  
> "statusWord": "6300",  
> "executionTimeMs": 2  
> }  
> }

Điểm quan trọng:

**HTTP 200 không đồng nghĩa APDU thành công.**

- HTTP status biểu thị kết quả xử lý API.

- statusWord biểu thị kết quả thực thi APDU.

Backend cần đọc statusWord để quyết định nghiệp vụ.

APDU Response Structure

| **Field**       | **Ý nghĩa**                          |
|-----------------|--------------------------------------|
| response        | Toàn bộ APDU response HEX            |
| data            | Response data, không bao gồm SW1/SW2 |
| sw1             | Status byte thứ nhất                 |
| sw2             | Status byte thứ hai                  |
| statusWord      | Kết hợp SW1 + SW2                    |
| executionTimeMs | Thời gian thực thi                   |

Ví dụ:

> Response: 112233449000  
>   
> Data: 11223344  
> SW1: 90  
> SW2: 00  
> StatusWord: 9000

Quy tắc validate

- Chỉ nhận HEX string.

- Không chấp nhận ký tự ngoài \[0-9A-Fa-f\].

- Chuỗi phải có số ký tự chẵn.

- Kiểm tra tối thiểu độ dài APDU.

- Giới hạn kích thước request.

- Không tự ý thay đổi nội dung APDU.

- Không ghi log dữ liệu nhạy cảm trong APDU.

4.6. Reset Simulator

**Endpoint**

> POST /api/v1/simulators/{sessionId}/reset

Request:

> {  
> "mode": "RESET_CARD"  
> }

Hai mode đề xuất:

| **Mode**   | **Ý nghĩa**                                     |
|------------|-------------------------------------------------|
| RESET_CARD | Reset trạng thái card theo khả năng của runtime |
| RECREATE   | Hủy runtime cũ và tạo lại card instance         |

Response:

> {  
> "success": true,  
> "data": {  
> "sessionId": "sim_abc123",  
> "status": "READY",  
> "resetMode": "RESET_CARD",  
> "resetAt": "2026-11-05T10:10:00Z"  
> }  
> }

Cần phân biệt rõ:

- Reset card không đồng nghĩa xóa toàn bộ dữ liệu persistent.

- Recreate tạo runtime mới, dữ liệu trong runtime cũ có thể mất.

- Không được mặc định rằng mọi dữ liệu Applet đều được khôi phục sau reset.

Đối với test, nên có thêm cơ chế tạo session mới để bảo đảm trạng thái sạch.

4.7. Terminate Session

**Endpoint**

> DELETE /api/v1/simulators/{sessionId}

Response:

> {  
> "success": true,  
> "data": {  
> "sessionId": "sim_abc123",  
> "status": "TERMINATED",  
> "terminatedAt": "2026-11-05T10:15:00Z"  
> }  
> }

Xử lý:

> 1\. Kiểm tra session tồn tại.
>
> 2\. Ngăn request APDU mới.
>
> 3\. Chờ request đang xử lý hoàn tất hoặc áp dụng timeout.
>
> 4\. Hủy runtime nếu API jCardSim hỗ trợ lifecycle tương ứng.
>
> 5\. Xóa session khỏi Registry.
>
> 6\. Đánh dấu session đã terminate trong phạm vi quản lý hiện tại.

Việc xóa session phải idempotent ở mức API: xóa một session đã bị xóa không làm service crash.

5\. API Error Contract

5.1. Response Format

> {  
> "success": false,  
> "error": {  
> "code": "SESSION_NOT_FOUND",  
> "message": "Simulator session does not exist",  
> "details": null  
> }  
> }

5.2. HTTP Status Mapping

| **HTTP** | **Error Code**           | **Ý nghĩa**                                        |
|----------|--------------------------|----------------------------------------------------|
| 400      | INVALID_REQUEST          | Request không hợp lệ                               |
| 401      | UNAUTHORIZED             | Thiếu hoặc sai service credential                  |
| 403      | FORBIDDEN                | Không có quyền                                     |
| 404      | SESSION_NOT_FOUND        | Không tìm thấy session                             |
| 409      | SESSION_BUSY             | Session đang xử lý APDU                            |
| 409      | INVALID_SESSION_STATE    | Không thể thực hiện thao tác ở trạng thái hiện tại |
| 413      | APDU_TOO_LARGE           | APDU vượt giới hạn                                 |
| 422      | INVALID_APDU             | APDU sai format                                    |
| 429      | SESSION_LIMIT_EXCEEDED   | Vượt giới hạn session                              |
| 500      | SIMULATOR_INTERNAL_ERROR | Lỗi nội bộ                                         |
| 503      | SIMULATOR_UNAVAILABLE    | Runtime chưa sẵn sàng                              |

5.3. Phân biệt lỗi API và lỗi APDU

Ví dụ:

| **Trường hợp**                         | **HTTP** | **Status Word**                |
|----------------------------------------|----------|--------------------------------|
| Gửi APDU sai format                    | 422      | Không có                       |
| Session không tồn tại                  | 404      | Không có                       |
| APDU hợp lệ nhưng sai PIN              | 200      | 63Cx hoặc SW Applet định nghĩa |
| APDU thực thi thành công               | 200      | 9000                           |
| Applet phát sinh exception không xử lý | 500      | Không có response hợp lệ       |

Status Word cụ thể phụ thuộc vào thiết kế Applet. Simulator không nên tự thay đổi SW do Applet trả về.

6\. Authentication và Network Security

Simulator Service không phải public API.

6.1. Service-to-service Authentication

MVP có thể sử dụng:

> Authorization: Bearer \<SIMULATOR_SERVICE_TOKEN\>

Token được cấu hình qua environment variable hoặc secret manager.

Không hardcode token trong source code.

6.2. Network

Đề xuất:

> Internet  
> \|  
> v  
> NestJS Backend  
> \|  
> \| Private Network  
> v  
> Simulator Service

Simulator chỉ nhận request từ Backend hoặc các thành phần được cấp quyền.

6.3. Security Requirements

- Không expose API trực tiếp cho Flutter hoặc Next.js.

- Không log PIN, private key hoặc dữ liệu bí mật.

- Không trả về private key qua REST.

- Validate toàn bộ APDU request.

- Giới hạn request rate và concurrent session.

- Có timeout cho APDU execution.

- Không cho phép tải hoặc cài Applet tùy ý từ người dùng.

- Chỉ sử dụng Applet artifact được kiểm soát.

- Không coi Simulator là môi trường an toàn tương đương Java Card phần cứng.

**Lưu ý:** jCardSim phục vụ mô phỏng và kiểm thử. Các kết quả từ simulator không thay thế kiểm thử trên thẻ Java Card thực tế.

7\. Tích hợp với NestJS Backend

7.1. Integration Architecture

Backend không phụ thuộc trực tiếp vào jCardSim.

Backend sử dụng abstraction:

> export interface SmartCardPort {  
> createSession(  
> request: CreateSimulatorSessionRequest  
> ): Promise\<SimulatorSessionResponse\>;  
>   
> installApplet(  
> sessionId: string,  
> request: InstallAppletRequest  
> ): Promise\<InstallAppletResponse\>;  
>   
> transmitApdu(  
> sessionId: string,  
> command: string  
> ): Promise\<ApduResponse\>;  
>   
> getStatus(  
> sessionId: string  
> ): Promise\<SimulatorStatusResponse\>;  
>   
> reset(  
> sessionId: string,  
> mode: string  
> ): Promise\<void\>;  
>   
> terminate(  
> sessionId: string  
> ): Promise\<void\>;  
> }

Implementation:

> SmartCardPort  
> \|  
> +-- SimulatorAdapter  
> \| \|  
> \| +-- HTTP Client  
> \| \|  
> \| +-- Simulator Service  
> \|  
> +-- PhysicalCardAdapter (future)

Trong MVP, chỉ cần SimulatorAdapter.

Sau này có thể bổ sung adapter giao tiếp với card reader vật lý mà không cần thay đổi nghiệp vụ của các module Backend.

7.2. Session Ownership

Backend là thành phần sở hữu quan hệ giữa card nghiệp vụ và simulator session.

Ví dụ:

> Backend  
> \|  
> +-- Card ID: card_123  
> \|  
> +-- Simulator Session ID: sim_abc123

Backend nên lưu metadata:

| **Field**            | **Description**         |
|----------------------|-------------------------|
| card_id              | Card nghiệp vụ          |
| simulator_session_id | Session ID              |
| simulator_instance   | Simulator host/instance |
| status               | Trạng thái session      |
| created_at           | Thời điểm tạo           |
| last_seen_at         | Lần cuối kiểm tra       |

Không nhất thiết lưu toàn bộ session lifecycle trong PostgreSQL. Đây là metadata phục vụ quản lý và khôi phục luồng làm việc.

7.3. Provisioning Flow

<img src="../assets/simulator-design/media/2d3894049c8e3197a62e9e1c26cab3c021c42491.png" style="width:6.5in;height:5.15625in" />

Backend chỉ cập nhật card sang ACTIVE khi tất cả bước provisioning bắt buộc hoàn tất.

Nếu một bước thất bại:

- Card không được ACTIVE.

- Ghi nhận lỗi provisioning.

- Giữ trạng thái PENDING hoặc chuyển sang FAILED theo nghiệp vụ.

- Có thể terminate session lỗi.

- Không tự động tạo card mới khi retry nếu chưa kiểm tra trạng thái trước đó.

7.4. APDU Execution Flow

<img src="../assets/simulator-design/media/3cf2846729f8e04badb13066210c3fcf021e21e0.png" style="width:6.5in;height:4.09375in" />

Backend phải diễn giải Status Word theo từng APDU command.

Không nên để Flutter hoặc Next.js tự quyết định kết quả nghiệp vụ dựa trên response thô của Simulator.

8\. Session Recovery và Failure Handling

8.1. Simulator Restart

Khi Simulator Service restart:

> Before restart:  
> sim_001 -\> Runtime A  
> sim_002 -\> Runtime B  
> sim_003 -\> Runtime C  
>   
> After restart:  
> Runtime A -\> Lost  
> Runtime B -\> Lost  
> Runtime C -\> Lost

Backend không được tiếp tục sử dụng các session cũ.

Cơ chế đề xuất:

> 1\. Backend phát hiện Simulator không còn hoạt động.
>
> 2\. Đánh dấu các session mapping hiện tại là UNKNOWN hoặc LOST.
>
> 3\. Khi cần thao tác card, Backend tạo session mới.
>
> 4\. Cài lại Applet.
>
> 5\. Thực hiện provisioning/re-initialization phù hợp.
>
> 6\. Cập nhật mapping sang session mới.

Cần phân biệt:

- Tạo runtime mới.

- Khôi phục trạng thái Applet.

- Provision lại khóa và dữ liệu.

Ba việc này không đồng nghĩa với nhau.

8.2. Session Reconciliation

Backend có thể định kỳ kiểm tra session:

> GET /api/v1/simulators/{sessionId}/status

Nếu trả về 404 hoặc service không còn nhận diện session:

- Đánh dấu session mapping là LOST.

- Không tiếp tục gửi APDU.

- Thực hiện quy trình recovery.

Không tự động provision lại khóa nếu chưa xác định được trạng thái của card trước đó.

8.3. APDU Timeout

Nếu APDU request timeout, Backend không thể mặc định rằng Applet chưa thực thi lệnh.

Ví dụ:

> Backend sends PAYMENT APDU  
> \|  
> v  
> Simulator executes APDU  
> \|  
> v  
> Network timeout

Backend không biết chắc APDU đã chạy hay chưa.

Vì vậy:

- Không retry mù quáng với các APDU làm thay đổi trạng thái.

- Thiết kế command có transaction ID hoặc sequence counter khi phù hợp.

- Kiểm tra trạng thái trước khi gửi lại.

- Đối với nghiệp vụ tiền, Backend vẫn phải dùng idempotency key và ledger transaction.

- Simulator timeout không được đồng nhất với payment failure.

Đây là điểm cần đặc biệt chú ý khi triển khai các APDU như TOP_UP hoặc PAYMENT.

9\. Logging và Monitoring

9.1. Log Fields

Mỗi log nên có:

> {  
> "timestamp": "2026-11-05T10:00:00Z",  
> "level": "INFO",  
> "service": "smart-card-simulator",  
> "sessionId": "sim_abc123",  
> "operation": "APDU_TRANSMIT",  
> "executionTimeMs": 3,  
> "status": "SUCCESS"  
> }

Không log:

- PIN.

- Private key.

- Secret provisioning data.

- APDU payload nhạy cảm.

- Nội dung dữ liệu cá nhân chưa được bảo vệ.

Trong môi trường development có thể bật chế độ trace APDU đã được kiểm soát để debug, nhưng phải mặc định tắt ở môi trường production.

9.2. Metrics

Các metrics cần theo dõi:

| **Metric**                | **Ý nghĩa**                 |
|---------------------------|-----------------------------|
| active_sessions           | Số session đang hoạt động   |
| total_sessions_created    | Tổng session đã tạo         |
| session_expired_total     | Số session hết hạn          |
| apdu_requests_total       | Tổng APDU request           |
| apdu_execution_duration   | Thời gian thực thi APDU     |
| apdu_errors_total         | Số APDU lỗi                 |
| simulator_errors_total    | Số lỗi runtime              |
| session_creation_failures | Số lần tạo session thất bại |

10\. Project Structure

Đề xuất:

> smart-card-simulator/  
> │  
> ├── src/  
> │ ├── main/  
> │ │ ├── java/com/example/simulator/  
> │ │ │ │  
> │ │ │ ├── SimulatorApplication.java  
> │ │ │ │  
> │ │ │ ├── api/  
> │ │ │ │ ├── SimulatorController.java  
> │ │ │ │ ├── dto/  
> │ │ │ │ └── exception/  
> │ │ │ │  
> │ │ │ ├── application/  
> │ │ │ │ ├── SimulatorService.java  
> │ │ │ │ ├── SessionManager.java  
> │ │ │ │ └── ApduService.java  
> │ │ │ │  
> │ │ │ ├── domain/  
> │ │ │ │ ├── session/  
> │ │ │ │ ├── apdu/  
> │ │ │ │ └── simulator/  
> │ │ │ │  
> │ │ │ ├── infrastructure/  
> │ │ │ │ ├── jcardsim/  
> │ │ │ │ │ ├── JCardSimAdapter.java  
> │ │ │ │ │ └── JCardSimFactory.java  
> │ │ │ │ │  
> │ │ │ ├── registry/  
> │ │ │ │ └── InMemorySessionRegistry.java  
> │ │ │ │  
> │ │ │ └── config/  
> │ │ │ └── SimulatorConfig.java  
> │ │ │  
> │ │ └── resources/  
> │ │ └── application.yml  
> │ │  
> │ └── test/  
> │ └── java/com/example/simulator/  
> │  
> ├── applets/  
> │ └── student-card-applet/  
> │  
> ├── Dockerfile  
> ├── pom.xml  
> └── README.md

Applet có thể được tách thành một Maven module hoặc repository riêng khi phát triển lớn hơn. Ban đầu có thể đặt cùng repository để giảm độ phức tạp build.

11\. Configuration

Ví dụ application.yml:

> server:  
> port: 8081  
>   
> simulator:  
> session:  
> ttl-minutes: 30  
> idle-timeout-minutes: 10  
> cleanup-interval-seconds: 60  
> max-concurrent-sessions: 100  
>   
> apdu:  
> max-command-bytes: 65535  
> execution-timeout-ms: 5000  
>   
> security:  
> service-token: \${SIMULATOR_SERVICE_TOKEN}  
>   
> logging:  
> level:  
> root: INFO  
> com.example.simulator: DEBUG

Các giá trị cần được kiểm chứng bằng benchmark và khả năng thực tế của jCardSim, đặc biệt là số lượng session đồng thời và thời gian xử lý APDU.

12\. Testing Strategy

12.1. Unit Test

Kiểm thử:

- Session Manager.

- Session lifecycle.

- State transition.

- APDU validation.

- Session timeout.

- Error mapping.

- Concurrency lock.

12.2. Integration Test

Kiểm thử:

> 1\. Create session.
>
> 2\. Install Applet.
>
> 3\. Select Applet.
>
> 4\. Send APDU.
>
> 5\. Receive response.
>
> 6\. Reset card.
>
> 7\. Terminate session.

12.3. Scenario Test

| **Scenario**                    | **Expected Result**                                  |
|---------------------------------|------------------------------------------------------|
| Tạo session hợp lệ              | 201 Created                                          |
| Tạo session vượt giới hạn       | 429                                                  |
| Install Applet thành công       | APPLET_INSTALLED                                     |
| Select Applet hợp lệ            | 9000                                                 |
| APDU sai HEX                    | 422                                                  |
| APDU trên session không tồn tại | 404                                                  |
| Gửi APDU đồng thời              | Một request được xử lý, request khác có thể nhận 409 |
| Session idle quá thời gian      | IDLE hoặc EXPIRED theo policy                        |
| Session hết TTL                 | EXPIRED                                              |
| Service restart                 | Session cũ không còn tồn tại                         |
| Terminate session               | TERMINATED                                           |

12.4. End-to-End Test

Tích hợp với NestJS:

- Backend tạo session.

- Backend cài Applet.

- Backend gửi APDU.

- Backend nhận và diễn giải Status Word.

- Backend xử lý lỗi Simulator.

- Backend recovery khi session bị mất.

13\. Implementation Roadmap

Phase 1 — Simulator Core

- Khởi tạo Spring Boot project.

- Tích hợp jCardSim.

- Tạo JCardSim Adapter.

- Tạo Java Card instance.

- Xây dựng Session Registry.

- Tạo Session Manager.

- Viết unit test.

**Deliverable:** Có thể tạo và quản lý một Java Card instance trong RAM.

Phase 2 — REST API

- Create Session API.

- Get Session Status API.

- Install Applet API.

- APDU Transmit API.

- Reset API.

- Terminate API.

- API error contract.

- Service authentication.

**Deliverable:** Có thể thao tác với Java Card ảo thông qua REST API.

Phase 3 — Applet Integration

- Tạo Student Card Applet.

- Install Applet vào jCardSim.

- Select Applet.

- Implement APDU commands.

- Test Status Word.

- Test PIN verification.

- Test key generation và signing theo khả năng hỗ trợ của jCardSim.

**Deliverable:** Simulator có thể chạy các chức năng của Student Card Applet.

Phase 4 — Lifecycle và Reliability

- Idle timeout.

- Absolute TTL.

- Cleanup Job.

- Concurrent session handling.

- APDU timeout.

- Session recovery.

- Logging và metrics.

- Docker deployment.

**Deliverable:** Simulator Service có thể vận hành ổn định trong môi trường development.

Phase 5 — Backend Integration

- Implement SimulatorAdapter trong NestJS.

- Tích hợp SmartCardPort.

- Provisioning flow.

- APDU execution flow.

- Session reconciliation.

- E2E testing.

**Deliverable:** Backend có thể điều khiển Java Card ảo thông qua Simulator Service.

14\. Architecture Decisions

| **Decision**       | **Lựa chọn**           | **Lý do**                                                 |
|--------------------|------------------------|-----------------------------------------------------------|
| Simulator runtime  | jCardSim               | Mô phỏng Java Card                                        |
| Runtime storage    | In-memory              | Runtime object không phù hợp với persistence thông thường |
| Communication      | REST API               | Dễ tích hợp và debug                                      |
| Session ownership  | Simulator Service      | Service quản lý runtime                                   |
| Business ownership | NestJS                 | Tách biệt mô phỏng và nghiệp vụ                           |
| Session mapping    | PostgreSQL metadata    | Backend theo dõi session                                  |
| APDU execution     | Sequential per session | Bảo đảm thứ tự trạng thái                                 |
| Runtime recovery   | Recreate + reprovision | Không thể phục hồi runtime từ RAM sau restart             |

15\. Các vấn đề cần chốt trước khi triển khai

> 1\. **Session persistence:** MVP chấp nhận mất toàn bộ runtime session khi Simulator Service restart. Không lưu trạng thái runtime xuống database.
>
> 2\. **Session ownership:** Backend lưu simulator_session_id, còn Simulator Service quản lý đối tượng runtime thực tế.
>
> 3\. **Applet artifact:** Applet được build và đóng gói trước, Simulator chỉ cài artifact đã được cấu hình. Không cho phép client upload Applet tùy ý.
>
> 4\. **Concurrency:** Mỗi session chỉ xử lý một APDU tại một thời điểm.
>
> 5\. **Recovery:** Không tự động tạo lại khóa hoặc provision lại card nếu chưa xác định trạng thái của card nghiệp vụ.
>
> 6\. **Physical Card:** Khi chuyển sang thẻ vật lý, Backend thay SimulatorAdapter bằng adapter giao tiếp reader. Các nghiệp vụ phía trên tiếp tục sử dụng SmartCardPort.

**Kết luận:** Simulator Service là một môi trường thực thi Java Card độc lập, không phải một Backend nghiệp vụ thứ hai. Thiết kế này cho phép phát triển Applet, kiểm thử APDU và tích hợp với Backend ngay từ MVP, đồng thời giữ khả năng thay thế simulator bằng thẻ Java Card vật lý trong tương lai.
