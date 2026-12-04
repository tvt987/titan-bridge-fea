# ADR-002: Aerodynamic Flutter Resonance, Strouhal Vortex Shedding & Den Hartog TMD Control

- **Status:** Accepted
- **Date:** 2026-12-04
- **Context:** Titan Bridge FEA v3.0 — Tacoma Narrows Flutter Instability & Active/Passive Stabilization

## Context & Problem Statement

Long-span flexible steel suspension decks exhibit two distinct wind-induced instability regimes:
1. **Strouhal Vortex-Shedding Resonance** ($f_s = St \cdot U / D$), causing periodic lock-in oscillations when vortex shedding matches $f_1$ or $f_t$.
2. **Coupled Torsional Flutter** (Tacoma Narrows failure mode), where negative aerodynamic damping erodes net structural damping as crosswind velocity $U$ approaches Selberg's critical flutter speed $U_{crit}$.

## Decision

1. **Aerodynamic Stability Model:**
   - Strouhal vortex frequency is evaluated explicitly as $f_s = \frac{St \cdot U}{D}$ ($St = 0.12$ for streamlined-bluff box girders), exposing both vertical ($U_{v,1} = f_1 D / St$) and torsional ($U_{v,t} = f_t D / St$) vortex lock-in velocities.
   - Selberg's empirical critical flutter velocity $U_{crit}$ accounts for torsional-to-vertical frequency separation $(1 - (f_1/f_t)^2)$ and aerodynamic cross-section efficiency ($\psi_{aero} = 0.82$).
   - Effective aerodynamic damping decays quadratically as $U / U_{crit} \to 1$, amplifying peak torsional twist $\theta_{uncontrolled}$ up to catastrophic fracture angles ($28^\circ$ structural saturation cap).
2. **Den Hartog Optimal Tuned Mass Damper (TMD):**
   - Internal deck-cell steel pendulum dampers are tuned via Den Hartog fixed-point theory:
     - Optimal frequency ratio $\alpha_{opt} = \frac{1}{1 + \mu}$, tuned frequency $f_{tmd} = \alpha_{opt} f_t$.
     - Optimal viscous damping ratio $\zeta_{opt} = \sqrt{\frac{3\mu}{8(1 + \mu)^3}}$.
     - Nominal mass ratio $\mu = 2.5\%$ ($\approx 760\text{ t}$ distributed across quarter- and mid-span cells) achieves **`-68.0%` peak torsional deflection attenuation** and elevates the effective flutter threshold $U_{crit,TMD}$ by `+24%`.
3. **Compliance Verification & Export:**
   - Every analysis emits 6 automated Eurocode (`EN 1993-2`, `EN 1991-1-4`) and `AASHTO LRFD` checks with JSON and CSV export payloads authenticated by a deterministic SHA-256 digest.

## Consequences

- Engaging the TMD in a `44 m/s` hurricane reduces deck twist from `8.87 deg` (`FoS = 1.20`, `CRITICAL`) to `2.84 deg` (`FoS = 1.92`, `SAFE`), directly verifiable in both the 3D WebGL deck twist animation and the Flutter Sweep analytical chart.
- Backend (`/api/v1/flutter-sweep`, `/api/v1/dampers`) and frontend remain strictly synchronized and regression-guarded by cross-language parity tests.
