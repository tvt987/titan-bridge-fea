# Titan Bridge FEA v3.0

**3D Suspension Bridge Structural FEA, Tacoma Wind-Flutter Resonance & Tuned Mass Damper Digital Twin**

- **Live Demo:** https://tvt987.github.io/titan-bridge-fea/
- **Architecture:** `.NET 10` Minimal API (`services/structural-fea-dotnet`) + `React 19` / `Vite 6` / `TypeScript` / `Three.js` (`web/`)
- **Design System:** Structural Blueprint Daylight (`#F4F7FA` drafting paper, `#FFFFFF` cards, `#CBD5E1` hairlines, Blueprint Navy `#1E3A8A`, Structural Steel `#0369A1`, Yield Amber `#D97706`, Fracture Red `#DC2626`) with full **EN / VI** bilingual toggle and zero UI emojis.

## Structural Mechanics & Aerodynamics Engine (1:1 .NET 10 <-> TypeScript Parity)

1. **Parabolic Main-Cable Equilibrium:** Horizontal tension $H = \frac{w_{total} L^2}{8 f}$, twin-cable saddle peak tension $T_{max} = \frac{H}{2}\sqrt{1 + (4f/L)^2}$, and tower axial compression $P_{tower} = w_{total} L$.
2. **Suspender Hanger Load Conservation:** Discretized hanger pairs across `14..56` deck segments conserving exact vertical weight $\sum F_{hanger,i} = W_{total}$ with Gaussian mid-span heavy truck convoy concentration and wind overturning eccentricity.
3. **Modal Natural Frequencies:** Irvine-extensible Euler-Bernoulli vertical bending mode $f_1$ and Bredt-Batho thin-walled box-girder torsional flutter mode $f_t$.
4. **Strouhal Vortex Shedding & Selberg Coupled Flutter:** Vortex shedding $f_s = \frac{St \cdot U}{D}$ ($St = 0.12$), torsional lock-in velocity $U_v = f_t D / St$, and Selberg critical flutter speed $U_{crit}$.
5. **Den Hartog Optimal Tuned Mass Damper (TMD):** Optimal frequency ratio $\alpha_{opt} = \frac{1}{1+\mu}$ and damping $\zeta_{opt} = \sqrt{\frac{3\mu}{8(1+\mu)^3}}$, achieving **`-68.0%` peak torsional deflection attenuation** at nominal `2.5%` mass ratio and elevating effective flutter velocity by `+24%`.
6. **Eurocode & AASHTO Compliance Suite:** Automated 6-criterion audit (`EN 1993-2`, `EN 1993-1-11`, `EN 1991-1-4`, `AASHTO LRFD`) with deterministic SHA-256 JSON & CSV export.

## REST API Endpoints (`services/structural-fea-dotnet`)

Full OpenAPI 3.1.0 specification in [`openapi/openapi.yaml`](openapi/openapi.yaml):

| Method | Route | Description |
| :--- | :--- | :--- |
| `GET` | `/api/v1/health` | Service health and IEEE-754 engine metadata |
| `POST` | `/api/v1/analyze-bridge` | Full structural FEA, cable tension, modal frequencies, and segment Von Mises envelope |
| `POST` | `/api/v1/flutter-sweep` | Crosswind velocity sweep (`0..68 m/s`) comparing uncontrolled vs TMD flutter curves |
| `GET` | `/api/v1/dampers` | Den Hartog TMD calibration presets and attenuation matrix |
| `POST` | `/api/v1/export-eurocode` | Deterministic Eurocode/AASHTO JSON or CSV report with SHA-256 digest |

## Local Development & Verification

```bash
# 1. Build & test .NET 10 backend (TreatWarningsAsErrors=true, 0 warnings)
dotnet build services/structural-fea-dotnet/TitanBridge.sln --configuration Release
dotnet test services/structural-fea-dotnet/TitanBridge.sln --configuration Release --no-build

# 2. Run API locally on http://localhost:5182
dotnet run --project services/structural-fea-dotnet/TitanBridge.Api --urls http://localhost:5182

# 3. Test & build React 19 + Three.js digital twin
cd web
npm ci
npm test
npm run build
```

## Architecture Decision Records

- [`docs/ADR-001-Suspension-Cable-And-Modal-FEA.md`](docs/ADR-001-Suspension-Cable-And-Modal-FEA.md)
- [`docs/ADR-002-Aerodynamic-Flutter-And-TMD-Control.md`](docs/ADR-002-Aerodynamic-Flutter-And-TMD-Control.md)
