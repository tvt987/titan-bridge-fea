# 04. Kỹ Năng Kỹ Thuật Đã Dùng / Engineering Skills Matrix — Titan Bridge FEA

> Bản đồ năng lực **Solution Architect & Senior/Master Full-Stack / 3D Graphics Engineer** được chứng minh trực tiếp qua từng phân hệ mã nguồn của **Titan Bridge FEA**.

---

## 1. Kiến Trúc Hệ Thống & Thiết Kế Giải Pháp / System & Solution Architecture

| Năng lực / Competency | Bằng chứng triển khai thực tế / Concrete Implementation Evidence | Mức độ / Level |
| :--- | :--- | :--- |
| **Cross-Language Deterministic Parity** | Thiết kế hai động cơ giải tích độc lập (`TitanBridge.Core/StructuralFeaEngine.cs` trên `.NET 10` và `web/src/engine/structuralFea.ts` trên TypeScript) cho kết quả `IEEE-754 float64` và chữ ký `SHA-256` khớp từng bit trên cùng bộ fixture `tests/golden_vectors.json`. | Architect |
| **Zero-Error Dual-Mode Full-Stack Architecture** | Xây dựng `web/src/engine/apiClient.ts` vận hành mượt cả khi tách rời backend (GitHub Pages static twin) lẫn khi nối API `.NET 10` cùng nguồn (Docker Compose / Vite proxy) với `AbortController` timeout `1.6 s` và fallback tức thì không phát sinh lỗi console. | Architect |
| **Contract-First API Design** | Định nghĩa chuẩn OpenAPI 3.1.0 tại `openapi/openapi.yaml` khớp 7 tuyến ASP.NET Core Minimal API trong `TitanBridge.Api/Program.cs` kèm tầng xác thực tham số đầu vào chặt chẽ (`ValidateBridgeRequest`, `ValidateFlutterSweepRequest`). | Senior+ |
| **Architecture Decision Records (ADR)** | Tài liệu hóa quyết định vật lý và đánh đổi thiết kế trong `docs/ADR-001-Suspension-Cable-And-Modal-FEA.md` và `docs/ADR-002-Aerodynamic-Flutter-And-TMD-Control.md`. | Architect |
| **Persistent 3D CAE Shell Architecture** | Tách biệt trạng thái mô phỏng khỏi vòng đời WebGL canvas (`App.tsx` + `Bridge3DViewport.tsx`), giúp người dùng chuyển 6 mô-đun giải tích, quét lịch sử động và cắt dầm hộp mà không hủy ngữ cảnh WebGL. | Senior+ |

---

## 2. Cơ Học Kết Cấu, Toán Ứng Dụng & Tính Toán Số / Structural Mechanics & Applied Math

- **Cơ học cầu dây treo & dây văng:** Lý thuyết độ võng Melan, cân bằng cáp parabol `H = wL^2/(8f)`, bảo toàn tổng tải trọng dây treo theo phân bố Gaussian, phân phối lại lực căng 24 bó cáp khi đứt cáp theo hệ số khuếch đại động `PTI DC45.1` (`DAF = 1.65`).
- **Động lực học kết cấu & Khí động đàn hồi:** Tính tần số uốn đứng Euler-Bernoulli có hiệu chỉnh giãn dài cáp Irvine (`alpha = 2.25`), hằng số xoắn hộp kín Bredt-Batho `Jt`, tách xoáy Strouhal (`St = 0.12`), ngưỡng flutter Selberg `Ucrit`, và phổ công suất modal 4 dạng dao động (`f1..f4`, 32 dải tần số).
- **Tối ưu hóa điều khiển rung:** Áp dụng lý thuyết điểm cố định Den Hartog (`alpha_opt`, `zeta_opt`) cho bộ giảm chấn khối lượng `TMD` và thuật toán quét tối ưu hệ số căng trước cáp (`optimizeCablePretension`) đạt biên dự trữ Eurocode.
- **Mật mã hóa xác định thuần túy:** Cài đặt đầy đủ thuật toán băm `FIPS 180-4 SHA-256` đồng bộ (`sha256Hex`) không phụ thuộc Web Crypto bất đồng bộ để bảo toàn tính xác định trong tính toán thời gian thực và đối chiếu với `SHA256.HashData` phía C#.

---

## 3. Đồ Họa 3D Thời Gian Thực & Lập Trình Shader / Real-Time 3D Graphics & GLSL

- **Lập trình GLSL chuyên sâu:** Viết 6 bộ vertex/fragment shader tùy biến (`glslShaderLibrary.ts`, `fjordBridge3dEngine.ts`, `nordicFjordAssets.ts`) gồm bầu trời biến thiên theo thời gian thực, mặt nước vịnh Fjord hiệu ứng Fresnel + phản xạ tháp, bản đồ nhiệt ứng suất Von Mises 28 phân đoạn có đường đồng mức và cắt bỏ không gian (`discard`) tại vị trí mặt cắt dầm hộp, cùng dải dòng xoáy CFD cộng tính.
- **Tổng hợp vật liệu PBR & PMREM IBL bằng toán học:** Xây dựng `proceduralPbrFoundry.ts` và `createHighwayAsphaltPbr` sinh các bộ bản đồ albedo/normal/roughness/metalness dạng `THREE.DataTexture` có mipmap, kết hợp `SkyDiurnalPMREM` tạo ánh sáng môi trường 4 thời điểm trong ngày mà không dùng asset bên ngoài.
- **Tạo hình & Đạo diễn thực thể cơ khí 3D chuẩn tỷ lệ (`Living World`):** Dựng hình thủ tục các hệ thống robot kiểm định cầu và phương tiện động thực tế (`livingBridgeActors.ts`: cặp cáp treo parabol chính & dây treo đứng `InstancedMesh`, robot leo cáp tự hành khóa tiếp tuyến giải tích bằng cơ sở trực chuẩn `Matrix4.makeBasis` kèm 8 bánh lăn dẫn động & vòng xung siêu âm NDT, xe gầm cầu bảo trì bám độ võng/xoắn mặt cầu kèm màn tia laser quét chuyển vị, đoàn xe tải siêu trọng & tàu điện 6 toa, phà điện hai thân vịnh Fjord, drone 4 cánh quét LiDAR).
- **Tương tác không gian 3D-2D:** Cài đặt raycasting chính xác vào `InstancedMesh` cáp và đốt dầm, kết hợp `HoverCalloutManager` chiếu tọa độ 3D ra thẻ 2D và `MeasurementRulerTool` đo khoảng cách thực trên nhịp cầu.

---

## 4. Kỹ Thuật Hiệu Năng & Quản Trị Tài Nguyên GPU / Performance Engineering

- **Kiến trúc chống lag hai tầng GPU / SwiftShader (`studioStageRuntime.ts`):** Tự nhận diện renderer phần mềm qua `WEBGL_debug_renderer_info`, tự động điều chỉnh `DPR` (`0.62`), kích thước shadow map (`512` vs `2048`), tắt `shadowMap.autoUpdate`, và điều tiết chu kỳ khung hình (`165 ms` + trì hoãn khi cuộn) để duy trì phản hồi mượt kể cả trên máy không có GPU rời.
- **Vòng lặp rAF không cấp phát rác (`0 allocation / frame`):** Tái sử dụng toàn bộ `Vector3`, `Matrix4`, `Quaternion`, `Euler`, `Color` và `Raycaster` qua `StageScratchPool` và `LivingBridgeActorsHandle`; kẹp bước thời gian `dt <= 0.05 s` kết hợp nội suy hàm mũ bất biến tốc độ khung hình `1 - exp(-k * dt)`.
- **Kỷ luật ánh sáng `0 PointLight` & `InstancedMesh`:** Thay thế hoàn toàn nguồn sáng điểm tốn kém bằng vật liệu phát sáng tự thân và gom hàng trăm bộ phận lặp vào các đối tượng `InstancedMesh` nhằm giảm thiểu draw calls.
- **Giải phóng GPU triệt để & Tạm dừng theo ngữ cảnh:** Đăng ký mọi geometry/material/texture vào `DisposableRegistry`, kiểm chứng 0 rò rỉ trong `wave9Smoothness.test.ts`, và ngắt hoàn toàn rAF khi mở modal (`tvt:pause-bg-webgl`), khi ẩn tab hoặc khi cuộn khỏi vùng nhìn.
- **Tối ưu tải trang:** Phân tách Rollup `manualChunks` (`three-vendor`, `react-vendor`, `graphics-aaa`, `workbench-deep`, `fea-engine`, `i18n-bundle`) và nạp lười toàn bộ bảng điều khiển nặng cùng trình đọc tài liệu `ProjectDocsDrawer`.

---

## 5. Kỹ Thuật UI/UX, Đa Ngôn Ngữ & Bảo Mật / UI/UX, i18n & Security Engineering

- **Thiết kế đáp ứng không tràn ngang (`0 px` overflow):** Căn chỉnh chuẩn xác từ `1440x900` Desktop xuống `390x844` Mobile với `overflow-x: clip`, lưới `minmax(0, 1fr)`, hỗ trợ `prefers-reduced-motion`, và CSS `@media print` cho hồ sơ A4 Eurocode.
- **Kỷ luật song ngữ `EN / VI` & Không Emoji:** Mọi khóa dịch thuật đều được kiểm tra trùng khớp 100% giữa `TRANSLATIONS.en` và `TRANSLATIONS.vi`, đồng thời chặn tuyệt đối ký tự emoji/dingbat trong giao diện kỹ thuật.
- **Bảo mật OWASP & Zero-XSS:** Thiết lập CSP chặt trong `index.html`, chặn toàn bộ sink nguy hiểm (`innerHTML`, `dangerouslySetInnerHTML`, `eval`, `new Function`) bằng test tự động, và viết bộ phân tích Markdown thuần React JSX cho trình đọc tài liệu tích hợp.

---

## 6. Kiểm Thử Tự Động & Vận Hành CI/CD / Automated Testing & DevOps Rigor

| Tầng kiểm định / Verification Layer | Công cụ & Phạm vi / Tools & Coverage | Tác dụng đảm bảo chất lượng / Quality Gate |
| :--- | :--- | :--- |
| **Backend xUnit Suite (`.NET 10`)** | `ApiIntegrationTests`, `CableAndModalPhysicsTests`, `FlutterAndTmdTests`, `GoldenVectorsParityTests` (`TreatWarningsAsErrors=true`) | Đảm bảo 0 cảnh báo biên dịch, đúng định luật bảo toàn lực và đúng hợp đồng HTTP. |
| **Frontend Vitest Suite (`web/`)** | `structuralFea.test.ts` (42), `goldenParity.test.ts` (15), `wave9Smoothness.test.ts` (11), `securityAndI18n.test.ts` (9), `bridgeActivityDirector.test.ts` (6), `projectDocs.test.ts` | Khóa cứng parity `.NET <-> TS`, 0 PointLight, 0 GPU leak, OWASP CSP, 0 SAST sink, i18n và bộ tài liệu 4 file. |
| **GitHub Actions CI/CD** | `.github/workflows/ci-and-deploy.yml` (`dotnet-fea-ci` + `web-ci-and-build` -> `deploy-pages`) | Chỉ triển khai lên GitHub Pages khi cả chuỗi `.NET 10` và `React + Vitest + Vite Build` đều vượt qua 100%. |
| **Docker Production Packaging** | Multi-stage Dockerfile non-root (`USER app`) + `docker-compose.yml` healthcheck | Đóng gói sẵn sàng triển khai dịch vụ backend ổn định và tự phục hồi. |
| **Playwright Headless Visual QA** | Kiểm thử thực trên trình duyệt Chromium SwiftShader ở `1440x900` và `390x844`, kiểm tra `0` lỗi console, `0 px` overflow và nghiệm thu ảnh chụp trực tiếp. | Xác minh trực quan đầu-cuối (Zero-Proxy Verification) thay vì chỉ tin mã thoát build. |
