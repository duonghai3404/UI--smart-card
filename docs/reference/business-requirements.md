> **Nguồn gốc:** [Tổng quan nghiệp vụ thẻ thông minh.docx](https://docs.google.com/document/d/1nxS8jX7FCaoa73cSOIQV29r6sXNWY5QD/edit)  
> **Loại:** Nội dung tự động chuyển từ `.docx` sang Markdown; bản gốc tại `../source-docx/`.  
> **Lưu ý:** Có thể cần đối chiếu bản gốc đối với bảng phức tạp, hình vẽ và định dạng đặc biệt.

# 1. Điều chỉnh phạm vi sản phẩm Smart Student Card

<img src="../assets/business-requirements/media/image4.png" style="width:6.26772in;height:4.08333in" />

Hai mục tiêu chính:

> 1\. Xây dựng hệ thống quản lý và sử dụng thẻ sinh viên với Java Card Applet mô phỏng bằng jCardSim.
>
> 2\. Mở rộng bằng thẻ NTAG vật lý, ghi dữ liệu đã mã hóa vào NDEF để minh họa ứng dụng Smart Card/NFC thực tế.

## 1.1. Phạm vi nghiệp vụ

Đề xuất chỉ giữ lại 4 nhóm nghiệp vụ:

| **Nhóm**          | **Chức năng**                                    |
|-------------------|--------------------------------------------------|
| Quản lý sinh viên | Hồ sơ, thông tin cá nhân, cập nhật thông tin     |
| Quản lý thẻ       | Phát hành, liên kết, kích hoạt, khóa, cấp lại    |
| Bảo mật thẻ       | PIN, AES, RSA/ECC, quản lý khóa                  |
| Giao dịch         | Nạp tiền, thanh toán mô phỏng, lịch sử giao dịch |

Không triển khai các module độc lập như:

- Quản lý thư viện.

- Quản lý bệnh viện.

- Quản lý căn tin như một hệ thống POS hoàn chỉnh.

- Điểm danh lớp học.

- Kiểm soát cửa ra vào.

- Quản lý nhiều trường đại học.

- Tích hợp cổng thanh toán thực tế.

Các chức năng này không cần thiết để chứng minh năng lực của một đồ án Smart Card.

## 1.2. Vai trò người dùng

Chỉ cần 3 nhóm vai trò:

<img src="../assets/business-requirements/media/image5.png" style="width:6.26772in;height:2.11111in" />

Admin và Operator có thể dùng chung một ứng dụng quản trị nhưng có quyền khác nhau. Sinh viên có thể dùng ứng dụng riêng hoặc giao diện người dùng trong Desktop.

# 2. Kiến trúc mới: Java Card là trung tâm

Đây là điểm thay đổi lớn nhất so với thiết kế trước.

Mình không muốn Java Card chỉ trở thành một module nhỏ trong Backend. Nó phải là thành phần chịu trách nhiệm cho những nghiệp vụ bảo mật quan trọng nhất.

## Smart Student Card Architecture

<img src="../assets/business-requirements/media/image2.png" style="width:6.26772in;height:5.77778in" />

Nếu sau này muốn phát triển thành sản phẩm lớn hơn, bạn có thể tách Application Services ra thành Backend REST API mà không cần thay đổi thiết kế lõi của Applet.

# 3. Thiết kế hai loại thẻ

## 3.1. Java Card ảo – Core Smart Card

<span class="mark">Thành phần bắt buộc</span>

Java Card Applet chạy trên jCardSim sẽ chịu trách nhiệm cho toàn bộ chức năng cần chứng minh kiến thức Smart Card.

Các module bên trong Applet:

| **Module**         | **Trách nhiệm**                                 |
|--------------------|-------------------------------------------------|
| PinManager         | Xác thực PIN, đổi PIN, giới hạn số lần nhập sai |
| StudentManager     | Lưu và cập nhật thông tin sinh viên             |
| CryptoManager      | AES, dẫn xuất khóa và giải mã                   |
| WalletManager      | Quản lý số dư mô phỏng                          |
| TransactionManager | Nạp tiền, thanh toán                            |
| SignatureManager   | RSA/ECC, ký giao dịch                           |
| CardStateManager   | Quản lý trạng thái thẻ                          |

### Dữ liệu lưu trên Java Card

| **Dữ liệu**  | **Cách lưu**                                                     |
|--------------|------------------------------------------------------------------|
| Mã sinh viên | Plaintext hoặc mã định danh                                      |
| Họ tên       | AES ciphertext                                                   |
| Ngày sinh    | AES ciphertext                                                   |
| Số BHYT      | AES ciphertext                                                   |
| Ảnh          | Không lưu ảnh trực tiếp trong MVP                                |
| PIN          | Lưu dạng dữ liệu xác thực an toàn qua OwnerPIN, không lưu PIN rõ |
| Số dư        | Giá trị số nguyên                                                |
| Private Key  | Lưu trong đối tượng khóa của Applet                              |
| Public Key   | Có thể đọc ra để xác minh chữ ký                                 |

Mình khuyên không lưu ảnh sinh viên trên thẻ vì bộ nhớ Java Card thường hạn chế. Chỉ lưu thông tin định danh và dữ liệu cần thiết.

### Các yêu cầu kỹ thuật bắt buộc

> 1\. PIN mặc định được thiết lập khi phát hành thẻ và yêu cầu đổi sau lần xác thực đầu tiên.
>
> 2\. Giới hạn 3 lần nhập PIN sai.
>
> 3\. Đổi PIN phải xác thực PIN hiện tại.
>
> 4\. Thông tin cá nhân được mã hóa bằng AES.
>
> 5\. Nạp tiền và thanh toán phải xác thực PIN.
>
> 6\. Giao dịch được ký bằng RSA hoặc ECC.
>
> 7\. Có cơ chế chống gửi lại giao dịch.

## 3.2. NTAG vật lý – NFC Extension

Chức năng mở rộng

Đây là phần bạn có thể tận dụng để tạo điểm nhấn cho đồ án.

Thay vì chỉ ghi mã sinh viên hoặc URL vào NTAG, bạn sẽ triển khai:

**Mã hóa thông tin sinh viên → Chuyển thành chuỗi văn bản → Ghi vào NDEF Text Record → Đọc lại bằng NFC → Giải mã.**

<img src="../assets/business-requirements/media/image7.png" style="width:5.45313in;height:3.12513in" />

### Luồng hoạt động

<img src="../assets/business-requirements/media/image1.png" style="width:5.35938in;height:4.03288in" />

### Ví dụ dữ liệu trước và sau mã hóa

Thông tin gốc:

> {  
> "studentId": "SV20260001",  
> "fullName": "Nguyen Van A",  
> "dateOfBirth": "2004-05-20",  
> "insuranceNumber": "123456789012"  
> }

Sau AES-GCM encryption, dữ liệu nhị phân được chuyển thành Base64 để ghi vào NDEF Text Record:

> SCC1:eyJ2IjoxLCJub25jZSI6Ii4uLiIsImN0IjoiLi4uIiwidGFnIjoiLi4uIn0=

Đây là ví dụ minh họa định dạng, không phải ciphertext thực.

Mình đề xuất định dạng payload như sau:

> {  
> "version": 1,  
> "algorithm": "AES-128-GCM",  
> "nonce": "...",  
> "ciphertext": "...",  
> "tag": "..."  
> }

Sau đó serialize và Base64 encode toàn bộ payload.

***Tại sao nên dùng AES-GCM?***

- Bảo mật nội dung.

- Phát hiện dữ liệu bị chỉnh sửa.

- Có nonce riêng cho mỗi lần mã hóa.

- Có authentication tag để xác thực tính toàn vẹn.

***Lưu ý kỹ thuật:***

- NTAG không thực hiện AES. Java Desktop hoặc ứng dụng ghi thẻ thực hiện mã hóa trước khi ghi.

- Base64 chỉ là biểu diễn dữ liệu, không phải mã hóa bảo mật.

- Khóa giải mã không được ghi vào thẻ cùng ciphertext.

- Không nên sử dụng UID làm khóa mã hóa.

- Nếu sử dụng PIN làm nguồn tạo khóa, cần KDF có salt và cơ chế chống dò PIN. PIN ngắn vẫn dễ bị brute-force offline nếu kẻ tấn công lấy được ciphertext.

- Với phần NTAG demo, nên dùng một khóa AES ngẫu nhiên được quản lý ngoài thẻ; giữ riêng cơ chế PIN-derived key của Java Card để đáp ứng yêu cầu môn học.

Một giới hạn cần nhớ: NTAG213 có dung lượng user memory khoảng 144 byte, NTAG215 khoảng 504 byte và NTAG216 khoảng 888 byte. Sau khi thêm NDEF overhead và Base64, dung lượng thực tế còn thấp hơn. Vì vậy, nên thử NTAG215 hoặc NTAG216 cho demo hồ sơ mã hóa. Không nên cố lưu ảnh hoặc hồ sơ lớn.

## 3.3. So sánh vai trò hai loại thẻ

| **Tiêu chí**            | **Java Card ảo**               | **NTAG**                  |
|-------------------------|--------------------------------|---------------------------|
| Mô phỏng APDU           | Có                             | Không theo Java Card      |
| PIN                     | Có                             | Không                     |
| AES                     | Có                             | Mã hóa từ bên ngoài       |
| RSA/ECC                 | Có                             | Không theo mô hình Applet |
| Quản lý số dư           | Có thể mô phỏng                | Không                     |
| Lưu ciphertext          | Có                             | Có                        |
| Đọc bằng NFC điện thoại | Không trực tiếp trong jCardSim | Có                        |
| Mục tiêu                | Chứng minh Smart Card          | Demo NFC vật lý           |

Đây chính là cách phân chia mình muốn bạn thể hiện trong báo cáo: Java Card là lõi bảo mật; NTAG là phương tiện lưu trữ và trao đổi dữ liệu NFC.

# 4. Use Case – Đặc tả chức năng

Mình đề xuất 12 Use Case chính thay vì cố gắng xây dựng quá nhiều chức năng.

## 4.1. Danh sách Use Case

| **ID** | **Use Case**             | **Actor**           | **Ưu tiên** |
|--------|--------------------------|---------------------|-------------|
| UC01   | Đăng nhập hệ thống       | Admin, Student      | Must        |
| UC02   | Tạo hồ sơ sinh viên      | Admin               | Must        |
| UC03   | Phát hành thẻ            | Admin               | Must        |
| UC04   | Kích hoạt / khóa thẻ     | Admin               | Must        |
| UC05   | Xem thông tin cá nhân    | Student             | Must        |
| UC06   | Xác thực PIN             | Student             | Must        |
| UC07   | Đổi PIN                  | Student             | Must        |
| UC08   | Cập nhật hồ sơ           | Student, Admin      | Must        |
| UC09   | Nạp tiền                 | Student, Admin      | Must        |
| UC10   | Thanh toán               | Student, Operator   | Must        |
| UC11   | Ký và xác minh giao dịch | Java Card / Desktop | Must        |
| UC12   | Ghi và đọc dữ liệu NTAG  | Admin, Student      | Should      |

## 4.2. Use Case tổng quan

<img src="../assets/business-requirements/media/image6.png" style="width:5.375in;height:5.82292in" />

## 4.3. Đặc tả ba Use Case quan trọng

**UC03 – Phát hành thẻ**

| **Thuộc tính** | **Mô tả**                              |
|----------------|----------------------------------------|
| Actor          | Admin                                  |
| Tiền điều kiện | Sinh viên đã tồn tại                   |
| Trigger        | Admin chọn phát hành thẻ               |
| Kết quả        | Thẻ được tạo và liên kết với sinh viên |

*Luồng chính:*

> 1\. Admin chọn sinh viên.
>
> 2\. Hệ thống tạo Card ID.
>
> 3\. Admin khởi tạo Applet hoặc chọn card instance trên jCardSim.
>
> 4\. Hệ thống gửi lệnh khởi tạo dữ liệu.
>
> 5\. Tạo PIN ban đầu.
>
> 6\. Khởi tạo khóa mật mã.
>
> 7\. Lưu thông tin liên kết thẻ.
>
> 8\. Chuyển trạng thái thẻ thành ACTIVE.

**UC10 – Thanh toán**

| **Thuộc tính** | **Mô tả**                           |
|----------------|-------------------------------------|
| Actor          | Student, Operator                   |
| Tiền điều kiện | Thẻ ACTIVE, đủ số dư                |
| Trigger        | Operator tạo yêu cầu thanh toán     |
| Kết quả        | Số dư giảm, giao dịch được ghi nhận |

*Luồng chính:*

> 1\. Operator nhập số tiền.
>
> 2\. Hệ thống tạo mã giao dịch và challenge duy nhất.
>
> 3\. Sinh viên xác thực PIN.
>
> 4\. Applet kiểm tra số dư.
>
> 5\. Applet ký dữ liệu giao dịch.
>
> 6\. Desktop xác minh chữ ký.
>
> 7\. Applet ghi nhận trạng thái giao dịch và trừ số dư.
>
> 8\. Desktop ghi nhận kết quả và lịch sử.

Với mô hình offline simulator, việc ghi nhận số dư và giao dịch có thể nằm hoàn toàn trong Applet. Nếu mở rộng Backend, cần bổ sung cơ chế đồng bộ, idempotency và xử lý giao dịch chưa rõ kết quả để tránh trừ tiền hai lần.

**UC12 – Ghi dữ liệu mã hóa lên NTAG**

| **Thuộc tính** | **Mô tả**                          |
|----------------|------------------------------------|
| Actor          | Admin                              |
| Tiền điều kiện | Có hồ sơ sinh viên và NTAG trống   |
| Trigger        | Admin chọn ghi thông tin lên thẻ   |
| Kết quả        | NTAG lưu NDEF Text chứa ciphertext |

*Luồng chính:*

> 1\. Admin chọn sinh viên.
>
> 2\. Desktop lấy thông tin cần ghi.
>
> 3\. Crypto Service mã hóa dữ liệu.
>
> 4\. Chuyển ciphertext thành Base64.
>
> 5\. NFC Service kết nối đầu đọc.
>
> 6\. Ghi NDEF Text Record.
>
> 7\. Đọc lại dữ liệu để kiểm tra.
>
> 8\. Hiển thị kết quả thành công.

# 5. Thiết kế APDU – Phần cốt lõi của đồ án

Mình đề xuất giữ giao thức APDU đơn giản và nhất quán.

| **INS** | **Command**      | **Chức năng**             | **PIN**             |
|---------|------------------|---------------------------|---------------------|
| 0x10    | INITIALIZE_CARD  | Khởi tạo thẻ              | Admin authorization |
| 0x20    | VERIFY_PIN       | Xác thực PIN              | Không               |
| 0x21    | CHANGE_PIN       | Đổi PIN                   | Đã xác thực         |
| 0x30    | GET_INFO         | Lấy hồ sơ                 | Có                  |
| 0x31    | UPDATE_INFO      | Cập nhật hồ sơ            | Có                  |
| 0x40    | GET_BALANCE      | Lấy số dư                 | Có                  |
| 0x41    | TOP_UP           | Nạp tiền                  | Có                  |
| 0x42    | PAYMENT          | Thanh toán                | Có                  |
| 0x50    | GET_PUBLIC_KEY   | Lấy khóa công khai        | Không               |
| 0x51    | SIGN_TRANSACTION | Ký giao dịch              | Có                  |
| 0x52    | VERIFY_ADMIN     | Xác minh yêu cầu nạp tiền | Không               |
| 0x60    | GET_CARD_STATUS  | Lấy trạng thái thẻ        | Không               |

*Một số điểm kỹ thuật:*

- VERIFY_PIN sử dụng OwnerPIN.

- CHANGE_PIN phải xác thực PIN cũ.

- GET_INFO chỉ trả dữ liệu đã giải mã sau khi PIN được xác thực.

- TOP_UP phải kiểm tra chữ ký ủy quyền của Admin.

- PAYMENT phải kiểm tra số dư, mã giao dịch và trạng thái xác thực.

- SIGN_TRANSACTION ký một cấu trúc dữ liệu đã chuẩn hóa, không ký riêng số tiền.

Mã trạng thái SW nên được định nghĩa nhất quán, ví dụ:

| **SW** | **Ý nghĩa**               |
|--------|---------------------------|
| 9000   | Thành công                |
| 6300   | Xác thực PIN thất bại     |
| 6982   | Chưa xác thực             |
| 6983   | PIN bị khóa               |
| 6985   | Trạng thái không cho phép |
| 6A80   | Dữ liệu không hợp lệ      |
| 6A84   | Không đủ bộ nhớ           |
| 6A88   | Không tìm thấy dữ liệu    |

Cần phân biệt mã trạng thái mô phỏng với chuẩn phản hồi cụ thể của từng Java Card API. Không phải mọi mã lỗi đều tự động được Applet trả về.

# 6. Thiết kế Database

Vì phiên bản đầu chưa cần Backend, mình đề xuất sử dụng SQLite.

Database chỉ lưu dữ liệu phục vụ quản lý và hiển thị. Những dữ liệu bảo mật thuộc Java Card phải được quản lý riêng.

## 6.1. Các bảng chính

| **Bảng**         | **Trường quan trọng**                          | **Mục đích**         |
|------------------|------------------------------------------------|----------------------|
| users            | id, username, password_hash, role              | Tài khoản            |
| students         | id, student_code, full_name, dob, insurance_no | Hồ sơ                |
| cards            | id, student_id, card_type, status, card_uid    | Thông tin thẻ        |
| card_credentials | card_id, public_key, algorithm, key_version    | Khóa công khai       |
| card_events      | id, card_id, event_type, created_at            | Lịch sử vòng đời thẻ |
| wallets          | id, student_id, balance                        | Ví mô phỏng          |
| transactions     | id, wallet_id, type, amount, status            | Giao dịch            |
| audit_logs       | id, user_id, action, created_at                | Nhật ký quản trị     |

## 6.2. ERD

<img src="../assets/business-requirements/media/image3.png" style="width:5.27083in;height:7.64583in" />

### Một lưu ý về số dư

Trong phiên bản demo, bạn có thể lưu số dư trong Applet và SQLite để phục vụ hiển thị.

Tuy nhiên, không nên để hai nơi cùng tự quyết định số dư. Hãy xác định rõ:

- Java Card Simulator: nguồn dữ liệu số dư trong bài demo Smart Card.

- SQLite: bản ghi giao dịch phục vụ báo cáo và giao diện.

Nếu sau này chuyển sang mô hình Backend, Ledger sẽ trở thành nguồn dữ liệu tài chính có thẩm quyền.

Đối với số tiền, sử dụng kiểu số nguyên theo đơn vị VNĐ, tránh dùng float hoặc double.

# 7. Phân quyền hệ thống

Với phạm vi hiện tại, RBAC là đủ.

| **Chức năng**         | **Admin** | **Student**    | **Operator** |
|-----------------------|-----------|----------------|--------------|
| Đăng nhập             | ✓         | ✓              | ✓            |
| Tạo sinh viên         | ✓         | –              | –            |
| Cập nhật hồ sơ        | ✓         | ✓ (của mình)   | –            |
| Phát hành thẻ         | ✓         | –              | –            |
| Khóa / thu hồi thẻ    | ✓         | –              | –            |
| Xem thông tin thẻ     | ✓         | ✓ (của mình)   | Theo quyền   |
| Đổi PIN               | –         | ✓              | –            |
| Nạp tiền              | ✓         | ✓              | –            |
| Thanh toán            | –         | ✓              | ✓ (khởi tạo) |
| Xem lịch sử giao dịch | ✓         | ✓ (của mình)   | Theo đơn vị  |
| Ghi NTAG              | ✓         | –              | –            |
| Đọc / giải mã NTAG    | ✓         | ✓ (theo quyền) | –            |
| Xem audit log         | ✓         | –              | –            |

Đối với Admin, cần có cơ chế xác thực riêng khi thực hiện nạp tiền hoặc khởi tạo thẻ.

Đặc biệt, không nên để Admin biết PIN của sinh viên. Admin có thể cấp lại hoặc reset PIN theo quy trình an toàn, nhưng không được đọc PIN cũ.

# 8. API Design – Định hướng khi mở rộng Backend

Mặc dù MVP chưa cần Backend, mình vẫn đề xuất chuẩn hóa các API nghiệp vụ để sau này chuyển đổi dễ dàng.

Các API dưới đây là thiết kế dự kiến cho Spring Boot.

| **Method** | **Endpoint**              | **Chức năng**       |
|------------|---------------------------|---------------------|
| POST       | /api/auth/login           | Đăng nhập           |
| GET        | /api/students             | Danh sách sinh viên |
| POST       | /api/students             | Tạo sinh viên       |
| GET        | /api/students/{id}        | Chi tiết sinh viên  |
| PUT        | /api/students/{id}        | Cập nhật sinh viên  |
| POST       | /api/cards/issue          | Phát hành thẻ       |
| GET        | /api/cards/{id}           | Chi tiết thẻ        |
| PATCH      | /api/cards/{id}/status    | Thay đổi trạng thái |
| POST       | /api/cards/{id}/bind      | Liên kết thẻ        |
| POST       | /api/cards/{id}/verify    | Xác minh thẻ        |
| POST       | /api/wallets/top-up       | Nạp tiền            |
| GET        | /api/wallets/{id}         | Xem số dư           |
| POST       | /api/transactions/payment | Thanh toán          |
| GET        | /api/transactions         | Lịch sử giao dịch   |
| POST       | /api/nfc/encrypt          | Tạo payload mã hóa  |
| POST       | /api/nfc/verify           | Kiểm tra payload    |

Không nhất thiết phải xây dựng API này trong MVP. JavaFX có thể gọi trực tiếp các Application Service.

Khi mở rộng Backend, các Service chỉ cần thay đổi tầng giao tiếp và Repository, còn logic nghiệp vụ có thể được tái sử dụng.

# 9. Cấu trúc source code

Mình khuyên tách dự án thành Maven Multi-module để Java Card Applet không bị phụ thuộc vào JavaFX.

> smart-student-card/  
> │  
> ├── pom.xml  
> │  
> ├── smartcard-applet/  
> │ ├── src/main/java/  
> │ │ ├── applet/  
> │ │ │ └── StudentCardApplet.java  
> │ │ ├── security/  
> │ │ │ ├── PinManager.java  
> │ │ │ ├── CryptoManager.java  
> │ │ │ └── SignatureManager.java  
> │ │ ├── student/  
> │ │ │ └── StudentManager.java  
> │ │ ├── wallet/  
> │ │ │ └── WalletManager.java  
> │ │ └── transaction/  
> │ │ └── TransactionManager.java  
> │  
> ├── smartcard-simulator/  
> │ └── src/main/java/  
> │ ├── simulator/  
> │ └── apdu/  
> │  
> ├── desktop-app/  
> │ └── src/main/java/  
> │ ├── ui/  
> │ ├── controller/  
> │ ├── service/  
> │ └── navigation/  
> │  
> ├── nfc-extension/  
> │ └── src/main/java/  
> │ ├── encryption/  
> │ ├── ndef/  
> │ └── reader/  
> │  
> ├── domain/  
> │ └── src/main/java/  
> │ ├── model/  
> │ ├── enums/  
> │ └── dto/  
> │  
> ├── infrastructure/  
> │ └── src/main/java/  
> │ ├── database/  
> │ └── repository/  
> │  
> └── docs/  
> ├── requirements/  
> ├── architecture/  
> ├── apdu-specification/  
> └── test-cases/

Lưu ý: smartcard-applet nên tuân theo phiên bản Java Card API mà jCardSim hỗ trợ. Không nên dùng trực tiếp các API Java SE như javax.crypto bên trong Applet. Các API đó có thể sử dụng ở Desktop/NFC Extension.
