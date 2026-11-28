> **Nguồn gốc:** [Java Card Design Document.docx](https://docs.google.com/document/d/1ckRoi2mAngiO1G_ltuFCuIasrfan2_C5/edit)  
> **Loại:** Nội dung tự động chuyển từ `.docx` sang Markdown; bản gốc tại `../source-docx/`.  
> **Lưu ý:** Có thể cần đối chiếu bản gốc đối với bảng phức tạp, hình vẽ và định dạng đặc biệt.

# Java Card Design Document

## Applet Architecture & APDU Specification

**Project:** Smart Student Card  
**Version:** 1.0  
**Status:** Draft  
**Platform:** Java Card + jCardSim  
**Integration:** NestJS Backend / Simulator Service / Flutter  
**Architecture:** Modular Applet + APDU Protocol

# 1. Tổng quan

## 1.1. Mục tiêu

Tài liệu định nghĩa kiến trúc Java Card Applet và giao thức APDU dùng trong hệ thống Smart Student Card.

Applet là thành phần chịu trách nhiệm thực hiện các thao tác bảo mật trực tiếp trên Java Card:

- Quản lý PIN và trạng thái xác thực.

- Quản lý vòng đời và trạng thái bảo mật của thẻ.

- Lưu trữ private key an toàn trong phạm vi nền tảng thẻ.

- Sinh và cung cấp public key.

- Ký dữ liệu giao dịch.

- Quản lý transaction counter chống replay.

- Lưu trữ dữ liệu hồ sơ đã mã hóa.

- Thực hiện các thao tác mật mã được nền tảng hỗ trợ.

Simulator Service chỉ tạo môi trường chạy Applet và chuyển tiếp APDU. Backend quản lý nghiệp vụ và xác minh kết quả.

## 1.2. Các thành phần liên quan

| **Thành phần**    | **Trách nhiệm**                                    |
|-------------------|----------------------------------------------------|
| Flutter App       | Giao diện người dùng, nhập PIN, gửi yêu cầu        |
| NestJS Backend    | Quản lý nghiệp vụ, sinh challenge, xác minh chữ ký |
| Simulator Service | Tạo Java Card instance, truyền APDU                |
| Java Card Applet  | Xác thực PIN, quản lý khóa, ký dữ liệu             |
| jCardSim          | Mô phỏng môi trường Java Card                      |
| PostgreSQL        | Lưu public key, card metadata, wallet và ledger    |

## 1.3. Nguyên tắc thiết kế

> 1\. Applet không xử lý nghiệp vụ đăng nhập hoặc phân quyền của Backend.
>
> 2\. PIN chỉ được gửi qua APDU đến Applet, không gửi đến Backend.
>
> 3\. Private key không được xuất khỏi Applet.
>
> 4\. Public key được Backend đăng ký và sử dụng để xác minh chữ ký.
>
> 5\. Giao dịch phải được ký với đầy đủ transaction context.
>
> 6\. Mỗi giao dịch ký thành công phải sử dụng một counter mới.
>
> 7\. Applet không được tự quyết định kết quả ghi sổ của Backend.
>
> 8\. APDU phải có format cố định, không phụ thuộc JSON.
>
> 9\. Không cho phép các lệnh thay đổi trạng thái được thực thi khi thẻ chưa đủ điều kiện.
>
> 10\. Giao thức phải có khả năng chuyển từ jCardSim sang Java Card vật lý.

# 2. Applet Architecture

## 2.1. Tổng quan kiến trúc

Applet được thiết kế theo hướng modular monolith bên trong một Java Card Applet.

Các module có trách nhiệm riêng nhưng cùng hoạt động trong một Applet instance.

<img src="../assets/java-card-design/media/image4.png" style="width:6.5in;height:2.38542in" />

## 2.2. Các module

| **Module**            | **Trách nhiệm**                                 | **Priority** |
|-----------------------|-------------------------------------------------|--------------|
| APDU Dispatcher       | Phân tích CLA, INS, P1, P2 và điều phối command | P0           |
| CardStateManager      | Quản lý trạng thái thẻ                          | P0           |
| PinManager            | Xác thực, đổi PIN, giới hạn số lần sai          | P0           |
| KeyManager            | Tạo và quản lý key pair                         | P0           |
| CounterManager        | Quản lý transaction counter                     | P0           |
| SignatureManager      | Ký transaction payload                          | P0           |
| SecurityPolicy        | Kiểm tra điều kiện thực thi command             | P0           |
| StudentProfileManager | Lưu dữ liệu hồ sơ được mã hóa                   | P1           |
| CryptoManager         | AES encrypt/decrypt                             | P1           |
| WalletManager         | Không triển khai số dư authoritative trong MVP  | Future       |

## 2.3. APDU Entry Point

Đây là điểm tiếp nhận tất cả APDU Command.

Nhiệm vụ:

> 1\. Nhận APDU từ Java Card Runtime.
>
> 2\. Kiểm tra CLA.
>
> 3\. Đọc INS, P1, P2.
>
> 4\. Xác định command handler.
>
> 5\. Kiểm tra trạng thái bảo mật.
>
> 6\. Gọi module tương ứng.
>
> 7\. Trả response data và Status Word.

Ví dụ cấu trúc:

> public class StudentCardApplet extends Applet {  
>   
> private PinManager pinManager;  
> private CardStateManager cardStateManager;  
> private KeyManager keyManager;  
> private CounterManager counterManager;  
> private SignatureManager signatureManager;  
>   
> public void process(APDU apdu) {  
>   
> if (selectingApplet()) {  
> return;  
> }  
>   
> byte\[\] buffer = apdu.getBuffer();  
>   
> byte cla = buffer\[ISO7816.OFFSET_CLA\];  
> byte ins = buffer\[ISO7816.OFFSET_INS\];  
> byte p1 = buffer\[ISO7816.OFFSET_P1\];  
> byte p2 = buffer\[ISO7816.OFFSET_P2\];  
>   
> // Validate CLA and dispatch command.  
> }  
> }

Đây là skeleton kiến trúc, chưa phải implementation hoàn chỉnh. Các command handler phải đọc dữ liệu APDU bằng API APDU đúng quy trình của Java Card.

## 2.4. Module Details

### 2.4.1. CardStateManager

Quản lý trạng thái của thẻ.

Các trạng thái:

| **State**     | **Ý nghĩa**                           |
|---------------|---------------------------------------|
| UNINITIALIZED | Applet đã cài đặt nhưng chưa khởi tạo |
| INITIALIZED   | Đã khởi tạo thông tin và PIN          |
| ACTIVE        | Thẻ có thể thực hiện chức năng        |
| BLOCKED       | Thẻ bị khóa                           |
| TERMINATED    | Thẻ bị thu hồi hoặc vô hiệu hóa       |

Quy tắc:

- Applet mới cài đặt ở trạng thái UNINITIALIZED.

- Chỉ INITIALIZED mới có thể chuyển sang ACTIVE.

- BLOCKED không được thực hiện giao dịch.

- TERMINATED là trạng thái cuối.

- Trạng thái nghiệp vụ của card trong Backend vẫn là nguồn quyết định quyền sử dụng dịch vụ.

Cần phân biệt trạng thái thẻ trong Applet và trạng thái thẻ trong Backend. Một thẻ có thể đang ACTIVE trong Applet nhưng đã bị khóa ở Backend. Backend phải kiểm tra trạng thái nghiệp vụ trước khi chấp nhận giao dịch.

### 2.4.2. PinManager

Sử dụng OwnerPIN của Java Card API.

Chức năng:

- Thiết lập PIN lần đầu.

- Xác thực PIN.

- Đổi PIN.

- Kiểm soát số lần nhập sai.

- Kiểm tra trạng thái PIN đã được xác thực hay chưa.

Thông số MVP:

| **Configuration**     | **Value**            |
|-----------------------|----------------------|
| PIN Length            | 4–8 bytes            |
| Max Attempts          | 3                    |
| PIN Storage           | OwnerPIN             |
| PIN Plaintext Storage | Không                |
| Reset Validation      | Reset khi card reset |

Quy tắc:

> 1\. PIN mặc định được cấp trong quá trình provisioning.
>
> 2\. Người dùng phải đổi PIN mặc định sau lần xác thực đầu tiên.
>
> 3\. Đổi PIN phải xác thực PIN hiện tại.
>
> 4\. Nhập sai 3 lần sẽ block PIN.
>
> 5\. Không cho phép xác thực hoặc ký giao dịch khi PIN đã bị block.
>
> 6\. Không trả về PIN hoặc PIN hash qua APDU.

OwnerPIN cung cấp cơ chế kiểm soát số lần thử và trạng thái validation. Không tự triển khai một biến boolean đơn giản thay thế cơ chế này.

Lưu ý: OwnerPIN không tự bảo đảm việc bảo vệ PIN khỏi mọi hình thức tấn công vật lý. Bảo mật thực tế còn phụ thuộc chip, Java Card runtime và cấu hình cá thể hóa.

### 2.4.3. KeyManager

Quản lý key pair của thẻ.

MVP ưu tiên:

**ECDSA với curve secp256r1 (NIST P-256).**

Lý do:

- Signature tương đối nhỏ.

- Phù hợp với payload giao dịch.

- Dễ tích hợp xác minh chữ ký tại Backend.

- Phù hợp với bài toán chứng minh public/private key cryptography.

Cấu trúc:

> KeyManager  
> \|  
> +-- generateKeyPair()  
> +-- getPublicKey()  
> +-- getPrivateKeyReference()  
> +-- isKeyInitialized()

Quy tắc:

- Private key được tạo và lưu trong đối tượng key của Applet.

- Không cung cấp command export private key.

- Public key được xuất để Backend đăng ký.

- Key pair không được tự động tạo lại mỗi khi Simulator restart nếu card được provision lại từ một trạng thái đã tồn tại.

- Phải có cơ chế xác định credential version và key lifecycle.

**Lưu ý:** jCardSim và Java Card vật lý có thể hỗ trợ tập thuật toán khác nhau. Phải prototype khả năng tạo EC key pair và ECDSA SHA-256 trên môi trường mục tiêu trước khi chốt implementation.

### 2.4.4. CounterManager

Quản lý transaction counter.

Dữ liệu:

> transactionCounter: unsigned 32-bit integer

Quy tắc:

- Counter khởi tạo bằng 0.

- Tăng trước mỗi lần thực hiện ký giao dịch.

- Counter không được giảm.

- Counter phải được lưu trong persistent memory.

- Nếu ký thất bại sau khi counter đã tăng, vẫn giữ counter mới.

- Backend chỉ chấp nhận counter lớn hơn counter đã ghi nhận trước đó theo policy của card.

Không sử dụng counter trong RAM vì card reset có thể làm mất trạng thái.

MVP sử dụng counter tăng tuần tự. Cơ chế chống rollback thực tế vẫn phụ thuộc vào bảo vệ persistent memory của nền tảng Java Card.

### 2.4.5. SignatureManager

Chịu trách nhiệm ký dữ liệu giao dịch.

Luồng:

> 1\. Nhận transaction payload từ APDU.
>
> 2\. Kiểm tra PIN đã được xác thực.
>
> 3\. Kiểm tra trạng thái thẻ.
>
> 4\. Kiểm tra payload format.
>
> 5\. Tăng transaction counter.
>
> 6\. Ghép counter vào payload ký.
>
> 7\. Ký dữ liệu bằng private key.
>
> 8\. Trả signature và counter.

Backend sẽ:

- Lấy public key đã đăng ký.

- Tái tạo đúng payload.

- Xác minh chữ ký.

- Kiểm tra challenge.

- Kiểm tra counter.

- Kiểm tra payment status và expiration.

- Ghi ledger nếu tất cả điều kiện hợp lệ.

### 2.4.6. StudentProfileManager

Quản lý dữ liệu hồ sơ sinh viên lưu trên thẻ.

MVP chỉ lưu dữ liệu tối thiểu:

| **Field**        | **Storage**                 |
|------------------|-----------------------------|
| Student ID       | Plaintext hoặc mã định danh |
| Full Name        | Encrypted                   |
| Date of Birth    | Encrypted                   |
| Insurance Number | Encrypted                   |
| Photo            | Không lưu                   |

Không lưu toàn bộ hồ sơ lớn trên Java Card.

Dữ liệu cá nhân cần được bảo vệ bằng mã hóa có xác thực.

### 2.4.7. CryptoManager

Phụ trách các chức năng AES.

Đề xuất thuật toán mục tiêu:

- AES-128.

- AES-GCM nếu nền tảng hỗ trợ.

- Nonce duy nhất cho mỗi lần mã hóa với cùng key.

- Authentication tag để kiểm tra tính toàn vẹn.

Tuy nhiên, AES-GCM không được mặc định là có mặt trên mọi Java Card runtime.

Trước khi triển khai, cần kiểm tra:

- Java Card API version.

- Thuật toán AES được hỗ trợ.

- Secure Random implementation.

- Khả năng xử lý GCM.

- Khả năng tương thích giữa jCardSim và thẻ vật lý.

Nếu nền tảng không hỗ trợ GCM, không tự thay bằng chế độ CBC không có cơ chế xác thực. Cần chọn một thiết kế authenticated encryption phù hợp và kiểm thử riêng.

# 3. Applet Data Model

## 3.1. Persistent Data

Dữ liệu cần tồn tại qua card reset.

| **Data**           | **Type**    | **Storage**           |
|--------------------|-------------|-----------------------|
| cardState          | byte        | Persistent            |
| studentId          | byte\[\]    | Persistent            |
| pin                | OwnerPIN    | Persistent object     |
| keyPair            | EC key pair | Persistent key object |
| transactionCounter | 4 bytes     | Persistent            |
| profileCiphertext  | byte\[\]    | Persistent            |
| profileNonce       | byte\[\]    | Persistent            |
| profileAuthTag     | byte\[\]    | Persistent            |
| credentialVersion  | byte        | Persistent            |

## 3.2. Transient Data

Dữ liệu bị xóa khi card reset hoặc deselect theo chính sách.

| **Data**                   | **Purpose**                  |
|----------------------------|------------------------------|
| PIN validation state       | Trạng thái xác thực tạm thời |
| APDU buffer                | Command processing           |
| Temporary signature buffer | Chứa signature tạm thời      |
| Temporary crypto buffer    | Dữ liệu trung gian           |
| Temporary payload buffer   | Transaction payload          |

Sử dụng transient array với CLEAR_ON_RESET hoặc CLEAR_ON_DESELECT tùy mục đích.

Không giữ PIN, private key material hoặc plaintext hồ sơ trong buffer lâu hơn cần thiết.

## 3.3. Persistent vs Backend Data

| **Data**             | **Java Card**                    | **Backend**           |
|----------------------|----------------------------------|-----------------------|
| Card ID              | Có thể lưu                       | Có                    |
| Student ID           | Có thể lưu                       | Có                    |
| Student full profile | Chỉ lưu dữ liệu tối thiểu/mã hóa | Có                    |
| PIN                  | OwnerPIN                         | Không                 |
| Private key          | Có                               | Không                 |
| Public key           | Có                               | Có                    |
| Transaction counter  | Có                               | Có bản ghi đối chiếu  |
| Wallet balance       | Không authoritative              | Có                    |
| Payment history      | Không                            | Có                    |
| Payment challenge    | Nhận qua APDU                    | Quản lý authoritative |

**Quyết định:** Backend/PostgreSQL là nguồn dữ liệu chính thức cho Wallet và Payment. Không triển khai WalletManager như một ví độc lập trên Applet trong MVP.

# 4. APDU Protocol Specification

## 4.1. Tổng quan

APDU là giao thức giao tiếp giữa ứng dụng bên ngoài và Java Card Applet.

Một command APDU có cấu trúc:

> CLA \| INS \| P1 \| P2 \| Lc \| DATA \| Le

| **Field** | **Size**                       | **Description**           |
|-----------|--------------------------------|---------------------------|
| CLA       | 1 byte                         | Class byte                |
| INS       | 1 byte                         | Instruction               |
| P1        | 1 byte                         | Parameter 1               |
| P2        | 1 byte                         | Parameter 2               |
| Lc        | 0 hoặc 1 byte trong short APDU | Độ dài command data       |
| DATA      | Lc bytes                       | Payload                   |
| Le        | 0 hoặc 1 byte trong short APDU | Độ dài response mong muốn |

MVP sử dụng **short APDU**.

- Tối đa 255 bytes command data cho một APDU short.

- Không sử dụng extended APDU trong MVP.

- Payload lớn phải được chia thành nhiều command có thiết kế rõ ràng nếu thật sự cần thiết.

- Không tự động giả định mọi Java Card vật lý đều hỗ trợ extended APDU.

## 4.2. CLA Definition

Sử dụng proprietary CLA:

> CLA = 0x80

Quy ước:

| **CLA** | **Meaning**                                 |
|---------|---------------------------------------------|
| 00      | ISO/IEC 7816 standard command, ví dụ SELECT |
| 80      | Smart Student Card proprietary command      |

SELECT Applet vẫn sử dụng lệnh ISO:

> 00 A4 04 00 ...

## 4.3. INS Mapping

| **INS** | **Command**             | **Description**     | **Priority** |
|---------|-------------------------|---------------------|--------------|
| 0x10    | INITIALIZE_CARD         | Khởi tạo thẻ        | P0           |
| 0x11    | GET_CARD_INFO           | Lấy thông tin thẻ   | P0           |
| 0x12    | GET_CARD_STATUS         | Lấy trạng thái thẻ  | P0           |
| 0x20    | VERIFY_PIN              | Xác thực PIN        | P0           |
| 0x21    | CHANGE_PIN              | Đổi PIN             | P0           |
| 0x22    | GET_PIN_STATUS          | Lấy trạng thái PIN  | P0           |
| 0x30    | GENERATE_KEY_PAIR       | Tạo key pair        | P0           |
| 0x31    | GET_PUBLIC_KEY          | Lấy public key      | P0           |
| 0x32    | GET_TRANSACTION_COUNTER | Lấy counter         | P0           |
| 0x40    | SET_PROFILE             | Ghi hồ sơ mã hóa    | P1           |
| 0x41    | GET_PROFILE             | Lấy hồ sơ mã hóa    | P1           |
| 0x50    | SIGN_TRANSACTION        | Ký giao dịch        | P0           |
| 0x51    | GET_CARD_CAPABILITIES   | Lấy khả năng hỗ trợ | P1           |
| 0x60    | BLOCK_CARD              | Khóa thẻ            | P1           |
| 0x61    | UNBLOCK_CARD            | Mở khóa thẻ         | P1           |
| 0x62    | TERMINATE_CARD          | Vô hiệu hóa thẻ     | P1           |

Không triển khai toàn bộ lệnh ngay từ đầu. P0 là phạm vi cần hoàn thiện để chứng minh chức năng Java Card cốt lõi.

# 5. APDU Command Specification

## 5.1. SELECT APPLET

**Command:** ISO SELECT

> 00 A4 04 00 Lc AID

Ví dụ AID:

> A00000000101

APDU:

> 00 A4 04 00 06 A00000000101

Response thành công:

> 9000

| **Status Word** | **Description**  |
|-----------------|------------------|
| 9000            | Success          |
| 6A82            | Applet not found |
| 6700            | Wrong length     |

Applet AID phải được cấu hình thống nhất giữa:

- Java Card Applet.

- Simulator Service.

- Backend provisioning.

- Test scripts.

## 5.2. INITIALIZE_CARD

**INS:** 0x10

Mục đích:

Khởi tạo thẻ lần đầu sau khi Applet được cài đặt.

Header:

> 80 10 00 00

Request Data:

| **Field**        | **Size** | **Description**   |
|------------------|----------|-------------------|
| protocolVersion  | 1 byte   | Protocol version  |
| cardId           | 16 bytes | UUID dạng binary  |
| studentIdLength  | 1 byte   | Độ dài Student ID |
| studentId        | Variable | Mã sinh viên      |
| initialPinLength | 1 byte   | Độ dài PIN        |
| initialPin       | Variable | PIN ban đầu       |

Ví dụ minh họa:

> 80 10 00 00 Lc  
> 01  
> \<16-byte-card-id\>  
> 0A  
> 53563230323630303031  
> 04  
> 31323334

Trong ví dụ:

- Protocol version: 01.

- Student ID: SV20260001.

- Initial PIN: 1234.

Response:

> 9000

Kết quả:

- Card state chuyển sang INITIALIZED.

- PIN được thiết lập qua OwnerPIN.

- Student ID được lưu.

- Chưa được tự động chuyển sang ACTIVE.

- Key pair được tạo ở bước riêng hoặc trong quy trình provisioning đã định nghĩa.

Quy tắc:

- Chỉ cho phép khi trạng thái là UNINITIALIZED.

- Không cho phép initialize lần thứ hai.

- PIN không được ghi log.

- Backend phải sử dụng kênh provisioning được kiểm soát.

Lưu ý: APDU này có PIN dạng plaintext trong command data. Vì vậy, trong hệ thống thực tế cần kênh cá thể hóa đáng tin cậy và bảo vệ APDU transport phù hợp. jCardSim chạy local không tự tạo ra secure channel.

## 5.3. GET_CARD_INFO

**INS:** 0x11

Mục đích:

Lấy thông tin định danh cơ bản của card.

Request:

> 80 11 00 00 00

Response Data:

| **Field**         | **Size** |
|-------------------|----------|
| protocolVersion   | 1        |
| cardState         | 1        |
| cardId            | 16       |
| studentIdLength   | 1        |
| studentId         | Variable |
| credentialVersion | 1        |

Response:

> DATA \| 9000

Thông tin này không chứa dữ liệu bí mật.

## 5.4. GET_CARD_STATUS

**INS:** 0x12

Request:

> 80 12 00 00 00

Response Data:

| **Field**            | **Size** | **Description**    |
|----------------------|----------|--------------------|
| cardState            | 1        | Card state         |
| pinBlocked           | 1        | PIN blocked flag   |
| pinAttemptsRemaining | 1        | Attempts remaining |
| pinValidated         | 1        | Validation state   |
| keyInitialized       | 1        | Key pair status    |
| profileInitialized   | 1        | Profile status     |

Response:

> DATA \| 9000

Không trả về PIN hoặc thông tin có thể dùng để suy ra PIN.

## 5.5. VERIFY_PIN

**INS:** 0x20

Mục đích:

Xác thực PIN trước khi thực hiện thao tác bảo mật.

Request Data:

> PIN_LENGTH \| PIN

Ví dụ PIN 1234:

> 80 20 00 00 05 04 31 32 33 34

Response:

| **SW** | **Meaning**                         |
|--------|-------------------------------------|
| 9000   | PIN valid                           |
| 63Cx   | PIN invalid, x = attempts remaining |
| 6983   | Authentication method blocked       |
| 6985   | Conditions not satisfied            |

Quy tắc:

- PIN phải được xác thực bằng OwnerPIN.

- Mỗi lần sai làm giảm số lần thử.

- Khi hết số lần thử, PIN bị block.

- Trạng thái xác thực chỉ có hiệu lực theo lifecycle của card.

- Sau reset, trạng thái PIN validated phải bị xóa.

## 5.6. CHANGE_PIN

**INS:** 0x21

Mục đích:

Đổi PIN hiện tại.

Request Data:

> OLD_PIN_LENGTH \| OLD_PIN \| NEW_PIN_LENGTH \| NEW_PIN

Ví dụ:

> 80 21 00 00 0A  
> 04 31 32 33 34  
> 04 35 36 37 38

Trong ví dụ:

- PIN hiện tại: 1234.

- PIN mới: 5678.

Response:

> 9000

Status Word:

| **SW** | **Meaning**              |
|--------|--------------------------|
| 9000   | PIN changed              |
| 63Cx   | Old PIN invalid          |
| 6700   | Invalid length           |
| 6983   | PIN blocked              |
| 6985   | Conditions not satisfied |

Quy tắc:

- Xác thực PIN cũ trong chính command này.

- PIN mới phải nằm trong khoảng 4–8 bytes.

- Không được đổi PIN nếu PIN hiện tại đã bị block.

- Không log command payload.

## 5.7. GET_PIN_STATUS

**INS:** 0x22

Request:

> 80 22 00 00 00

Response:

| **Field**         | **Size** |
|-------------------|----------|
| pinInitialized    | 1        |
| pinValidated      | 1        |
| attemptsRemaining | 1        |
| pinBlocked        | 1        |

Response:

> DATA \| 9000

Không trả về PIN hash hoặc dữ liệu nội bộ của OwnerPIN.

## 5.8. GENERATE_KEY_PAIR

**INS:** 0x30

Mục đích:

Tạo key pair cho card.

Request:

> 80 30 00 00 00

Response:

> 9000

Quy tắc:

- Chỉ cho phép sau khi card đã được initialize.

- Không cho phép tạo lại key pair nếu đã tồn tại, trừ khi có quy trình key rotation riêng.

- Private key được giữ trong Applet.

- Public key được lấy bằng GET_PUBLIC_KEY.

Để tránh mất key ngoài ý muốn, Backend phải kiểm tra trạng thái credential trước khi gọi lệnh này.

## 5.9. GET_PUBLIC_KEY

**INS:** 0x31

Mục đích:

Xuất public key để Backend đăng ký.

Request:

> 80 31 00 00 00

Response Data:

> KEY_ALGORITHM  
> PUBLIC_KEY_LENGTH  
> PUBLIC_KEY

Đề xuất format:

| **Field**         | **Size** |
|-------------------|----------|
| Algorithm ID      | 1 byte   |
| Public key length | 1 byte   |
| Public key        | Variable |

Algorithm ID:

| **Value** | **Algorithm** |
|-----------|---------------|
| 0x01      | ECDSA P-256   |

Public key encoding:

- Uncompressed EC point.

- 65 bytes.

- Format: 04 \|\| X(32 bytes) \|\| Y(32 bytes).

Backend cần chuyển public key sang format phù hợp với thư viện xác minh chữ ký của Node.js.

Response:

> DATA \| 9000

Không bao giờ cung cấp private key qua command này hoặc command khác.

## 5.10. GET_TRANSACTION_COUNTER

**INS:** 0x32

Request:

> 80 32 00 00 00

Response Data:

> COUNTER: 4 bytes, unsigned big-endian

Ví dụ counter = 10:

> 0000000A

Response:

> 0000000A9000

Counter được Backend dùng để đối chiếu và phát hiện replay.

Lưu ý: GET_TRANSACTION_COUNTER chỉ cung cấp thông tin đối chiếu. Backend không được coi việc đọc counter là bằng chứng giao dịch đã được xác thực.

## 5.11. SIGN_TRANSACTION

**INS:** 0x50

Đây là command quan trọng nhất trong MVP.

Mục đích:

Ký transaction payload sau khi người dùng đã xác thực PIN.

### Request Data

Payload được định nghĩa cố định theo binary format.

| **Field**        | **Size** | **Description**                                                          |
|------------------|----------|--------------------------------------------------------------------------|
| protocolVersion  | 1 byte   | Version                                                                  |
| paymentId        | 16 bytes | UUID dạng binary                                                         |
| cardId           | 16 bytes | UUID dạng binary                                                         |
| amount           | 8 bytes  | Unsigned integer, big-endian                                             |
| currency         | 3 bytes  | ASCII, ví dụ VND                                                         |
| merchantCodeHash | 32 bytes | SHA-256 merchant code                                                    |
| challenge        | 32 bytes | Random challenge từ Backend                                              |
| expiresAt        | 8 bytes  | Unix timestamp, milliseconds hoặc seconds theo protocol; v1 chọn seconds |
| counter          | 4 bytes  | Counter do Applet sinh                                                   |

**Tổng payload: 120 bytes.**

Quy ước:

- Amount dùng đơn vị VNĐ.

- Amount phải lớn hơn 0.

- Không sử dụng floating point.

- UUID được encode thành 16 bytes theo thứ tự byte thống nhất.

- merchantCodeHash được tính bằng SHA-256 trên UTF-8 merchant code.

- Challenge có độ dài cố định 32 bytes.

- Timestamp dùng Unix epoch seconds, unsigned big-endian.

### Command

Request từ Backend/Client không gửi counter. Applet tự tăng counter và ghép vào payload trước khi ký.

> 80 50 00 00 78  
> \<120-byte transaction payload without counter\>

Payload đầu vào có 116 bytes, vì counter được Applet tự sinh.

### Internal Processing

> 1\. Kiểm tra card state.
>
> 2\. Kiểm tra PIN đã được xác thực.
>
> 3\. Kiểm tra key pair tồn tại.
>
> 4\. Kiểm tra payload length.
>
> 5\. Tăng persistent transaction counter.
>
> 6\. Tạo signed payload bằng cách ghép counter.
>
> 7\. Tính SHA-256 và ký bằng ECDSA P-256.
>
> 8\. Trả counter và signature.

### Signed Payload

> protocolVersion  
> paymentId  
> cardId  
> amount  
> currency  
> merchantCodeHash  
> challenge  
> expiresAt  
> counter

Tổng: 120 bytes.

### Response Data

| **Field**       | **Size** |
|-----------------|----------|
| counter         | 4 bytes  |
| signatureLength | 1 byte   |
| signature       | 64 bytes |

Signature được chuẩn hóa thành:

> R (32 bytes) \|\| S (32 bytes)

Applet phải chuyển đổi output của Java Card Signature API sang fixed-width format này nếu API/runtime trả về encoding khác.

Response:

> COUNTER \| SIGNATURE_LENGTH \| SIGNATURE \| 9000

### Backend Verification

Backend thực hiện:

> 1\. Kiểm tra payment ID.
>
> 2\. Kiểm tra card ID.
>
> 3\. Kiểm tra amount và currency.
>
> 4\. Kiểm tra merchant code.
>
> 5\. Kiểm tra challenge còn hạn và chưa được sử dụng.
>
> 6\. Kiểm tra expiresAt.
>
> 7\. Kiểm tra counter lớn hơn counter đã ghi nhận.
>
> 8\. Tái tạo chính xác signed payload.
>
> 9\. Xác minh ECDSA signature bằng public key đã đăng ký.
>
> 10\. Hoàn tất payment và ghi ledger trong một database transaction.

**Quan trọng:** Applet ký dữ liệu do Backend cung cấp, nhưng Backend vẫn phải kiểm tra toàn bộ nội dung với payment request gốc. Không được tin amount hoặc merchant code chỉ vì chúng xuất hiện trong chữ ký hợp lệ.

## 5.12. GET_CARD_CAPABILITIES

**INS:** 0x51

Mục đích:

Cho Backend biết Applet hỗ trợ những tính năng nào.

Response Data:

| **Field**             | **Size** |
|-----------------------|----------|
| protocolVersion       | 1        |
| appletVersion         | 2        |
| cryptoCapabilities    | 2        |
| maxCommandDataLength  | 2        |
| maxResponseDataLength | 2        |

Ví dụ capability flags:

| **Bit** | **Capability**      |
|---------|---------------------|
| 0       | ECDSA P-256         |
| 1       | AES                 |
| 2       | SHA-256             |
| 3       | AES-GCM             |
| 4       | Transaction Counter |

Không nên hardcode khả năng crypto chỉ dựa trên việc Applet được cài đặt thành công. Phải kiểm tra runtime và card thực tế.

## 5.13. BLOCK_CARD

**INS:** 0x60

Mục đích:

Đánh dấu card bị khóa ở mức Applet.

Request:

> 80 60 00 00 00

Response:

> 9000

Đối với lệnh này, cần có cơ chế xác thực quản trị riêng trước khi đưa vào production. MVP có thể để Backend điều phối việc khóa thông qua một provisioning/admin policy được kiểm soát.

Không nên để bất kỳ client nào có thể tự gọi BLOCK_CARD.

## 5.14. UNBLOCK_CARD

**INS:** 0x61

Mục đích:

Mở khóa card.

Đây là command nhạy cảm. Không cho phép gọi chỉ bằng cách biết Card ID.

MVP nên hoãn triển khai cho đến khi có thiết kế xác thực quản trị và secure channel phù hợp.

## 5.15. TERMINATE_CARD

**INS:** 0x62

Mục đích:

Vô hiệu hóa Applet/card vĩnh viễn theo chính sách.

Lệnh này có tính phá hủy và không nên triển khai trong P0.

Cần có cơ chế xác thực quản trị, audit và xác nhận rõ ràng trước khi đưa vào vận hành.

# 6. Status Word Specification

## 6.1. Standard Status Words

| **SW** | **Meaning**           |
|--------|-----------------------|
| 9000   | Success               |
| 6700   | Wrong length          |
| 6A80   | Incorrect data        |
| 6A82   | Applet/file not found |
| 6D00   | INS not supported     |
| 6E00   | CLA not supported     |
| 6F00   | Internal error        |

## 6.2. Security Status Words

| **SW** | **Meaning**                         |
|--------|-------------------------------------|
| 6300   | Authentication failed               |
| 63Cx   | PIN incorrect, x attempts remaining |
| 6982   | Security status not satisfied       |
| 6983   | Authentication method blocked       |
| 6985   | Conditions of use not satisfied     |
| 6986   | Command not allowed                 |

## 6.3. Application Status Words

Dành một dải riêng cho lỗi nghiệp vụ của Applet:

| **SW** | **Meaning**                   |
|--------|-------------------------------|
| 9A01   | Card not initialized          |
| 9A02   | Card blocked                  |
| 9A03   | Card terminated               |
| 9A04   | Key pair not initialized      |
| 9A05   | Key pair already initialized  |
| 9A06   | Invalid PIN format            |
| 9A07   | Invalid transaction payload   |
| 9A08   | Counter overflow              |
| 9A09   | Profile not initialized       |
| 9A0A   | Unsupported crypto capability |

Các Status Word này là mã riêng của dự án. Backend và Applet phải dùng cùng một bảng mapping.

## 6.4. Status Word Handling

Simulator Service:

- Chỉ trả lại SW mà Applet phát ra.

- Không tự đổi SW nghiệp vụ.

- Không tự diễn giải PIN incorrect thành HTTP error.

- Chỉ trả HTTP error khi có lỗi ở tầng REST, session hoặc runtime.

Backend:

- Có trách nhiệm diễn giải SW.

- Map SW thành application error.

- Không để Flutter phụ thuộc vào mã SW thô.

# 7. Command Security Matrix

| **Command**             | **Require PIN**             | **Require Initialized** | **Require Active** | **Persistent Change** |
|-------------------------|-----------------------------|-------------------------|--------------------|-----------------------|
| SELECT                  | No                          | No                      | No                 | No                    |
| INITIALIZE_CARD         | No, controlled provisioning | No                      | No                 | Yes                   |
| GET_CARD_INFO           | No                          | No                      | No                 | No                    |
| GET_CARD_STATUS         | No                          | No                      | No                 | No                    |
| VERIFY_PIN              | No                          | Yes                     | No                 | PIN retry state       |
| CHANGE_PIN              | Current PIN                 | Yes                     | No                 | Yes                   |
| GET_PIN_STATUS          | No                          | Yes                     | No                 | No                    |
| GENERATE_KEY_PAIR       | Provisioning policy         | Yes                     | No                 | Yes                   |
| GET_PUBLIC_KEY          | No                          | Yes                     | No                 | No                    |
| GET_TRANSACTION_COUNTER | No                          | Yes                     | No                 | No                    |
| SIGN_TRANSACTION        | Yes                         | Yes                     | Yes                | Counter               |
| GET_CARD_CAPABILITIES   | No                          | No                      | No                 | No                    |
| BLOCK_CARD              | Admin authorization         | Yes                     | Any                | Yes                   |
| UNBLOCK_CARD            | Admin authorization         | Yes                     | No                 | Yes                   |
| TERMINATE_CARD          | Admin authorization         | Yes                     | Any                | Yes                   |

Require Active ở đây là trạng thái Applet. Backend vẫn phải kiểm tra trạng thái nghiệp vụ của card trước khi xử lý giao dịch.

# 8. End-to-End Workflows

## 8.1. Card Provisioning

<img src="../assets/java-card-design/media/image3.png" style="width:6.5in;height:7.98958in" />

Sau khi provisioning:

- Backend lưu public key.

- Backend lưu credential metadata.

- Card được chuyển sang trạng thái ACTIVE khi tất cả điều kiện nghiệp vụ hoàn tất.

- Private key vẫn nằm trong Applet.

Lưu ý: Khi provision card vật lý, bước truyền PIN ban đầu và đăng ký public key cần được bảo vệ bởi quy trình cá thể hóa riêng.

## 8.2. PIN Verification

<img src="../assets/java-card-design/media/image2.png" style="width:6.5in;height:4.0625in" />

PIN không đi qua NestJS Backend.

Trong môi trường có card vật lý, App giao tiếp với reader thông qua adapter tương ứng thay vì Simulator Service.

## 8.3. Payment Authorization

<img src="../assets/java-card-design/media/image1.png" style="width:6.5in;height:5.54167in" />

Lưu ý:

- Applet không trực tiếp ghi ledger.

- Simulator không trực tiếp ghi database.

- Backend là thành phần duy nhất quyết định payment có được hoàn tất hay không.

- Nếu timeout xảy ra sau khi Applet ký, không gửi lại SIGN_TRANSACTION một cách mù quáng. Cần kiểm tra trạng thái và xử lý counter phù hợp.

# 9. APDU Protocol Encoding Rules

## 9.1. Byte Order

Tất cả integer nhiều byte sử dụng Big-endian.

Ví dụ:

> Value: 100000  
>   
> Hex: 000186A0

## 9.2. UUID Encoding

UUID được biểu diễn bằng 16 bytes theo thứ tự byte chuẩn của UUID.

Không dùng chuỗi UUID 36 ký tự trực tiếp trong APDU.

Ví dụ:

> 550e8400-e29b-41d4-a716-446655440000

Được chuyển thành:

> 550E8400E29B41D4A716446655440000

Backend và Flutter phải sử dụng cùng quy tắc.

## 9.3. String Encoding

String sử dụng UTF-8.

- Có length prefix.

- Không thêm null terminator.

- Không tự trim dữ liệu.

- Không phụ thuộc encoding mặc định của JVM.

## 9.4. Binary Encoding

- HEX chỉ là biểu diễn khi debug hoặc truyền qua REST.

- Dữ liệu APDU thực tế là bytes.

- Không encode Base64 bên trong APDU nếu không cần thiết.

- Simulator REST nhận HEX string và chuyển thành bytes trước khi transmit.

## 9.5. Payload Versioning

Các payload có trường protocolVersion.

MVP:

> protocolVersion = 0x01

Khi thay đổi cấu trúc payload không tương thích ngược, tăng version.

Không thay đổi ý nghĩa byte của một field mà vẫn giữ nguyên version.

# 10. APDU Specification Summary

| **INS** | **Command**             | **Request Data**                   | **Response Data**   | **Priority** |
|---------|-------------------------|------------------------------------|---------------------|--------------|
| 0x10    | INITIALIZE_CARD         | Card ID + Student ID + Initial PIN | Empty               | P0           |
| 0x11    | GET_CARD_INFO           | Empty                              | Card metadata       | P0           |
| 0x12    | GET_CARD_STATUS         | Empty                              | Card status         | P0           |
| 0x20    | VERIFY_PIN              | PIN                                | Empty               | P0           |
| 0x21    | CHANGE_PIN              | Old PIN + New PIN                  | Empty               | P0           |
| 0x22    | GET_PIN_STATUS          | Empty                              | PIN metadata        | P0           |
| 0x30    | GENERATE_KEY_PAIR       | Empty                              | Empty               | P0           |
| 0x31    | GET_PUBLIC_KEY          | Empty                              | Public key          | P0           |
| 0x32    | GET_TRANSACTION_COUNTER | Empty                              | Counter             | P0           |
| 0x40    | SET_PROFILE             | Encrypted profile                  | Empty               | P1           |
| 0x41    | GET_PROFILE             | Empty                              | Encrypted profile   | P1           |
| 0x50    | SIGN_TRANSACTION        | Payment payload                    | Counter + Signature | P0           |
| 0x51    | GET_CARD_CAPABILITIES   | Empty                              | Capabilities        | P1           |
| 0x60    | BLOCK_CARD              | Admin authorization                | Empty               | P1           |
| 0x61    | UNBLOCK_CARD            | Admin authorization                | Empty               | Future       |
| 0x62    | TERMINATE_CARD          | Admin authorization                | Empty               | Future       |

# 11. Implementation Architecture

## 11.1. Project Structure

> student-card-applet/  
> │  
> ├── src/  
> │ ├── main/  
> │ │ └── java/  
> │ │ └── com/example/smartcard/  
> │ │ │  
> │ │ ├── applet/  
> │ │ │ └── StudentCardApplet.java  
> │ │ │  
> │ │ ├── command/  
> │ │ │ ├── CommandDispatcher.java  
> │ │ │ ├── CommandHandler.java  
> │ │ │ ├── InitializeCardHandler.java  
> │ │ │ ├── VerifyPinHandler.java  
> │ │ │ ├── ChangePinHandler.java  
> │ │ │ ├── GenerateKeyPairHandler.java  
> │ │ │ ├── GetPublicKeyHandler.java  
> │ │ │ └── SignTransactionHandler.java  
> │ │ │  
> │ │ ├── security/  
> │ │ │ ├── PinManager.java  
> │ │ │ ├── SecurityPolicy.java  
> │ │ │ └── CardStateManager.java  
> │ │ │  
> │ │ ├── crypto/  
> │ │ │ ├── KeyManager.java  
> │ │ │ ├── SignatureManager.java  
> │ │ │ └── CryptoManager.java  
> │ │ │  
> │ │ ├── transaction/  
> │ │ │ ├── CounterManager.java  
> │ │ │ └── TransactionPayload.java  
> │ │ │  
> │ │ ├── profile/  
> │ │ │ └── StudentProfileManager.java  
> │ │ │  
> │ │ ├── protocol/  
> │ │ │ ├── ApduConstants.java  
> │ │ │ ├── StatusWords.java  
> │ │ │ └── ProtocolV1.java  
> │ │ │  
> │ │ └── util/  
> │ │ ├── ByteUtils.java  
> │ │ └── ApduUtils.java  
> │ │  
> │ └── test/  
> │ └── java/  
> │ └── com/example/smartcard/  
> │  
> ├── pom.xml  
> └── README.md

Lưu ý: Java Card Applet phải sử dụng các API tương thích Java Card, không sử dụng tùy tiện Java SE API như java.io, java.util hoặc javax.crypto bên trong Applet. Các thư viện Java SE có thể dùng ở Simulator hoặc test harness, nhưng không được đưa nhầm vào artifact của Applet.

## 11.2. Command Handler Pattern

Đề xuất interface:

> public interface CommandHandler {  
>   
> byte getInstruction();  
>   
> void execute(APDU apdu);  
>   
> }

Dispatcher:

> public class CommandDispatcher {  
>   
> public void dispatch(APDU apdu) {  
>   
> byte\[\] buffer = apdu.getBuffer();  
>   
> byte ins = buffer\[ISO7816.OFFSET_INS\];  
>   
> // Find matching handler.  
> // Validate command.  
> // Execute handler.  
> }  
> }

Đây là pseudo-code định hướng. Khi triển khai cần dùng cách quản lý handler phù hợp với giới hạn bộ nhớ và khả năng của Java Card. Không nhất thiết phải tạo nhiều object hoặc collection động trong Applet.

## 11.3. APDU Constants

> public final class ApduConstants {  
>   
> public static final byte CLA_PROPRIETARY = (byte) 0x80;  
>   
> public static final byte INS_INITIALIZE_CARD = 0x10;  
> public static final byte INS_GET_CARD_INFO = 0x11;  
> public static final byte INS_GET_CARD_STATUS = 0x12;  
>   
> public static final byte INS_VERIFY_PIN = 0x20;  
> public static final byte INS_CHANGE_PIN = 0x21;  
> public static final byte INS_GET_PIN_STATUS = 0x22;  
>   
> public static final byte INS_GENERATE_KEY_PAIR = 0x30;  
> public static final byte INS_GET_PUBLIC_KEY = 0x31;  
> public static final byte INS_GET_COUNTER = 0x32;  
>   
> public static final byte INS_SET_PROFILE = 0x40;  
> public static final byte INS_GET_PROFILE = 0x41;  
>   
> public static final byte INS_SIGN_TRANSACTION = 0x50;  
>   
> private ApduConstants() {}  
> }

# 12. Testing Strategy

## 12.1. Unit Test

### PIN

- Initialize PIN.

- Verify PIN đúng.

- Verify PIN sai.

- Sai 3 lần.

- PIN bị block.

- Change PIN thành công.

- Change PIN với PIN cũ sai.

- Reset làm mất trạng thái validated.

### Key Management

- Generate key pair.

- Không generate lần thứ hai nếu key đã tồn tại.

- Get public key.

- Public key có format đúng.

- Private key không được export.

### Signature

- Ký payload hợp lệ.

- Xác minh chữ ký thành công.

- Payload bị thay đổi.

- Signature bị thay đổi.

- Sai card ID.

- Sai payment ID.

- Counter tăng đúng.

- Counter không giảm.

### Card State

- Command khi UNINITIALIZED.

- Command khi INITIALIZED.

- Command khi ACTIVE.

- Command khi BLOCKED.

- Command khi TERMINATED.

## 12.2. APDU Integration Test

| **Test**                              | **Expected** |
|---------------------------------------|--------------|
| SELECT Applet                         | 9000         |
| INITIALIZE_CARD                       | 9000         |
| Initialize lần hai                    | 6985         |
| GET_CARD_INFO                         | 9000         |
| VERIFY_PIN đúng                       | 9000         |
| VERIFY_PIN sai                        | 63Cx         |
| CHANGE_PIN đúng                       | 9000         |
| GENERATE_KEY_PAIR                     | 9000         |
| GET_PUBLIC_KEY                        | 9000         |
| SIGN_TRANSACTION trước khi VERIFY_PIN | 6982         |
| SIGN_TRANSACTION sau khi VERIFY_PIN   | 9000         |
| APDU sai CLA                          | 6E00         |
| INS không hỗ trợ                      | 6D00         |
| APDU sai length                       | 6700         |

## 12.3. Simulator E2E Test

> Create Session  
> \|  
> v  
> Install Applet  
> \|  
> v  
> Select Applet  
> \|  
> v  
> Initialize Card  
> \|  
> v  
> Generate Key Pair  
> \|  
> v  
> Get Public Key  
> \|  
> v  
> Verify PIN  
> \|  
> v  
> Sign Transaction  
> \|  
> v  
> Verify Signature at Backend

## 12.4. Compatibility Test

Khi chuyển từ jCardSim sang Java Card vật lý, cần kiểm thử lại:

- Applet installation.

- Supported Java Card API.

- Persistent memory.

- Transient memory.

- PIN behavior.

- Key generation.

- ECDSA signature encoding.

- AES implementation.

- APDU size.

- Reset behavior.

- Transaction counter persistence.

Không được coi việc chạy thành công trên jCardSim là bằng chứng Applet tương thích hoàn toàn với mọi thẻ Java Card.

# 13. Implementation Roadmap

## Phase 1 — Applet Foundation

- Tạo Java Card Applet project.

- Định nghĩa AID.

- Implement SELECT.

- Implement APDU Dispatcher.

- Implement CardStateManager.

- Implement GET_CARD_INFO.

- Implement GET_CARD_STATUS.

**Deliverable:** Applet cài đặt và nhận APDU thành công.

## Phase 2 — PIN Management

- Implement OwnerPIN.

- INITIALIZE_CARD.

- VERIFY_PIN.

- CHANGE_PIN.

- GET_PIN_STATUS.

- PIN retry test.

- Reset validation test.

**Deliverable:** Hoàn thành PIN lifecycle.

## Phase 3 — Cryptographic Identity

- Prototype ECDSA P-256 trên jCardSim.

- Implement KeyManager.

- GENERATE_KEY_PAIR.

- GET_PUBLIC_KEY.

- Register public key trong Backend.

- Verify signature tại Backend.

**Deliverable:** Applet có thể tạo và giữ private key, Backend xác minh được chữ ký.

## Phase 4 — Transaction Authorization

- Define transaction payload.

- Implement CounterManager.

- GET_TRANSACTION_COUNTER.

- Implement SIGN_TRANSACTION.

- Implement signature encoding.

- Test challenge.

- Test counter.

- Test replay protection.

**Deliverable:** Giao dịch được ký bằng private key của Applet và xác minh tại Backend.

## Phase 5 — Encrypted Student Profile

- Prototype AES trên jCardSim.

- Xác nhận AES-GCM support.

- Define encrypted profile format.

- Implement SET_PROFILE.

- Implement GET_PROFILE.

- Test integrity validation.

**Deliverable:** Có thể lưu và đọc dữ liệu hồ sơ được mã hóa.

## Phase 6 — Reliability & Compatibility

- Kiểm thử APDU malformed.

- Kiểm thử trạng thái lỗi.

- Kiểm thử memory.

- Kiểm thử reset.

- Kiểm thử key persistence.

- Kiểm thử simulator restart.

- Chuẩn bị compatibility test với card vật lý.

**Deliverable:** Applet hoàn thiện trong phạm vi MVP và sẵn sàng đánh giá khả năng triển khai trên thẻ thực.

# 14. Architecture Decision Records

| **ID** | **Decision**                        | **Reason**                                      |
|--------|-------------------------------------|-------------------------------------------------|
| ADR-01 | Proprietary CLA = 0x80              | Phân biệt command của Applet                    |
| ADR-02 | Short APDU cho MVP                  | Giảm độ phức tạp và tăng compatibility          |
| ADR-03 | OwnerPIN                            | Tận dụng cơ chế PIN của Java Card               |
| ADR-04 | ECDSA P-256                         | Signature nhỏ và phù hợp giao dịch              |
| ADR-05 | Persistent transaction counter      | Hỗ trợ chống replay                             |
| ADR-06 | Backend authoritative wallet        | Bảo đảm ledger integrity                        |
| ADR-07 | Private key chỉ tồn tại trên card   | Bảo vệ credential                               |
| ADR-08 | Fixed binary payload                | Tránh khác biệt serialization giữa các nền tảng |
| ADR-09 | Versioned APDU payload              | Hỗ trợ nâng cấp giao thức                       |
| ADR-10 | jCardSim first, physical card later | Phù hợp lộ trình đồ án                          |

# 15. Các điểm cần xác nhận trước khi code

Có một số nội dung phải được kiểm chứng bằng prototype thay vì mặc định chúng hoạt động trên mọi Java Card runtime:

> 1\. **ECDSA P-256:** jCardSim có hỗ trợ đầy đủ curve và Signature API cần dùng không?
>
> 2\. **AES-GCM:** Runtime có hỗ trợ không? Nếu không, phải chốt giải pháp authenticated encryption thay thế.
>
> 3\. **Applet memory:** Payload và key object có nằm trong giới hạn bộ nhớ của card mục tiêu không?
>
> 4\. **Signature encoding:** ECDSA output có phải chuyển từ DER sang r \|\| s hay không?
>
> 5\. **Persistent counter:** Counter có giữ nguyên qua reset và các lần khởi tạo runtime không?
>
> 6\. **Provisioning security:** Làm thế nào để truyền PIN ban đầu và quản lý key mà không để lộ dữ liệu bí mật?
>
> 7\. **Key recovery:** Nếu Simulator mất session, làm thế nào phân biệt card mới với card đã có credential?

Không nên bắt đầu implement toàn bộ module trước khi kiểm chứng hai rủi ro lớn nhất: ECDSA P-256 và AES-GCM.

# 16. Kết luận

Java Card Applet là lõi bảo mật của Smart Student Card.

Phân chia trách nhiệm:

| **Component**     | **Responsibility**                                             |
|-------------------|----------------------------------------------------------------|
| Java Card Applet  | PIN, private key, counter, signature, encrypted profile        |
| Simulator Service | Runtime và APDU transmission                                   |
| Backend           | Student, Card, Payment, Wallet, Ledger, challenge verification |
| Flutter           | UI và giao tiếp với card adapter                               |
| PostgreSQL        | Nguồn dữ liệu nghiệp vụ chính thức                             |

Với thiết kế này, hệ thống có thể triển khai trước trên jCardSim, sau đó chuyển sang Java Card vật lý bằng cách thay đổi lớp giao tiếp card mà không phải thiết kế lại toàn bộ nghiệp vụ.

**Deliverable cốt lõi của đồ án:** Một Java Card Applet có thể quản lý PIN, tạo key pair, giữ private key, ký transaction payload bằng ECDSA và cho phép Backend xác minh chữ ký thông qua APDU.
