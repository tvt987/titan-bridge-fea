# ADR-001: Parabolic Suspension Cable Mechanics, Melan Deflection Theory & Modal FEA

- **Status:** Accepted
- **Date:** 2026-12-04
- **Context:** Titan Bridge FEA v3.0 — Long-Span Suspension Bridge Structural Digital Twin

## Context & Problem Statement

Evaluating a 1,400 m suspension bridge under simultaneous heavy truck convoys (HL-93 / Eurocode LM1) and hurricane crosswinds requires coupling global parabolic cable equilibrium with thin-walled steel box-girder bending and torsional stiffness. Naive simply-supported beam models overestimate dead-load deck bending by an order of magnitude because they ignore the gravity stiffness of the main suspension cables.

## Decision

We implement a deterministic 1D-discretized Melan Deflection Theory + Euler-Bernoulli / Bredt-Batho structural FEA solver shared 1:1 between the `.NET 10` backend (`TitanBridge.Core`) and the browser TypeScript twin (`web/src/engine/structuralFea.ts`):

1. **Parabolic Main-Cable Equilibrium:**
   - Total distributed load: $w_{total} = w_d + \frac{N_{tr} \cdot m_{tr} \cdot g}{L}$.
   - Horizontal cable tension: $H_{total} = \frac{w_{total} L^2}{8 f}$, split across twin main cables ($H_{cable} = H_{total}/2$).
   - Maximum saddle tension: $T_{max,cable} = H_{cable}\sqrt{1 + (4f/L)^2}$ at saddle angle $\theta_{saddle} = \arctan(4f/L)$.
   - Exact parabolic geometry $y_{cable}(x) = y_{clear} + 4f\left(\frac{x - L/2}{L}\right)^2$ determines suspender hanger lengths along `0..L`.
2. **Suspender Hanger Load Conservation:**
   - Live convoy axle load follows a normalized Gaussian concentration envelope centered over the mid-span convoy zone, guaranteeing exact force conservation $\sum F_{hanger,i} = w_{total} \cdot L$, combined with wind overturning eccentricity $\Delta F_{wind,i}$.
3. **Thin-Walled Orthotropic Steel Box-Girder Section Properties:**
   - Flange/web flexural inertia $I_y$ and Bredt-Batho closed-cell torsional constant $J_t = \frac{4 A_{cell}^2 t_{plate}}{2(0.75 B + D)}$ provide realistic natural modal frequencies.
   - Symmetric vertical bending frequency $f_1$ combines cable gravity stiffness ($H_{total}/m$) and girder flexural rigidity ($EI_y$) with Irvine's cable extensibility factor ($\alpha_{irvine} = 2.25$).
   - Torsional frequency $f_t$ combines twin-cable torsional gravity stiffness $H_{total}(B/2)^2$ and Saint-Venant box-girder rigidity $GJ_t$.
4. **Von Mises Equivalent Stress & Factor of Safety:**
   - Each deck segment combines Melan vertical bending $\sigma_y$, lateral crosswind bending $\sigma_z$, torsional warping normal stress $\sigma_{warp}$, Bredt-Batho torsional shear $\tau_t$, and web shear $\tau_v$ into $\sigma_{vM} = \sqrt{\sigma_x^2 + 3\tau_{xy}^2}$ and $\text{FoS} = \sigma_y / \sigma_{vM}$.

## Consequences

- Deterministic IEEE-754 double-precision execution produces identical segment envelopes and SHA-256 compliance digests across C# (.NET 10) and TypeScript (V8/Chromium).
- Real-time parameter sweeps execute in `< 1 ms` per analysis, enabling 60 FPS interactive 3D deformation without server round-trip jitter while preserving full server-side Eurocode compliance auditing.
