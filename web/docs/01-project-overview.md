# 01. Tổng Quan Dự Án / Project Overview — Titan Bridge FEA

> **Mã dự án / System Code:** `TITAN-FJORD-40` | **Phiên bản / Version:** `v4.0` (Web Digital Twin `3.0.0` + `.NET 10` Structural FEA API)  
> **Tiêu chuẩn áp dụng / Design Codes:** `EN 1993-2`, `EN 1993-1-11`, `EN 1991-1-4`, `EN 1998-1`, `AASHTO LRFD`, `PTI DC45.1`

---

## 1. Bài Toán Thực Tế / Real-World Domain Problem

### Tiếng Việt
Các cây cầu dây văng và cầu treo vượt vịnh Fjord nhịp siêu dài (nhịp chính `800 m` đến `2.000 m`, mặc định `1.400 m`, dầm hộp thép trực hướng rộng `24 m`, cao `3.2 m` với `24` bó cáp dây văng `C1-C24`) chịu đồng thời nhiều tổ hợp tải trọng cực đoan trong suốt vòng đời khai thác:

- **Tải trọng giao thông nặng & điểm siêu trọng:** Đoàn tàu điện hàng hóa, hàng chục xe tải nặng (`0..60` xe) và tải tập trung siêu trọng `120 t` di chuyển qua giữa nhịp tạo sóng võng và mô-men uốn biến thiên liên tục.
- **Mất ổn định khí động (Tacoma-Style Flutter & Strouhal Vortex Shedding):** Gió ngang vịnh biển (`0..72 m/s`) kích thích dòng xoáy Strouhal (`St = 0.12`) và hiện tượng suy giảm cản khí động âm khi vận tốc gió tiến gần vận tốc rung xoắn tới hạn Selberg (`Ucrit`), có thể kéo xoắn mặt cầu tới góc phá hủy.
- **Đa rủi ro đồng thời (Multi-Hazard Events):** Đứt cáp dây văng đột ngột với hệ số khuếch đại động `DAF = 1.65` theo `PTI DC45.1` (truyền tải tức thời sang các dây cáp lân cận) và động đất gia tốc nền `PGA` lên đến `0.60 g`.
- **Nút thắt của quy trình CAE truyền thống:** Phần mềm phần tử hữu hạn (FEA) cổ điển thường chạy ngoại tuyến, tách rời giữa bảng tính kỹ thuật và mô hình 3D, khiến kỹ sư kết cấu, chủ đầu tư và đơn vị kiểm định khó quan sát trực quan mối quan hệ nhân quả giữa tải trọng, ứng suất Von Mises, hiệu quả gia cường `TMD + CFRP` và mức tuân thủ tiêu chuẩn Eurocode.

### English
Long-span Nordic fjord cable-stayed and suspension steel box-girder bridges (configurable `800 m` to `2,000 m` main span, defaulting to `1,400 m` with a `24.0 m` wide by `3.2 m` deep orthotropic box girder and `24` harp stay cables `C1-C24`) operate under coupled extreme load combinations:

- **Heavy Freight & Super-Heavy Point Loads:** Articulated electric freight rail, dense truck convoys (`0..60` trucks), and concentrated `120 t` abnormal convoy loads induce moving deflection waves and peak mid-span bending moments.
- **Aerodynamic Instability (Vortex Lock-In & Coupled Flutter):** Crosswinds up to `72 m/s` excite Strouhal vortex shedding (`St = 0.12`) and negative aerodynamic damping near Selberg's critical flutter speed (`Ucrit`), risking catastrophic torsional divergence.
- **Compound Multi-Hazard Faults:** Sudden stay-cable rupture (redistributed with a `PTI DC45.1` Dynamic Amplification Factor of `1.65`) and seismic ground acceleration up to `0.60 g` PGA demanding lead-rubber bearing (LRB) displacement capacity.
- **Traditional CAE Gap:** Conventional desktop solvers separate numerical verification from interactive 3D spatial context, slowing parametric sensitivity analysis, retrofit justification (`TMD` + `CFRP`), and Eurocode audit sign-off.

---

## 2. Mục Tiêu Hệ Thống / System Goals

1. **Đồng bộ toán học 1:1 giữa Backend `.NET 10` và Frontend TypeScript:** Mọi kết quả phân tích (lực căng cáp, tần số dao động riêng, góc xoắn khí động, ứng suất Von Mises trên `28` phân đoạn dầm, chuỗi thời gian `60s` và tối ưu lực căng trước) đều đạt độ chính xác `IEEE-754 float64` đồng nhất và được xác thực bằng mã băm `SHA-256` (`deterministicDigest`) qua bộ chuẩn `tests/golden_vectors.json`.
2. **Không gian làm việc CAE 3D bền vững 60 FPS:** Khung hình WebGL2 vịnh Fjord luôn gắn cố định (không unmount khi chuyển mô-đun giải tích), hỗ trợ đồng thời phần cứng GPU rời lẫn môi trường không GPU (`SwiftShader` software rasterizer) mà không giật lag.
3. **Vận hành không lỗi ở hai chế độ (`Deterministic Twin` & `Live .NET 10 API`):** Chạy tức thì, 0 lỗi mạng trên static hosting (GitHub Pages) và tự động kết nối API `.NET 10` cùng nguồn khi triển khai Docker Compose hoặc phát triển cục bộ.
4. **Kiểm toán tiêu chuẩn tự động & xuất hồ sơ thực chiến:** Tự động chấm 6 tiêu chí `Eurocode 3 / EN 1991-1-4 / AASHTO LRFD`, so sánh A/B trước và sau gia cường, xuất trực tiếp báo cáo kiểm định khổ A4 (PDF), dữ liệu lưới `.json` và bảng ứng suất `.csv`.

---

## 3. Năng Lực Cốt Lõi / Flagship Capabilities

| Phân hệ / Capability | Mô tả kỹ thuật / Technical Scope | Giá trị thực tế / Engineering Value |
| :--- | :--- | :--- |
| **Live 3D FEA Stress Shader** | Tô màu liên tục 28 phân đoạn dầm hộp theo trường `Von Mises`, `Moment M(x)`, `Cable Axial`, `A/B Diff` và chế độ `ArchViz`. | Nhận diện tức thì vùng vượt `80% fy` và điểm nóng chảy dẻo ngay trên hình học 3D. |
| **3D Box-Girder Section Cutaway** | Cắt mở vỏ dầm hộp khí động tại vị trí bất kỳ `x/L = 0.18..0.82` để lộ sườn tăng cứng, cáp dự ứng lực, quả lắc `TMD` và lớp sợi carbon `CFRP`. | Minh họa trực quan cơ chế giảm chấn bên trong khoang dầm mà không cần chuyển phần mềm CAD. |
| **Multi-Hazard Fault Injector** | Tiêm sự cố 1 chạm hoặc click trực tiếp trên cầu 3D: cắt đứt tối đa 6 cáp `C1-C24` (`DAF 1.65`), thả đoàn siêu trọng `120 t`, động đất `0.45 g`, bão xoáy `65 m/s`. | Kiểm chứng khả năng dự phòng kết cấu và phân phối lại nội lực tức thời. |
| **Den Hartog TMD & CFRP Retrofit** | Bật/tắt giảm chấn khối lượng `TMD` (`mu = 0.5%..5.0%`) và dán tấm `CFRP` đáy dầm (`+18% Wy`), hiển thị bảng chênh lệch A/B trực tiếp. | Lượng hóa mức giảm xoắn, giảm ứng suất và nâng hệ số an toàn `FoS`. |
| **60s Time-History & 4-Mode FFT** | Quét 121 mốc lịch sử động `0..60s` (`d(t)`, `th(t)`, `T(t)`, `ag(t)`) kết hợp phổ tần số FFT 32 dải (`f1..f4`) và đường cong quét gió `0..68 m/s`. | Đánh giá cộng hưởng theo miền thời gian lẫn miền tần số. |
| **Cable Pre-Tension Optimizer** | Quét hệ số căng trước cáp `75%..135%` để tìm tổ hợp tối ưu đạt mục tiêu `FoS >= 1.50` và tuân thủ Eurocode. | Rút ngắn thời gian hiệu chỉnh thiết kế từ hàng giờ xuống dưới `1 ms`. |
| **Eurocode A4 Dossier & SHA-256** | Báo cáo in/lưu PDF khổ A4 kèm 6 kiểm toán chuẩn, chữ ký băm `SHA-256`, xuất `.json` và `.csv` (có UTF-8 BOM). | Sẵn sàng đính kèm hồ sơ thẩm tra thiết kế và kiểm định công trình. |

---

## 4. Thế Giới Sống 3D / Living World 3D Actors

Không gian vịnh Fjord của `Titan Bridge FEA` được đạo diễn theo thời gian thực bởi `bridgeActivityDirector.ts` và dựng hình bởi `livingBridgeActors.ts` + `nordicFjordAssets.ts`, giúp người xem quan sát cây cầu như một công trình đang vận hành thật:

- **Robot leo cáp chính tự hành (Main-Cable Climbing Inspection Robot):** Cỗ máy kiểm định không phá hủy (NDT) màu hổ phách-thép kẹp trực tiếp lên cặp cáp treo parabol chính bằng 8 bánh lăn dẫn động, liên tục leo dọc cáp và phát vòng xung siêu âm phát hiện vết nứt xanh lơ dọc dây treo đứng.
- **Xe gầm cầu kiểm tra chuyển vị (Under-Deck Traveling Structural-Maintenance Gantry):** Giàn bảo trì thép treo dọc dưới đáy dầm hộp khí động, bám theo độ võng và góc xoắn mặt cầu theo thời gian thực cùng màn tia laser quét chuyển vị đáy dầm.
- **Đoàn xe tải siêu trọng & Tàu điện hàng hóa Bắc Âu (6 toa liên kết):** 3 xe tải chở cấu kiện siêu trọng có đèn hiệu cảnh báo vàng kết hợp tàu điện pantograph phát tia lửa, tạo sóng võng động (`Load-Wave`) trực tiếp trên mặt cầu và dây cáp.
- **Phà điện không phát thải vịnh Fjord, tàu container Panamax & ca-nô tuần tra:** Phà điện hai thân Bắc Âu (Zero-Emission Electric Ferry) với cửa kính toàn cảnh, dải pin mái và vệt sóng rẽ đôi chữ V lướt êm ngay dưới nhịp chính.
- **Drone kiểm tra gió/LiDAR 4 cánh tự hành:** Bay lơ lửng cạnh trụ tháp chữ A, linh hoạt chuyển quỹ đạo tuần tra, hộ tống đoàn xe nặng, giữ thăng bằng ngược gió bão hoặc nâng hạ quét quạt LiDAR xanh lơ.
- **Dải gió bão cấp 12 & Vòng hào quang ổn định TMD:** Hiển thị 8 vệt gió quét ngang cầu cùng vòng xung xanh ngọc tại giữa nhịp khi bộ giảm chấn `Den Hartog TMD` đang triệt tiêu dao động xoắn.

---

## 5. Giá Trị Kinh Doanh & Hiệu Quả Kỹ Thuật / Business & Engineering ROI

| Chỉ số / Metric | Trước gia cường / Baseline (`44 m/s`) | Sau gia cường / TMD (`mu = 2.5%`) + CFRP | Tác động kỹ thuật / Impact |
| :--- | :--- | :--- | :--- |
| **Góc xoắn khí động đỉnh / Peak Flutter Twist** | `8.87 deg` (`CRITICAL`) | `2.84 deg` (`SAFE`, chỉ riêng TMD) | **`-68.0%`** biên độ xoắn đỉnh theo lý thuyết điểm cố định Den Hartog |
| **Vận tốc rung xoắn tới hạn hiệu dụng / Effective `Ucrit`** | `Ucrit` nguyên bản | `1.24 * Ucrit` | **`+24%`** biên dự trữ an toàn khí động trước gió bão |
| **Hệ số an toàn tối thiểu / Min FoS (`44 m/s`)** | `1.20x` (cảnh báo phá hủy) | `1.92x` (an toàn Eurocode `>= 1.50x`) | Đạt chuẩn `EN 1993-2` mà không cần tăng tiết diện thép toàn nhịp |
| **Độ trễ mỗi lượt giải FEA / Solver Latency** | Hàng phút (mô hình rời rạc truyền thống) | `< 1 ms` trực tiếp trong trình duyệt & `.NET 10` | Cho phép khảo sát hàng trăm tổ hợp đa rủi ro ở `60 FPS` thời gian thực |
| **Chi phí hạ tầng demo / Hosting Overhead** | Yêu cầu máy chủ tính toán đắt đỏ | `0 USD` ở chế độ Static Twin, nâng cấp liền mạch lên Docker `.NET 10` | Triển khai tức thì cho hội đồng thẩm định, khách hàng và đào tạo kỹ sư |
