# 02. Hướng Dẫn Sử Dụng / User Guide — Titan Bridge FEA

> Tài liệu hướng dẫn thao tác từng bước trên giao diện CAE 3D đa cửa sổ của **Titan Bridge FEA v4.0** (hỗ trợ đầy đủ song ngữ `EN / VI` và thích ứng `1440x900` Desktop tới `390x844` Mobile).

---

## 1. Bố Cục Không Gian Làm Việc / Workspace Layout

Giao diện được tổ chức theo mô hình **Archetype A2 Persistent CAE Workbench** gồm 5 vùng chức năng phối hợp đồng bộ:

1. **Thanh lệnh kết cấu phía trên (`48 px`):** Logo & mã dự án `TITAN-FJORD-40`, bộ chuyển ánh sáng/thời tiết vịnh Fjord (`Daylight 10:30`, `Golden 17:15`, `Storm`, `Night 20:30`), nút bật nhanh `Section Cutaway` và `A/B Diff`, nhãn chế độ bộ giải (`DETERMINISTIC TWIN` / `LIVE .NET 10 API`), trạng thái an toàn (`SAFE` / `WARNING` / `CRITICAL`), nút mở tài liệu dự án (`Docs & Tech`), bảng phím tắt (`Keys`) và chuyển ngôn ngữ (`EN / VI`).
2. **Cây kết cấu bên trái (`210 px`, có thể thu gọn):** Chọn 4 công cụ tương tác click 3D (`Inspect`, `Snap Cable`, `120t Convoy`, `Ruler`) và danh sách cấu kiện (`North Pylon`, `South Pylon`, `Box-Girder Deck`, `Tuned Damper`, `Seismic LRB`, cùng `24` bó cáp `C1-C24` có thanh tải % và nút cắt/khôi phục trực tiếp).
3. **Sân khấu 3D Vịnh Fjord trung tâm (luôn hiển thị):** Dải KPI ứng suất thời gian thực góc trên trái (`Peak Von Mises`, `Flutter Twist`, `Midspan Defl`, `Min Reserve FoS`), các thẻ sự cố đang hoạt động có thể bấm `[x]` để gỡ nhanh, thanh chọn 5 góc máy góc trên phải, chú giải thang màu ứng suất góc dưới trái, thanh điều phối **Kịch Bản Sống (Live Scenario)** ở giữa dưới, và bộ đếm `FPS / GPU tier / triangles` góc dưới phải.
4. **Thanh thời gian lịch sử động dưới sân khấu (`100 px`, thu gọn được):** Biểu đồ sóng động `0..60s`, nút `Play / Pause`, thanh kéo thời gian và 4 chỉ số tức thời `Defl d(t)`, `Twist th(t)`, `Stay T(t)`, `PGA ag(t)`.
5. **Ngăn kéo Bộ giải FEA & Tiêu chuẩn bên phải (`306 px`, thu gọn được):** Chuyển mượt giữa 6 mô-đun chuyên sâu (`Stress`, `Faults`, `A/B Diff`, `Diagrams`, `Optimize`, `Export`) mà không làm tải lại cảnh 3D.

---

## 2. Điều Khiển Sân Khấu 3D & Góc Máy / 3D Stage & Camera Presets

### Thao tác chuột / Mouse Controls (`OrbitControls`)
- **Kéo chuột trái / Left Drag:** Xoay quỹ đạo camera quanh cây cầu.
- **Cuộn con lăn / Scroll Wheel:** Phóng to / thu nhỏ êm mượt (tự động điều tiết tải khung hình khi cuộn nhanh).
- **Kéo chuột phải / Right Drag:** Dịch ngang khung nhìn (Pan) dọc theo vịnh Fjord.
- **Di chuột qua cấu kiện / Hover:** Hiển thị thẻ callout tọa độ chiếu chính xác và tên bộ phận đang trỏ.

### 5 Góc máy dựng sẵn / Camera Presets
| Nút / Preset | Mục đích quan sát / Inspection Focus |
| :--- | :--- |
| **`Fjord Span` (`Toàn Nhịp`)** | Toàn cảnh nhịp chính, hai tháp chữ A, cáp treo parabol với robot leo cáp, xe gầm cầu, đoàn xe tải nặng và phà điện vịnh Fjord. |
| **`Pylon Crown` (`Đỉnh Tháp`)** | Cận cảnh đỉnh tháp Bắc, yên cáp treo chính, robot leo cáp NDT và hoạt động bay quét LiDAR của drone. |
| **`Roadway` (`Mặt Đường`)** | Góc nhìn dọc 4 làn xe mặt cầu, quan sát độ võng, xoắn khí động và đoàn xe tải siêu trọng / tàu hàng. |
| **`Box Cutaway` (`Cắt Dầm Hộp`)** | Tự động bật mặt cắt dầm hộp 3D và đưa camera vào sát khoang dầm để soi sườn tăng cứng, cáp dự ứng lực, con lắc `TMD` và lớp sợi `CFRP`. |
| **`Ship Channel` (`Luồng Tàu`)** | Góc nhìn thấp từ luồng hàng hải vịnh Fjord hướng lên gầm dầm hộp, xe gầm cầu, phà điện vịnh Fjord và tàu container Panamax. |

Ngoài ra, bấm **`Reset`** (hoặc phím `R`) để đưa camera về `Fjord Span`, bấm **`Tour`** để kích hoạt hành trình camera 4 điểm tự động (**Cable-Climbing Inspection Bot -> Heavy Freight Convoy & Under-Deck Gantry -> Fjord Ferry & LiDAR Drone -> Full Suspension Span Panorama**), và bấm **`Pause / Resume`** (hoặc phím `Space`) để tạm dừng / chạy tiếp toàn bộ chuyển động 3D.

---

## 3. Điều Phối Thế Giới Sống / Living World Activity Choreography

Thanh **Live Scenario / Kịch Bản Sống** ở cạnh dưới khung hình 3D cho phép kích hoạt tức thì 4 pha kịch bản thực tế hoặc bật **`Auto`** (tự động luân chuyển mỗi `10 giây`):

| Pha / Phase | Thông số tải áp dụng / Applied Load State | Diễn hoạt 3D đồng bộ / Synchronized 3D Choreography |
| :--- | :--- | :--- |
| **1. `Cable Bot Patrol` (`Robot Leo Cáp`)** | Gió `14 m/s`, `14` xe tải `40 t`, `TMD` bật, không sự cố. | Robot leo cáp chính di chuyển dọc cáp parabol phát xung siêu âm NDT xanh lơ dọc dây treo đứng; xe gầm cầu tuần tra đáy dầm; phà điện vịnh Fjord lướt qua dưới nhịp chính; drone lơ lửng cạnh tháp Bắc. |
| **2. `Heavy Convoy` (`Đoàn Tải Nặng`)** | Gió `22 m/s`, `32` xe tải `62 t`, tải điểm `120 t` tại giữa nhịp (`x/L = 0.5`). | Đoàn 3 xe tải siêu trọng & tàu điện tăng tốc `1.55x` tạo sóng võng dầm; xe gầm cầu khóa thẳng dưới đoàn tải đo chuyển vị laser; robot leo cáp dịch về vùng võng giữa nhịp; drone bay hộ tống đoàn tải. |
| **3. `Storm Gust` (`Gió Bão Cấp 12`)** | Gió bão `58 m/s`, `10` xe tải, bật đồng thời `TMD + CFRP` và dải dòng xoáy `CFD`. | 8 vệt gió bão quét mạnh ngang mặt cầu, mặt nước nổi sóng lớn; vòng hào quang xanh ngọc `TMD` sáng nhịp tại giữa nhịp; robot leo cáp khóa kẹp giám sát rung cáp; xe gầm cầu quét biên độ giảm chấn; drone nghiêng thân chống gió. |
| **4. `Drone LiDAR Scan` (`Drone Quét LiDAR`)** | Gió `16 m/s`, `14` xe tải, bật `TMD + CFRP`. | Drone tự hành nâng hạ dọc tháp Bắc (`Y = 30..52`) mở rộng quạt quét `LiDAR` xanh lơ đồng bộ với robot leo cáp kiểm tra vùng yên cáp đỉnh tháp và phà điện di chuyển qua luồng chính. |

---

## 4. Tương Tác Trực Tiếp Trên Cây Kết Cấu & Sân Khấu 3D / Direct 3D Tools

Trong thanh trái **Structural Tree**, chọn 1 trong 4 chế độ **3D Click Mode**:

1. **`Inspect` (`Kiểm Tra`):** Click vào tháp, dầm hộp, cáp dây văng hoặc khoang `TMD` để chọn đối tượng và mở ngay mô-đun liên quan (`Faults` khi click dây cáp, `Box Cutaway + A/B Diff` khi click `TMD`). Click tên cấu kiện trong cây sẽ di chuyển tiêu điểm camera thẳng tới tọa độ thực.
2. **`Snap Cable` (`Đứt Cáp`):** Click trực tiếp vào bất kỳ dây cáp `C1-C24` nào trên mô hình 3D (hoặc bấm nút `Snap` / `Repair` bên cạnh từng dây trong danh sách) để mô phỏng đứt tối đa `6` bó cáp cùng lúc. Dây đứt chuyển sang đoạn cụt cảnh báo đỏ và nội lực lập tức truyền sang cáp kề bên với hệ số `DAF = 1.65`.
3. **`120t Convoy` (`Đoàn 120t`):** Click vào bất kỳ vị trí nào trên mặt cầu chính (`x/L = 0.08..0.92`) để thả đoàn siêu trọng `120 t` đúng tọa độ đó và quan sát biểu đồ mô-men cùng heatmap Von Mises dịch chuyển tức thì.
4. **`Ruler` (`Đo Khoảng`):** Click 2 điểm bất kỳ trên cầu để đo khoảng cách thực quy đổi theo chiều dài nhịp `L` (mét). Bấm **`Clear Ruler`** ở góc dưới trái khung 3D để xóa đường đo.

---

## 5. Quy Trình Khai Thác 6 Mô-Đun Bộ Giải / 6-Module Solver Workflows

| Phím / Key | Mô-đun / Module | Thao tác chính / Core Controls & Sliders |
| :---: | :--- | :--- |
| **`1`** | **`Stress` (`Ứng Suất`)** | Bật/tắt mặt cắt dầm hộp (`x/L = 0.18..0.82`), chọn 5 chế độ hiển thị trường (`Von Mises`, `Moment M(x)`, `Cable Axial`, `A/B Diff`, `ArchViz`), bật `CFD Vortex Ribbons`, chỉnh hình học nhịp chính `L = 800..2000 m`, độ võng cáp `f = 80..220 m`, chiều cao dầm `D = 2.0..5.2 m` và mác thép (`S275`, `S355`, `S420`, `S460`). |
| **`2`** | **`Faults` (`Sự Cố`)** | 4 nút tiêm sự cố 1 chạm (`Snap Cable C12`, `Drop 120t Convoy`, `Trigger 0.45g Earthquake`, `65 m/s Vortex Typhoon`), nút `Clear All Faults`, và 5 thanh trượt tinh chỉnh: gió ngang `0..72 m/s`, động đất `PGA 0..0.60 g`, tải điểm `0..200 t`, vị trí tải `0.10..0.90`, số xe tải `0..60`. |
| **`3`** | **`A/B Diff` (`Gia Cường`)** | 6 kịch bản tải mẫu (`Nordic Service`, `44 m/s Flutter`, `TMD + CFRP Safe`, `C12 Snap + 120t`, `0.45g Seismic`, `65 m/s Cat-5`); công tắc kích hoạt `Den Hartog TMD` + thanh trượt tỷ lệ khối lượng `mu = 0.5%..5.0%`; công tắc dán `CFRP Carbon Soffit (+18% Wy)`; bảng so sánh A/B định lượng `Baseline vs TMD+CFRP vs Delta`. |
| **`4`** | **`Diagrams` (`Biểu Đồ`)** | Xem đồng thời 3 đồ thị SVG thời gian thực: biểu đồ Mô-men `M(x)` & Lực cắt `V(x)`, phổ FFT 4 dạng dao động riêng (`f1..f4`) so sánh trước/sau `TMD`, và đường cong quét gió `0..68 m/s` hiển thị `Raw Ucrit` so với `TMD Ucrit`. |
| **`5`** | **`Optimize` (`Tối Ưu`)** | Điều chỉnh hệ số căng trước cáp (`75%..135%`), xem đề xuất tối ưu tự động (`Baseline FoS` vs `Optimal FoS`, hệ số căng khuyến nghị, mức huy động cáp đỉnh), bấm **`Apply Optimal Pre-Tension & Retrofit`** để áp dụng 1 chạm, và theo dõi bảng kiểm toán 6 tiêu chí `Eurocode 3 / AASHTO LRFD`. |
| **`6`** | **`Export` (`Xuất PDF`)** | Mở **`A4 Eurocode Inspection Report (PDF)`** để in/lưu hồ sơ thẩm định (WebGL nền tự tạm dừng tiết kiệm 100% GPU), tải lưới `.json`, tải bảng ứng suất `.csv`, sao chép mã băm xác thực `SHA-256`, hoặc bấm **`Probe .NET 10 API`** để kiểm tra kết nối backend trực tiếp. |

---

## 6. Phím Tắt Nhanh / Keyboard Shortcuts

| Phím / Key | Chức năng / Action |
| :---: | :--- |
| **`1` - `6`** | Chuyển nhanh giữa 6 mô-đun trong ngăn kéo bộ giải bên phải |
| **`C`** | Bật / tắt nhanh mặt cắt dầm hộp 3D (`Section Cutaway`) |
| **`Space`** | Tạm dừng / tiếp tục hoạt ảnh 3D |
| **`R`** | Đặt lại góc nhìn về `Fjord Span` |
| **`L`** | Chuyển tức thời ngôn ngữ giao diện `EN <-> VI` |
| **`?`** | Mở / đóng bảng nhắc phím tắt |
| **`Escape`** | Đóng bảng phím tắt, báo cáo A4 hoặc hộp thoại Tài Liệu Dự Án |
