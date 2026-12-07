# 03. Công Nghệ Bên Trong / Tech Stack & Architecture — Titan Bridge FEA

> Kiến trúc kỹ thuật chi tiết được trích xuất trực tiếp từ mã nguồn thực tế (`web/package.json`, `services/structural-fea-dotnet/`, `web/src/engine/`, `web/src/graphics/`, `web/index.html`).

---

## 1. Ngăn Xếp Công Nghệ Chính Xác / Verified Technology Stack

### Frontend 3D Digital Twin (`web/`)
| Thành phần / Package | Phiên bản / Version | Vai trò kiến trúc / Architectural Role |
| :--- | :--- | :--- |
| **React & React DOM** | `^19.0.0` | Giao diện CAE 3 cửa sổ phản ứng tức thì, `React.lazy`, `Suspense`, `createPortal`. |
| **TypeScript** | `^5.7.3` | Kiểm tra kiểu nghiêm ngặt (`strict: true`, `noUnusedLocals`, `noUnusedParameters`, `ES2022`). |
| **Three.js** | `^0.174.0` | Động cơ WebGL2 3D, `OrbitControls`, `InstancedMesh`, custom `ShaderMaterial`, `PMREMGenerator`. |
| **Vite & `@vitejs/plugin-react`** | `^6.2.0` / `^4.3.4` | Build ESM tốc độ cao (`base: '/titan-bridge-fea/'`), chia chunk thông minh bằng Rollup `manualChunks`, hỗ trợ `?raw` import Markdown. |
| **Vitest** | `^3.0.9` (runtime `3.2.7`) | Kiểm thử đơn vị Node cho vật lý FEA, parity golden vectors, Living World, mượt 60 FPS và bảo mật OWASP/SAST. |

### Backend Structural FEA Service (`services/structural-fea-dotnet/`)
| Thành phần / Component | Phiên bản / Version | Vai trò kiến trúc / Architectural Role |
| :--- | :--- | :--- |
| **.NET SDK / ASP.NET Core** | `net10.0` | Minimal API hiệu năng cao (`TitanBridge.Api`), biên dịch nghiêm ngặt `TreatWarningsAsErrors=true`, `Nullable=enable`. |
| **Core Physics Library** | `TitanBridge.Core` | Thư viện giải tích thuần `IEEE-754 float64`, không phụ thuộc cơ sở dữ liệu hay dịch vụ ngoài, parity 1:1 với TypeScript. |
| **xUnit & Integration Testing** | `xunit 2.9.3`, `Microsoft.AspNetCore.Mvc.Testing 10.0.0`, `coverlet.collector 6.0.4` | Bộ kiểm thử tích hợp HTTP, cân bằng cáp, flutter/TMD và đối chiếu `tests/golden_vectors.json`. |
| **Containerization** | Multi-stage Docker (`sdk:10.0` -> `aspnet:10.0`) + `docker-compose.yml` | Chạy non-root (`USER app`), tắt diagnostics (`DOTNET_EnableDiagnostics=0`), cổng `5182:8080`, tích hợp `HEALTHCHECK` `/api/v1/health`. |

---

## 2. Kiến Trúc Tổng Thể & Truyền Tải Hai Chế Độ / System Architecture & Dual-Mode Transport

```text
+---------------------------------------------------------------------------------+
|  Browser (React 19 + TypeScript 5.7 + Three.js 0.174 WebGL2)                    |
|                                                                                 |
|  [App.tsx] --- Persistent Archetype A2 Shell (3D Canvas NEVER unmounts)         |
|     |-- [StructuralElementTree]  (Left Rail: 3D Click Tools + C1-C24 cables)    |
|     |-- [Bridge3DViewport] ----> [FjordBridge3DEngine]                          |
|     |                               |-- StudioStageRuntime (GPU / SwiftShader)  |
|     |                               |-- glslShaderLibrary (6 custom GLSL)       |
|     |                               |-- proceduralPbrFoundry + SkyDiurnalPMREM  |
|     |                               |-- nordicFjordAssets + livingBridgeActors  |
|     |-- [TransientDock]          (Bottom 0-60s Time-History Scrubber)           |
|     |-- [SolverDrawer]           (Right 6 Modules + SVG Diagrams + Eurocode)    |
|     |-- [PrintableInspectionReport] & [ProjectDocsDrawer] (Pause WebGL on open) |
|                                                                                 |
|  [engine/apiClient.ts] --- Zero-Error Dual-Mode Transport                       |
|     |-- Default / GitHub Pages --> [engine/structuralFea.ts] (TS IEEE-754 Twin) |
|     |-- ?api=live / Probe -------> Same-Origin /api/v1/* (Vite / Nginx Proxy)   |
+------------------------------------------------------------------+--------------+
                                                                   | HTTP/JSON
                                                                   v
+---------------------------------------------------------------------------------+
|  .NET 10 Minimal API (services/structural-fea-dotnet/TitanBridge.Api)           |
|     GET  /api/v1/health               POST /api/v1/analyze-bridge               |
|     POST /api/v1/flutter-sweep        POST /api/v1/transient-history            |
|     POST /api/v1/optimize-pretension  GET  /api/v1/dampers                      |
|     POST /api/v1/export-eurocode                                                |
|                                  |                                              |
|  [TitanBridge.Core/StructuralFeaEngine.cs] <=== Bit-for-Bit SHA-256 Parity ===> |
|                    Verified by tests/golden_vectors.json (v4.0)                 |
+---------------------------------------------------------------------------------+
```

### Nguyên tắc Zero-Error Static + Live (`web/src/engine/apiClient.ts`)
- Trên môi trường tĩnh (`*.github.io` hoặc static preview), `resolveInitialApiMode()` mặc định trả về `'deterministic-twin'` và **tuyệt đối không bắn lệnh `fetch('http://localhost:...')`** gây lỗi console/CORS.
- Khi chạy cùng Docker Compose hoặc Vite dev proxy (`vite.config.ts` chuyển tiếp `/api` sang `http://127.0.0.1:5182`), kỹ sư có thể gắn `?api=live` hoặc bấm `Probe .NET 10 API` để chuyển sang máy chủ `.NET 10` cùng nguồn (same-origin) với cơ chế tự động fallback an toàn nếu mất kết nối.

---

## 3. Động Cơ Vật Lý FEA & Khí Động Học / Structural FEA & Aeroelastic Engine

Triển khai song song tại `web/src/engine/structuralFea.ts` và `TitanBridge.Core/StructuralFeaEngine.cs` (xem thêm `docs/ADR-001` và `docs/ADR-002`):

1. **Cân bằng cáp treo Parabol & Dây văng:**
   - Lực căng ngang tổng: `H = w_total * L^2 / (8 * f)` và lực căng đỉnh yên cáp trên mỗi cáp chính `T_max = (H / 2) * sqrt(1 + (4f / L)^2)`.
   - Phân phối `24` bó cáp dây văng `C1-C24` (`stayCableUltimateMpa = 1860 MPa`, `stayCableAreaM2 = 0.048 m^2`). Khi xảy ra đứt cáp, nội lực phân bố lại sang các cáp lân cận với hệ số khuếch đại động `cableLossDaf = 1.65` (`PTI DC45.1`).
2. **Dao động riêng & Xoắn khí động:**
   - Tần số uốn đứng `f1` (Euler-Bernoulli kết hợp độ cứng trọng lực cáp và hệ số giãn dài Irvine `2.25`) và tần số xoắn `ft` (hằng số xoắn hộp kín Bredt-Batho `Jt`).
   - Tần số xoáy Strouhal `fs = St * U / D` (`St = 0.12`), vận tốc khóa xoáy `Uv = ft * D / St`, và vận tốc flutter tới hạn Selberg `Ucrit` (hiệu suất tiết diện khí động `0.82`).
3. **Giảm chấn tối ưu Den Hartog TMD & Gia cường CFRP:**
   - Tỷ lệ tần số tối ưu `alpha_opt = 1 / (1 + mu)` và tỷ số cản nhớt tối ưu `zeta_opt = sqrt(3 * mu / (8 * (1 + mu)^3))`. Ở `mu = 2.5%`, giảm **`-68.0%`** góc xoắn đỉnh và nâng ngưỡng flutter hiệu dụng `+24%`.
   - Dán sợi carbon `CFRP` đáy dầm nâng mô-đun kháng uốn và tạo so sánh định lượng `RetrofitDiffSummary` (`Baseline` vs `TMD+CFRP`).
4. **Kiểm toán 6 tiêu chuẩn & Mã băm FIPS 180-4 SHA-256:**
   - 6 kiểm tra tự động: `EC3-ULS-VM` (`EN 1993-2 §6.2`), `EC3-CBL-TENS` (`EN 1993-1-11 §6.2`), `EC1-FLUT-MARG` (`EN 1991-1-4 §E.1.5`), `EC1-TORS-SLS` (`EN 1991-1-4 §8.3`), `AASHTO-DEFL` (`AASHTO LRFD §2.5.2.6`), `EC1-VORTEX-SEP` (`EN 1991-1-4 §E.1.3`).
   - Hàm `sha256Hex()` đồng bộ thuần JavaScript khớp từng bit với `SHA256.HashData` trong `.NET 10` dựa trên chuỗi chuẩn hóa làm tròn 4 chữ số thập phân (`round4`).

---

## 4. Kiến Trúc Đồ Họa 3D & Chiến Lược Chống Lag 60 FPS / 3D Rendering & Anti-Lag Strategy

### 6 Shader GLSL Tùy Biến & Vật Liệu PBR Thủ Tục
- **6 custom GLSL shaders:** `AtmosphericSky` (bầu trời biến thiên theo giờ + sao đêm), `WaterFresnel` (mặt nước vịnh Fjord phản xạ cột tháp và bọt bờ), `BridgeStress` (`uSegmentStress[28]` nội suy ứng suất Von Mises + đường đồng mức + cắt mặt cắt không gian `discard`), `SectionCutaway`, `VolumetricField` (dải dòng xoáy CFD), và `GlacialWake` (vệt sóng tàu).
- **Procedural PBR Foundry (`proceduralPbrFoundry.ts` + `fjordBridge3dEngine.ts`):** Tổng hợp `DataTexture` (albedo, normal, roughness, metalness) hoàn toàn bằng toán học cho bê tông Bắc Âu, titan phay xước, đồng champagne, sợi carbon đan twill và nhựa đường 4 làn xe — **0 file ảnh ngoài, 0 CDN**.
- **Environment IBL (`SkyDiurnalPMREM`):** Bản đồ môi trường thay đổi theo 4 mốc thời tiết (`daylight 10.5h`, `golden 17.25h`, `storm 14.4h`, `night 20.5h`).

### 0 Dynamic PointLights & InstancedMesh Batching
- **Tuyệt đối `0` `THREE.PointLight`** trong toàn bộ `fjordBridge3dEngine.ts` và `livingBridgeActors.ts` (được khóa cứng bằng bài test tự động trong `bridgeActivityDirector.test.ts`). Toàn bộ ánh sáng sử dụng `2` `DirectionalLight` (mặt trời có shadow map + ánh sáng phản xạ mặt trăng), `1` `HemisphereLight`, kết hợp vật liệu tự phát sáng (`emissive`) cho đèn đường, cụm đèn LED robot leo cáp, thanh quét laser xe gầm cầu, cửa kính phà điện và khoang mặt cắt dầm hộp.
- **Gom lệnh vẽ bằng `THREE.InstancedMesh`:** 28 đốt dầm hộp, mặt đường, lan can, cột/tay/đầu đèn, 24 bó cáp văng + cổ neo + đoạn cụt đứt + khối hit raycast, cầu dẫn, sườn tăng cứng/cáp dự ứng lực/piston TMD trong khoang cắt, đoàn xe giao thông, rừng thông Bắc Âu và container trên tàu Panamax.

### Điều Tiết Hai Tầng GPU vs SwiftShader (`StudioStageRuntime`)
| Cơ chế tối ưu / Mechanism | Tầng `high-gpu` (GPU phần cứng) | Tầng `balanced-swiftshader` (CPU / Headless) |
| :--- | :--- | :--- |
| **Pixel Ratio (`DPR`)** | Tối đa `1.5` (hoặc `1.25` trên iGPU) với tự động hạ bậc `hwDprScale` nếu chậm | Giới hạn cứng `swiftshaderMaxDpr = 0.62`, tắt antialias |
| **Shadow Map** | `2048x2048` `PCFSoftShadowMap`, `autoUpdate = true` | `512x512` `PCFShadowMap`, `autoUpdate = false` (chỉ vẽ lại khi `invalidateShadows()`) |
| **Nhịp khung hình / Pacing** | `60/120 Hz` tự nhiên với `clampDeltaTime <= 0.05s` | Giới hạn chu kỳ `swiftshaderMinFrameIntervalMs = 165 ms`, hoãn vẽ khi cuộn (`260 ms` scroll burst) |
| **Cấp phát bộ nhớ mỗi frame** | `0 allocation` nhờ `StageScratchPool` và các vector/quaternion tái sử dụng trong `LivingBridgeActorsHandle` | Tương tự (`0` GC pause) |
| **Tạm dừng GPU thông minh** | Tự dừng rAF khi ẩn tab (`visibilitychange`), ngoài khung nhìn (`IntersectionObserver threshold: 0.05`), hoặc nhận sự kiện `window.dispatchEvent(new CustomEvent('tvt:pause-bg-webgl', { detail: { paused: true } }))` khi mở Báo Cáo A4 hoặc Tài Liệu Dự Án. | Tiêu thụ `0%` CPU/GPU khi người dùng đang đọc tài liệu hoặc xem báo cáo PDF |

### Chia Gói Bundle (`web/vite.config.ts`)
- Tách riêng 6 chunk chính (`three-vendor`, `react-vendor`, `graphics-aaa`, `workbench-deep`, `fea-engine`, `i18n-bundle`) kết hợp `React.lazy` cho `Bridge3DViewport`, `StructuralElementTree`, `SolverDrawer`, `TransientDock`, `PrintableInspectionReport` và `ProjectDocsDrawer` để giữ bundle khởi động tinh gọn.

---

## 5. Bảo Mật OWASP Strict CSP & An Toàn DOM / Security Hardening

- **Strict Content Security Policy (`web/index.html`):**
  ```text
  default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline';
  img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' data: blob:;
  object-src 'none'; base-uri 'self'; form-action 'self'
  ```
- **Chống XSS & SAST tuyệt đối (`securityAndI18n.test.ts`):** Cấm hoàn toàn `innerHTML`, `outerHTML`, `dangerouslySetInnerHTML`, `eval(`, `new Function`, `document.write` trên toàn bộ mã nguồn `web/src/`. Ngay cả trình đọc tài liệu `ProjectDocsDrawer.tsx` cũng phân tích và hiển thị Markdown 100% bằng cây React JSX thuần, không chèn HTML thô.
- **Khởi tạo & Dọn dẹp WebGL an toàn:** Sử dụng `host.replaceChildren()` để gắn canvas, tự động chuyển sang mặt đứng SVG dự phòng (`fallback-bridge-svg`) nếu thiết bị không có WebGL2, và giải phóng triệt để toàn bộ geometry/material/texture qua `DisposableRegistry` và `disposeThreeSceneGraph()`.
