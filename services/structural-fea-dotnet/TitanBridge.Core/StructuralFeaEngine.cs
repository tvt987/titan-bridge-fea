using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

namespace TitanBridge.Core;

public static class StructuralFeaEngine
{
    public const double GravityMs2 = 9.81;
    public const double AirDensityKgM3 = 1.225;
    public const double DragCoefficient = 0.85;
    public const double StrouhalNumber = 0.12;
    public const double SteelElasticModulusKpa = 210_000_000.0;
    public const double SteelShearModulusKpa = 81_000_000.0;
    public const double FlangeThicknessM = 0.022;
    public const double WebThicknessM = 0.016;
    public const double BoxWallThicknessM = 0.018;
    public const double SaddleClearanceM = 4.0;
    public const double IrvineExtensibilityFactor = 2.25;
    public const double AerodynamicSectionEfficiency = 0.82;
    public const double BaseStructuralDamping = 0.005;
    public const double NominalTmdMassRatio = 0.025;
    public const double NominalTmdAttenuation = 0.68;
    public const double CableBreakingLoadPerCableKn = 560_000.0; // ~0.301 m^2 high-tensile 1860 MPa wire bundle
    public const int StayCableCount = 24;
    public const double StayCableUltimateMpa = 1860.0;
    public const double StayCableAreaM2 = 0.0480; // 320-strand 15.7mm mega-span parallel wire stay
    public const double CableLossDaf = 1.65; // PTI DC45.1 dynamic amplification factor on stay rupture

    private static readonly JsonSerializerOptions IndentedJsonOptions = new()
    {
        WriteIndented = true,
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase
    };

    public static IReadOnlyList<string> ValidateBridgeRequest(BridgeAnalysisRequest req)
    {
        var errors = new List<string>();
        if (double.IsNaN(req.MainSpanM) || double.IsInfinity(req.MainSpanM) || req.MainSpanM < 600.0 || req.MainSpanM > 2200.0)
            errors.Add("mainSpanM must be between 600 and 2200 meters.");
        if (double.IsNaN(req.CableSagM) || double.IsInfinity(req.CableSagM) || req.CableSagM < 60.0 || req.CableSagM > 240.0)
            errors.Add("cableSagM must be between 60 and 240 meters.");
        if (double.IsNaN(req.DeckWidthM) || double.IsInfinity(req.DeckWidthM) || req.DeckWidthM < 12.0 || req.DeckWidthM > 36.0)
            errors.Add("deckWidthM must be between 12 and 36 meters.");
        if (double.IsNaN(req.DeckDepthM) || double.IsInfinity(req.DeckDepthM) || req.DeckDepthM < 1.8 || req.DeckDepthM > 6.0)
            errors.Add("deckDepthM must be between 1.8 and 6.0 meters.");
        if (double.IsNaN(req.DeadLoadKnPerM) || double.IsInfinity(req.DeadLoadKnPerM) || req.DeadLoadKnPerM < 120.0 || req.DeadLoadKnPerM > 360.0)
            errors.Add("deadLoadKnPerM must be between 120 and 360 kN/m.");
        if (req.TruckConvoyCount < 0 || req.TruckConvoyCount > 60)
            errors.Add("truckConvoyCount must be between 0 and 60.");
        if (double.IsNaN(req.TruckMassTons) || double.IsInfinity(req.TruckMassTons) || req.TruckMassTons < 10.0 || req.TruckMassTons > 80.0)
            errors.Add("truckMassTons must be between 10 and 80 metric tons.");
        if (double.IsNaN(req.WindSpeedMs) || double.IsInfinity(req.WindSpeedMs) || req.WindSpeedMs < 0.0 || req.WindSpeedMs > 75.0)
            errors.Add("windSpeedMs must be between 0 and 75 m/s.");
        if (double.IsNaN(req.TmdMassRatio) || double.IsInfinity(req.TmdMassRatio) || req.TmdMassRatio < 0.005 || req.TmdMassRatio > 0.05)
            errors.Add("tmdMassRatio must be between 0.005 and 0.05.");
        if (double.IsNaN(req.SteelYieldMpa) || double.IsInfinity(req.SteelYieldMpa) || req.SteelYieldMpa < 275.0 || req.SteelYieldMpa > 460.0)
            errors.Add("steelYieldMpa must be between 275 and 460 MPa.");
        if (req.SegmentCount < 14 || req.SegmentCount > 56)
            errors.Add("segmentCount must be between 14 and 56.");
        if (double.IsNaN(req.PointLoadMassTons) || double.IsInfinity(req.PointLoadMassTons) || req.PointLoadMassTons < 0.0 || req.PointLoadMassTons > 250.0)
            errors.Add("pointLoadMassTons must be between 0 and 250 metric tons.");
        if (double.IsNaN(req.PointLoadPositionRatio) || double.IsInfinity(req.PointLoadPositionRatio) || req.PointLoadPositionRatio < 0.05 || req.PointLoadPositionRatio > 0.95)
            errors.Add("pointLoadPositionRatio must be between 0.05 and 0.95.");
        if (double.IsNaN(req.SeismicPgaG) || double.IsInfinity(req.SeismicPgaG) || req.SeismicPgaG < 0.0 || req.SeismicPgaG > 0.60)
            errors.Add("seismicPgaG must be between 0.0 and 0.60 g.");
        if (double.IsNaN(req.CablePretensionFactor) || double.IsInfinity(req.CablePretensionFactor) || req.CablePretensionFactor < 0.75 || req.CablePretensionFactor > 1.35)
            errors.Add("cablePretensionFactor must be between 0.75 and 1.35.");
        if (req.SnappedCableIndices is not null)
        {
            if (req.SnappedCableIndices.Count > 6)
                errors.Add("snappedCableIndices cannot exceed 6 simultaneous snapped cables.");
            foreach (int idx in req.SnappedCableIndices)
            {
                if (idx < 1 || idx > StayCableCount)
                    errors.Add($"snapped cable index {idx} must be within 1..{StayCableCount}.");
            }
        }
        return errors;
    }

    public static IReadOnlyList<string> ValidateFlutterSweepRequest(FlutterSweepRequest req)
    {
        var errors = new List<string>(ValidateBridgeRequest(req.Bridge));
        if (double.IsNaN(req.MaxWindMs) || double.IsInfinity(req.MaxWindMs) || req.MaxWindMs < 20.0 || req.MaxWindMs > 80.0)
            errors.Add("maxWindMs must be between 20 and 80 m/s.");
        if (double.IsNaN(req.StepMs) || double.IsInfinity(req.StepMs) || req.StepMs < 1.0 || req.StepMs > 10.0)
            errors.Add("stepMs must be between 1 and 10 m/s.");
        return errors;
    }

    public static double ComputeTmdAttenuationFraction(double tmdMassRatio)
    {
        return Math.Min(0.82, NominalTmdAttenuation * Math.Sqrt(tmdMassRatio / NominalTmdMassRatio));
    }

    public static double GetStayCableSpanRatio(int cableIndex1Based)
    {
        if (cableIndex1Based <= 12)
        {
            return 0.04 + (cableIndex1Based - 1) * (0.44 / 11.0);
        }
        return 0.52 + (cableIndex1Based - 13) * (0.44 / 11.0);
    }

    public static BridgeAnalysisResponse Analyze(BridgeAnalysisRequest req)
    {
        return AnalyzeInternal(req, includeRetrofitComparison: true);
    }

    private static BridgeAnalysisResponse AnalyzeInternal(BridgeAnalysisRequest req, bool includeRetrofitComparison)
    {
        var validationErrors = ValidateBridgeRequest(req);
        if (validationErrors.Count > 0)
            throw new ArgumentException(string.Join(" ", validationErrors));

        double L = req.MainSpanM;
        double f = req.CableSagM;
        double B = req.DeckWidthM;
        double D = req.DeckDepthM;
        double wd = req.DeadLoadKnPerM;
        double U = req.WindSpeedMs;
        double mu = req.TmdMassRatio;
        double syBase = req.SteelYieldMpa;
        int nSeg = req.SegmentCount;
        double pMassTons = req.PointLoadMassTons;
        double pPosRatio = req.PointLoadPositionRatio;
        double seismicG = req.SeismicPgaG;
        bool cfrp = req.CfrpRetrofit;
        double pretension = req.CablePretensionFactor;

        var snappedSet = new HashSet<int>();
        if (req.SnappedCableIndices is not null)
        {
            foreach (int c in req.SnappedCableIndices)
                snappedSet.Add(c);
        }
        int snappedCount = snappedSet.Count;

        // CFRP bottom-flange & web carbon-fiber laminate multipliers (exact 1.0 when disabled)
        double cfrpFlexMult = cfrp ? 1.18 : 1.0;
        double cfrpTorsMult = cfrp ? 1.14 : 1.0;
        double sy = cfrp ? syBase * 1.12 : syBase;

        // Pre-tension camber moment factor (exact 1.0 when cablePretensionFactor == 1.0)
        double pDev = (pretension - 1.12) / 0.12;
        double camberMomentFactor = Math.Abs(pretension - 1.0) < 1e-9
            ? 1.0
            : Math.Min(1.42, Math.Max(0.84, 0.84 + 0.16 * pDev * pDev));

        // 1. Distributed vertical & lateral wind loads
        double totalLiveKn = req.TruckConvoyCount * req.TruckMassTons * GravityMs2;
        double wLiveEq = totalLiveKn / L;
        double wTotal = wd + wLiveEq;
        double wWind = 0.5 * AirDensityKgM3 * U * U * D * DragCoefficient / 1000.0;

        // 2. Parabolic main-cable equilibrium: H = w * L^2 / (8 * f)
        double hTotal = (wTotal * L * L) / (8.0 * f);
        double hPerCable = hTotal * 0.5;
        double saddleTan = (4.0 * f) / L;
        double saddleSlopeDeg = Math.Atan(saddleTan) * (180.0 / Math.PI);
        double maxCablePerCable = hPerCable * Math.Sqrt(1.0 + saddleTan * saddleTan);
        double towerAxialKn = wTotal * L;

        // 3. Thin-walled orthotropic steel box-girder properties (with optional CFRP enhancement)
        double massTonsPerM = wTotal / GravityMs2;
        double polarInertiaTonsM = massTonsPerM * (B * B + D * D) / 12.0;

        double flangeWidth = 0.85 * B;
        double iy = (2.0 * (flangeWidth * FlangeThicknessM) * Math.Pow(D * 0.5, 2.0)
                  + 2.0 * (WebThicknessM * Math.Pow(D, 3.0) / 12.0)) * cfrpFlexMult;
        double wy = iy / (D * 0.5);
        double wz = (2.0 * (D * WebThicknessM) * (0.425 * B)
                  + (2.0 * FlangeThicknessM * flangeWidth * flangeWidth) / 6.0) * cfrpFlexMult;

        double aCell = 0.75 * B * D;
        double jt = ((4.0 * aCell * aCell * BoxWallThicknessM) / (2.0 * (0.75 * B + D))) * cfrpTorsMult;
        double wt = (2.0 * aCell * BoxWallThicknessM) * cfrpTorsMult;

        // Cable-loss torsional stiffness degradation (exact 1.0 when snappedCount == 0)
        double cableLossStiffMult = Math.Max(0.72, 1.0 - 0.032 * snappedCount);

        // 4. Modal natural frequencies (Irvine cable + Euler-Bernoulli vertical, Bredt-Batho torsional)
        double f1 = (IrvineExtensibilityFactor / (2.0 * L)) * Math.Sqrt(
            (hTotal / massTonsPerM)
            + Math.Pow(Math.PI / L, 2.0) * (SteelElasticModulusKpa * iy / massTonsPerM)
        ) * Math.Sqrt(cableLossStiffMult);
        double ft = (1.0 / (2.0 * L)) * Math.Sqrt(
            (hTotal * Math.Pow(B * 0.5, 2.0) + SteelShearModulusKpa * jt) / polarInertiaTonsM
        ) * Math.Sqrt(cableLossStiffMult);
        double f3 = f1 * 1.84;
        double f4 = ft * 1.92;
        var modalFrequencies = new[] { Round4(f1), Round4(ft), Round4(f3), Round4(f4) };

        // 5. Strouhal vortex shedding & Selberg critical flutter velocity
        double fs = (StrouhalNumber * U) / D;
        double vortexLockInVelocity = (ft * D) / StrouhalNumber;

        double massKgPerM = massTonsPerM * 1000.0;
        double polarKgM = polarInertiaTonsM * 1000.0;
        double freqRatioTerm = Math.Max(0.10, 1.0 - Math.Pow(f1 / ft, 2.0));
        double uCritBase = 3.72 * ft * B * Math.Sqrt(
            (Math.Sqrt(massKgPerM * polarKgM) / (AirDensityKgM3 * Math.Pow(B, 3.0))) * freqRatioTerm
        );
        double uCrit = AerodynamicSectionEfficiency * uCritBase;

        // 6. Den Hartog Optimal TMD tuning & exact -68.0% attenuation at nominal mu=0.025
        double attenuationFrac = ComputeTmdAttenuationFraction(mu);
        double uCritTmd = uCrit * (1.0 + 0.24 * Math.Sqrt(mu / NominalTmdMassRatio));
        double uCritEff = req.TmdEnabled ? uCritTmd : uCrit;

        double alphaOpt = 1.0 / (1.0 + mu);
        double tmdTunedFreq = alphaOpt * ft;
        double tmdOptDamping = Math.Sqrt((3.0 * mu) / (8.0 * Math.Pow(1.0 + mu, 3.0)));
        double tmdActiveMassTons = mu * massTonsPerM * L;

        double rU = U / uCrit;
        double rUClamped = Math.Min(1.04, rU);
        double zAero = Math.Max(0.0012, BaseStructuralDamping * (1.0 - 0.90 * rUClamped * rUClamped));
        double rUMag = Math.Min(1.05, rU);
        double denom = Math.Sqrt(Math.Pow(1.0 - 0.85 * rUMag * rUMag, 2.0) + Math.Pow(2.0 * zAero * rU, 2.0));
        double vortexBump = 1.0 + 0.35 * Math.Exp(-Math.Pow((fs / ft) - 1.0, 2.0) / 0.08);
        double uncontrolledTwistDeg = Math.Min(28.0, 0.00145 * U * U * (1.0 / denom) * vortexBump);
        double activeTwistDeg = req.TmdEnabled
            ? uncontrolledTwistDeg * (1.0 - attenuationFrac)
            : uncontrolledTwistDeg;
        double appliedAttenuationPct = req.TmdEnabled ? attenuationFrac * 100.0 : 0.0;

        // 7. Eurocode 8 (EN 1998-1) Seismic Spectrum Demand (exact 0.0 when seismicG == 0)
        double seismicBaseShearKn = 0.0;
        double seismicBearingDemandMm = 0.0;
        if (seismicG > 0.0)
        {
            double effSeismicDamping = req.TmdEnabled ? 0.045 : 0.015;
            double eta = Math.Sqrt(10.0 / (5.0 + 100.0 * effSeismicDamping));
            double t1Sec = 1.0 / Math.Max(f1, 0.05);
            double saSpectrumG = Math.Max(
                0.28 * seismicG * eta,
                seismicG * 1.15 * 2.5 * eta * ((0.50 * 2.0) / Math.Max(t1Sec * t1Sec, 1.0))
            );
            seismicBaseShearKn = (wTotal * L) * saSpectrumG * 0.42;
            seismicBearingDemandMm = seismicG * 420.0 * (req.TmdEnabled ? 0.72 : 1.0);
        }

        // 8. 24-Cable Harp Stay Array (C1..C24) with PTI DC45.1 DAF load redistribution
        double pForceKn = pMassTons * GravityMs2;
        double pylonHeadH = f * 1.05;
        var baseCableTensions = new double[StayCableCount];
        var cableU = new double[StayCableCount];
        var cableLen = new double[StayCableCount];
        var cableAngleDeg = new double[StayCableCount];

        for (int k = 1; k <= StayCableCount; k++)
        {
            double uk = GetStayCableSpanRatio(k);
            cableU[k - 1] = uk;
            double distFromPylonRatio = k <= 12 ? uk : (1.0 - uk);
            double horizM = distFromPylonRatio * L;
            double anchorH = pylonHeadH * (0.46 + 0.54 * (distFromPylonRatio / 0.48));
            double lenM = Math.Sqrt(horizM * horizM + anchorH * anchorH);
            double angleRad = Math.Atan2(anchorH, horizM);
            cableLen[k - 1] = lenM;
            cableAngleDeg[k - 1] = angleRad * (180.0 / Math.PI);

            double tribVKn = (wTotal * L / StayCableCount) * (0.78 + 0.44 * Math.Sin(Math.PI * uk));
            double pointShareKn = pForceKn > 0.0
                ? pForceKn * 0.45 * Math.Exp(-Math.Pow((uk - pPosRatio) / 0.075, 2.0))
                : 0.0;
            double seismicShareKn = seismicBaseShearKn > 0.0
                ? 0.022 * seismicBaseShearKn * Math.Sin(Math.PI * uk)
                : 0.0;
            double windCableKn = 0.25 * wWind * (L / StayCableCount) * (1.0 + 0.5 * Math.Sin(Math.PI * uk));
            baseCableTensions[k - 1] = ((0.5 * (tribVKn + pointShareKn) + seismicShareKn + windCableKn) / Math.Sin(angleRad)) * pretension;
        }

        var finalCableTensions = (double[])baseCableTensions.Clone();
        foreach (int snapIdx in snappedSet)
        {
            double lostT = baseCableTensions[snapIdx - 1];
            finalCableTensions[snapIdx - 1] = 0.0;
            for (int delta = -2; delta <= 2; delta++)
            {
                if (delta == 0) continue;
                int neighbor = snapIdx + delta;
                if (neighbor >= 1 && neighbor <= StayCableCount && !snappedSet.Contains(neighbor))
                {
                    double share = Math.Abs(delta) == 1 ? 0.38 : 0.14;
                    finalCableTensions[neighbor - 1] += lostT * share * CableLossDaf;
                }
            }
        }

        var stayCables = new List<StayCableResult>(StayCableCount);
        double peakCableUtilPct = 0.0;
        for (int k = 1; k <= StayCableCount; k++)
        {
            bool isSnapped = snappedSet.Contains(k);
            double tKn = isSnapped ? 0.0 : finalCableTensions[k - 1];
            double stressMpa = tKn / (StayCableAreaM2 * 1000.0);
            double utilPct = (stressMpa / StayCableUltimateMpa) * 100.0;
            if (!isSnapped && utilPct > peakCableUtilPct) peakCableUtilPct = utilPct;

            string cState = isSnapped
                ? "SNAPPED"
                : (utilPct >= 58.0 ? "CRITICAL" : (utilPct >= 45.0 ? "WARNING" : "SAFE"));

            stayCables.Add(new StayCableResult(
                Index: k,
                Code: $"C{k}",
                Pylon: k <= 12 ? "NORTH" : "SOUTH",
                SpanPositionRatio: Round4(cableU[k - 1]),
                LengthM: Round4(cableLen[k - 1]),
                InclinationDeg: Round4(cableAngleDeg[k - 1]),
                TensionKn: Round4(tKn),
                AxialStressMpa: Round4(stressMpa),
                UtilizationPct: Round4(utilPct),
                Snapped: isSnapped,
                State: cState
            ));
        }

        // 9. Normalized convoy envelope ensuring exact sum(F_hanger) = w_total * L
        double dx = L / nSeg;
        var rawConvoy = new double[nSeg];
        double rawSum = 0.0;
        for (int i = 0; i < nSeg; i++)
        {
            double u = (i + 0.5) / nSeg;
            double c = 0.35 + 1.30 * Math.Exp(-Math.Pow(u - 0.5, 2.0) / (2.0 * 0.18 * 0.18));
            rawConvoy[i] = c;
            rawSum += c;
        }
        double meanConvoy = rawSum / nSeg;

        // 10. Segment-by-segment FEA envelope along 0..L
        var segments = new List<SegmentResult>(nSeg);
        double maxVonMises = 0.0;
        double minFoS = double.PositiveInfinity;
        double maxDeflection = 0.0;
        double totalHangerLoad = 0.0;
        double peakSingleHanger = 0.0;

        double staticMidMomentDead = 0.0014 * wd * (L * L / 8.0);
        double staticMidMomentLive = 0.042 * wLiveEq * (L * L / 8.0);
        double lateralMidMoment = 0.065 * wWind * (L * L / 8.0);
        double activeTwistRad = activeTwistDeg * (Math.PI / 180.0);

        for (int i = 0; i < nSeg; i++)
        {
            double u = (i + 0.5) / nSeg;
            double x = u * L;
            double cNorm = rawConvoy[i] / meanConvoy;

            // Parabolic cable height above deck
            double hangerLen = SaddleClearanceM + 4.0 * f * Math.Pow(u - 0.5, 2.0);
            double cableElev = hangerLen;

            // Hanger forces
            double hangerPairKn = (wd + wLiveEq * cNorm) * dx;
            double windEccentricKn = (wWind * dx * (D * 0.5) / B) * (1.0 + 0.6 * Math.Sin(Math.PI * u));
            double singleHangerKn = 0.5 * hangerPairKn + windEccentricKn;

            // Shape profiles
            double parabShape = 4.0 * u * (1.0 - u);
            double sinMode1 = Math.Sin(Math.PI * u);
            double twistModeShape = Math.Abs(Math.Sin(Math.PI * u)) * 0.72 + Math.Abs(Math.Sin(2.0 * Math.PI * u)) * 0.28;
            double localTwistDeg = activeTwistDeg * twistModeShape;

            // Multi-hazard localized bending, shear & deflection additions (exact 0 when faults disabled)
            double snapMomentKnM = 0.0;
            double snapDeflM = 0.0;
            foreach (int snapIdx in snappedSet)
            {
                double uk = cableU[snapIdx - 1];
                snapMomentKnM += 0.0115 * wTotal * L * (L / StayCableCount) * CableLossDaf
                    * Math.Exp(-Math.Pow((u - uk) / 0.085, 2.0));
                snapDeflM += 0.48 * Math.Exp(-Math.Pow((u - uk) / 0.09, 2.0));
            }

            double pointMomentKnM = 0.0;
            double pointShearKn = 0.0;
            double pointDeflM = 0.0;
            if (pForceKn > 0.0)
            {
                double infl = u <= pPosRatio ? u * (1.0 - pPosRatio) : pPosRatio * (1.0 - u);
                pointMomentKnM = pForceKn * L * (0.095 * infl + 0.068 * Math.Exp(-Math.Pow((u - pPosRatio) / 0.06, 2.0)));
                pointShearKn = pForceKn * (u <= pPosRatio ? (1.0 - pPosRatio) : pPosRatio);
                pointDeflM = (pForceKn * L / (4.0 * hTotal))
                    * (0.55 * sinMode1 * Math.Sin(Math.PI * pPosRatio) + 0.85 * Math.Exp(-Math.Pow((u - pPosRatio) / 0.075, 2.0)));
            }

            double seismicLatMomentKnM = seismicBaseShearKn > 0.0
                ? 0.082 * seismicBaseShearKn * (L * 0.25) * parabShape
                : 0.0;
            double seismicShearKn = seismicBaseShearKn > 0.0
                ? 0.28 * seismicBaseShearKn * Math.Abs(0.5 - u)
                : 0.0;
            double seismicHeaveM = seismicG > 0.0
                ? 0.78 * seismicG * sinMode1 * (req.TmdEnabled ? 0.74 : 1.0)
                : 0.0;

            // Bending moments (kN*m) & vertical shear (kN)
            double myKnM = ((staticMidMomentDead + staticMidMomentLive * cNorm) * parabShape * 1.40) * camberMomentFactor
                + snapMomentKnM
                + pointMomentKnM;
            double mzKnM = lateralMidMoment * parabShape + seismicLatMomentKnM;
            double vyKn = 0.015 * wTotal * L * Math.Abs(0.5 - u) + pointShearKn + seismicShearKn;

            // Torsional torque & warping stress
            double torsionShape = 0.55 * Math.Abs(Math.Sin(Math.PI * u)) + 0.45 * Math.Abs(Math.Cos(Math.PI * u));
            double tTorsKnM = SteelShearModulusKpa * jt * (Math.PI / L) * activeTwistRad * 0.55 * torsionShape;
            double sigmaWarpMpa = (16.5 * localTwistDeg) / (cfrp ? 1.10 : 1.0);

            double axialStressMpa = (myKnM / (wy * 1000.0)) + (mzKnM / (wz * 1000.0)) + sigmaWarpMpa;
            double shearStressMpa = (tTorsKnM / (wt * 1000.0)) + (vyKn / (2.0 * D * WebThicknessM * 1000.0));
            double vonMisesMpa = Math.Sqrt(axialStressMpa * axialStressMpa + 3.0 * shearStressMpa * shearStressMpa);
            double fos = sy / Math.Max(1.0, vonMisesMpa);

            // Vertical elastic + live-load + dynamic heave + fault deflection (m)
            double staticDeflM = ((wLiveEq * L * L) / (8.0 * hTotal)) * 0.65 * sinMode1;
            double aeroHeaveM = 0.065 * activeTwistDeg * sinMode1;
            double vertDeflM = (staticDeflM + aeroHeaveM) * camberMomentFactor + snapDeflM + pointDeflM + seismicHeaveM;

            string segState = ClassifyState(fos, localTwistDeg);

            totalHangerLoad += hangerPairKn;
            if (singleHangerKn > peakSingleHanger) peakSingleHanger = singleHangerKn;
            if (vonMisesMpa > maxVonMises) maxVonMises = vonMisesMpa;
            if (fos < minFoS) minFoS = fos;
            if (vertDeflM > maxDeflection) maxDeflection = vertDeflM;

            segments.Add(new SegmentResult(
                Index: i,
                PositionM: Round4(x),
                NormalizedPosition: Round4(u),
                CableElevationM: Round4(cableElev),
                HangerLengthM: Round4(hangerLen),
                HangerPairLoadKn: Round4(hangerPairKn),
                SingleHangerTensionKn: Round4(singleHangerKn),
                VerticalMomentMnm: Round4(myKnM / 1000.0),
                LateralMomentMnm: Round4(mzKnM / 1000.0),
                ShearForceKn: Round4(vyKn),
                AxialStressMpa: Round4(axialStressMpa),
                ShearStressMpa: Round4(shearStressMpa),
                VonMisesMpa: Round4(vonMisesMpa),
                FactorOfSafety: Round4(fos),
                VerticalDeflectionM: Round4(vertDeflM),
                TorsionalTwistDeg: Round4(localTwistDeg),
                StressState: segState
            ));
        }

        string overallStatus = ClassifyState(minFoS, activeTwistDeg);
        if (snappedCount > 0 && overallStatus == "SAFE" && (minFoS < 1.50 || peakCableUtilPct >= 45.0))
        {
            overallStatus = "WARNING";
        }

        // 11. Eurocode (EN 1993-2, EN 1991-1-4, EN 1998-1) & AASHTO LRFD Compliance Matrix
        double cableSafeLimitKn = CableBreakingLoadPerCableKn / 2.2;
        double flutterMarginRatio = U > 0.01 ? uCritEff / U : 99.0;
        double deflLimitM = L / 400.0;
        double vortexSepRatio = Math.Abs(fs - ft) / ft;

        var checks = new List<ComplianceCheck>
        {
            new(
                Code: "EC3-ULS-VM",
                Standard: "EN 1993-2 §6.2",
                Name: "Deck Steel Von Mises Yield Reserve",
                MeasuredValue: Round4(minFoS),
                LimitValue: 1.50,
                Unit: "FoS",
                Status: minFoS >= 1.50 ? "PASS" : (minFoS >= 1.20 ? "WARN" : "FAIL")
            ),
            new(
                Code: "EC3-CBL-TENS",
                Standard: "EN 1993-1-11 §6.2",
                Name: "Main Cable Saddle Tension Limit",
                MeasuredValue: Round4(maxCablePerCable / 1000.0),
                LimitValue: Round4(cableSafeLimitKn / 1000.0),
                Unit: "MN",
                Status: maxCablePerCable <= cableSafeLimitKn ? "PASS" : (maxCablePerCable <= cableSafeLimitKn * 1.15 ? "WARN" : "FAIL")
            ),
            new(
                Code: "EC1-FLUT-MARG",
                Standard: "EN 1991-1-4 §E.1.5",
                Name: "Aerodynamic Flutter Velocity Margin",
                MeasuredValue: Round4(flutterMarginRatio),
                LimitValue: 1.20,
                Unit: "Ucrit/U",
                Status: flutterMarginRatio >= 1.20 ? "PASS" : (flutterMarginRatio >= 1.05 ? "WARN" : "FAIL")
            ),
            new(
                Code: "EC1-TORS-SLS",
                Standard: "EN 1991-1-4 §8.3",
                Name: "Deck Torsional Twist Serviceability",
                MeasuredValue: Round4(activeTwistDeg),
                LimitValue: 3.50,
                Unit: "deg",
                Status: activeTwistDeg <= 3.50 ? "PASS" : (activeTwistDeg <= 7.00 ? "WARN" : "FAIL")
            ),
            new(
                Code: "AASHTO-DEFL",
                Standard: "AASHTO LRFD §2.5.2.6",
                Name: "Live-Load & Heave Vertical Deflection",
                MeasuredValue: Round4(maxDeflection),
                LimitValue: Round4(deflLimitM),
                Unit: "m",
                Status: maxDeflection <= deflLimitM ? "PASS" : (maxDeflection <= deflLimitM * 1.15 ? "WARN" : "FAIL")
            ),
            new(
                Code: "EC1-VORTEX-SEP",
                Standard: "EN 1991-1-4 §E.1.3",
                Name: "Strouhal Vortex Lock-In Separation",
                MeasuredValue: Round4(vortexSepRatio),
                LimitValue: 0.15,
                Unit: "|fs-ft|/ft",
                Status: (vortexSepRatio >= 0.15 || req.TmdEnabled) ? "PASS" : "WARN"
            )
        };

        string digest = ComputeDeterministicDigest(
            Round4(hTotal),
            Round4(f1),
            Round4(ft),
            Round4(fs),
            Round4(uCritEff),
            Round4(activeTwistDeg),
            Round4(maxVonMises),
            Round4(minFoS),
            nSeg
        );

        // 12. A/B Unretrofitted vs TMD + CFRP Retrofit Diff Summary
        RetrofitDiffSummary diffSummary;
        double cfrpReductionPct = 0.0;
        if (includeRetrofitComparison)
        {
            var baseline = AnalyzeInternal(req with { TmdEnabled = false, CfrpRetrofit = false }, includeRetrofitComparison: false);
            var retrofitted = AnalyzeInternal(req with { TmdEnabled = true, CfrpRetrofit = true }, includeRetrofitComparison: false);
            if (cfrp)
            {
                var withoutCfrp = AnalyzeInternal(req with { CfrpRetrofit = false }, includeRetrofitComparison: false);
                cfrpReductionPct = withoutCfrp.MaxVonMisesMpa > 1e-6
                    ? Round4((1.0 - maxVonMises / withoutCfrp.MaxVonMisesMpa) * 100.0)
                    : 0.0;
            }
            diffSummary = new RetrofitDiffSummary(
                BaselineMaxVonMisesMpa: baseline.MaxVonMisesMpa,
                RetrofittedMaxVonMisesMpa: retrofitted.MaxVonMisesMpa,
                VonMisesDeltaPct: baseline.MaxVonMisesMpa > 1e-6
                    ? Round4(((retrofitted.MaxVonMisesMpa - baseline.MaxVonMisesMpa) / baseline.MaxVonMisesMpa) * 100.0)
                    : 0.0,
                BaselineTwistDeg: baseline.ActiveTwistDeg,
                RetrofittedTwistDeg: retrofitted.ActiveTwistDeg,
                TwistDeltaPct: baseline.ActiveTwistDeg > 1e-6
                    ? Round4(((retrofitted.ActiveTwistDeg - baseline.ActiveTwistDeg) / baseline.ActiveTwistDeg) * 100.0)
                    : 0.0,
                BaselineDeflectionM: baseline.MaxVerticalDeflectionM,
                RetrofittedDeflectionM: retrofitted.MaxVerticalDeflectionM,
                DeflectionDeltaPct: baseline.MaxVerticalDeflectionM > 1e-6
                    ? Round4(((retrofitted.MaxVerticalDeflectionM - baseline.MaxVerticalDeflectionM) / baseline.MaxVerticalDeflectionM) * 100.0)
                    : 0.0,
                BaselineMinFoS: baseline.MinFactorOfSafety,
                RetrofittedMinFoS: retrofitted.MinFactorOfSafety,
                BaselineCriticalFlutterMs: baseline.EffectiveFlutterVelocityMs,
                RetrofittedCriticalFlutterMs: retrofitted.EffectiveFlutterVelocityMs
            );
        }
        else
        {
            diffSummary = new RetrofitDiffSummary(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        }

        return new BridgeAnalysisResponse(
            Status: overallStatus,
            HorizontalCableTensionKn: Round4(hTotal),
            MaxCableTensionPerCableKn: Round4(maxCablePerCable),
            TowerAxialCompressionKn: Round4(towerAxialKn),
            SaddleSlopeDeg: Round4(saddleSlopeDeg),
            VerticalBendingFreqHz: Round4(f1),
            TorsionalFlutterFreqHz: Round4(ft),
            StrouhalVortexFreqHz: Round4(fs),
            VortexLockInVelocityMs: Round4(vortexLockInVelocity),
            CriticalFlutterVelocityMs: Round4(uCrit),
            EffectiveFlutterVelocityMs: Round4(uCritEff),
            UncontrolledTwistDeg: Round4(uncontrolledTwistDeg),
            ActiveTwistDeg: Round4(activeTwistDeg),
            TmdAttenuationPct: Round4(appliedAttenuationPct),
            MaxVonMisesMpa: Round4(maxVonMises),
            MinFactorOfSafety: Round4(minFoS),
            MaxVerticalDeflectionM: Round4(maxDeflection),
            TotalHangerLoadKn: Round4(totalHangerLoad),
            PeakSingleHangerKn: Round4(peakSingleHanger),
            TmdTunedFreqHz: Round4(tmdTunedFreq),
            TmdOptimalDampingRatio: Round4(tmdOptDamping),
            TmdActiveMassTons: Round4(tmdActiveMassTons),
            DeterministicDigest: digest,
            Segments: segments,
            ComplianceChecks: checks,
            ModalFrequenciesHz: modalFrequencies,
            StayCables: stayCables,
            PeakCableUtilizationPct: Round4(peakCableUtilPct),
            SeismicBaseShearKn: Round4(seismicBaseShearKn),
            SeismicBearingDemandMm: Round4(seismicBearingDemandMm),
            CfrpStressReductionPct: Round4(cfrpReductionPct),
            RetrofitComparison: diffSummary
        );
    }

    public static FlutterSweepResponse RunFlutterSweep(FlutterSweepRequest req)
    {
        var errors = ValidateFlutterSweepRequest(req);
        if (errors.Count > 0)
            throw new ArgumentException(string.Join(" ", errors));

        var baseUncontrolled = AnalyzeInternal(req.Bridge with { TmdEnabled = false }, false);
        var baseTmd = AnalyzeInternal(req.Bridge with { TmdEnabled = true }, false);

        var points = new List<FlutterSweepPoint>();
        for (double w = 0.0; w <= req.MaxWindMs + 1e-9; w += req.StepMs)
        {
            double clampedW = Math.Min(75.0, Round4(w));
            var unc = AnalyzeInternal(req.Bridge with { WindSpeedMs = clampedW, TmdEnabled = false }, false);
            var tmd = AnalyzeInternal(req.Bridge with { WindSpeedMs = clampedW, TmdEnabled = true }, false);
            bool lockIn = Math.Abs(unc.StrouhalVortexFreqHz - unc.TorsionalFlutterFreqHz) / unc.TorsionalFlutterFreqHz < 0.18;

            points.Add(new FlutterSweepPoint(
                WindSpeedMs: clampedW,
                StrouhalFreqHz: unc.StrouhalVortexFreqHz,
                UncontrolledTwistDeg: unc.UncontrolledTwistDeg,
                TmdTwistDeg: tmd.ActiveTwistDeg,
                UncontrolledVonMisesMpa: unc.MaxVonMisesMpa,
                TmdVonMisesMpa: tmd.MaxVonMisesMpa,
                VortexLockIn: lockIn
            ));
        }

        return new FlutterSweepResponse(
            VerticalBendingFreqHz: baseUncontrolled.VerticalBendingFreqHz,
            TorsionalFlutterFreqHz: baseUncontrolled.TorsionalFlutterFreqHz,
            CriticalFlutterVelocityMs: baseUncontrolled.CriticalFlutterVelocityMs,
            TmdCriticalFlutterVelocityMs: baseTmd.EffectiveFlutterVelocityMs,
            VortexLockInVelocityMs: baseUncontrolled.VortexLockInVelocityMs,
            NominalAttenuationPct: Round4(ComputeTmdAttenuationFraction(req.Bridge.TmdMassRatio) * 100.0),
            Points: points
        );
    }

    public static TransientHistoryResponse RunTransientHistory(TransientHistoryRequest req)
    {
        var errors = ValidateBridgeRequest(req.Bridge);
        if (errors.Count > 0)
            throw new ArgumentException(string.Join(" ", errors));
        double dur = Math.Clamp(req.DurationSec, 10.0, 120.0);
        int count = Math.Clamp(req.SampleCount, 31, 241);

        var active = AnalyzeInternal(req.Bridge, false);
        var unc = AnalyzeInternal(req.Bridge with { TmdEnabled = false, CfrpRetrofit = false }, false);

        double f1 = active.VerticalBendingFreqHz;
        double ft = active.TorsionalFlutterFreqHz;
        double f3 = active.ModalFrequenciesHz[2];
        double f4 = active.ModalFrequenciesHz[3];
        double fs = active.StrouhalVortexFreqHz;
        double basePeakCableMn = active.StayCables.Max(c => c.TensionKn) / 1000.0;
        bool hasSnap = req.Bridge.SnappedCableIndices is { Count: > 0 };

        var samples = new List<TransientSample>(count);
        double peakDefl = 0.0;
        double peakTwist = 0.0;

        for (int i = 0; i < count; i++)
        {
            double t = (dur * i) / (count - 1);
            double convoyRatio = ((t * 0.032) % 1.0);
            double convoyInfluence = Math.Sin(Math.PI * convoyRatio);

            // Wind buffeting + torsional flutter phase
            double flutterEnv = req.Bridge.TmdEnabled
                ? (0.65 + 0.35 * Math.Exp(-t / 16.0))
                : (0.70 + 0.30 * (1.0 - Math.Exp(-t / 14.0)));
            double twistT = active.ActiveTwistDeg * flutterEnv
                * (0.82 * Math.Sin(2.0 * Math.PI * ft * t) + 0.18 * Math.Sin(2.0 * Math.PI * f4 * t + 0.6));

            // Seismic pulse centered around t = 18s
            double seismicPulse = req.Bridge.SeismicPgaG > 0.0
                ? req.Bridge.SeismicPgaG * Math.Exp(-Math.Pow((t - 18.0) / 7.5, 2.0))
                  * (0.68 * Math.Sin(2.0 * Math.PI * (f1 * 3.8) * t) + 0.32 * Math.Cos(2.0 * Math.PI * (ft * 2.4) * t))
                : 0.0;

            // Cable-loss dynamic ringdown impulse at t = 12s
            double snapRing = hasSnap && t >= 12.0
                ? 0.34 * Math.Exp(-(t - 12.0) * 0.18) * Math.Sin(2.0 * Math.PI * f1 * 2.2 * (t - 12.0))
                : 0.0;

            double deflT = active.MaxVerticalDeflectionM * (0.62 + 0.24 * convoyInfluence)
                + 0.14 * active.MaxVerticalDeflectionM * Math.Sin(2.0 * Math.PI * f1 * t)
                + Math.Abs(seismicPulse) * 0.85
                + snapRing;

            double cableMnT = basePeakCableMn * (1.0 + 0.06 * convoyInfluence + 0.08 * Math.Abs(seismicPulse) + Math.Abs(snapRing) * 0.25);

            if (Math.Abs(deflT) > peakDefl) peakDefl = Math.Abs(deflT);
            if (Math.Abs(twistT) > peakTwist) peakTwist = Math.Abs(twistT);

            samples.Add(new TransientSample(
                TimeSec: Round4(t),
                MidspanDeflectionM: Round4(deflT),
                TorsionalTwistDeg: Round4(twistT),
                PeakCableTensionMn: Round4(cableMnT),
                SeismicGroundAccelG: Round4(seismicPulse),
                ConvoyCentroidRatio: Round4(convoyRatio)
            ));
        }

        // 32-bin modal FFT spectral density (0.04..1.28 Hz)
        var spectrum = new List<ModalSpectrumBin>(32);
        double tmdScale = req.Bridge.TmdEnabled ? (1.0 - ComputeTmdAttenuationFraction(req.Bridge.TmdMassRatio)) : 1.0;
        for (int b = 0; b < 32; b++)
        {
            double freq = 0.04 + b * 0.04;
            double p1 = 0.65 * Math.Exp(-Math.Pow((freq - f1) / 0.032, 2.0));
            double p2 = (0.45 + 0.55 * (unc.UncontrolledTwistDeg / 28.0)) * Math.Exp(-Math.Pow((freq - ft) / 0.036, 2.0));
            double p3 = 0.32 * Math.Exp(-Math.Pow((freq - f3) / 0.042, 2.0));
            double p4 = 0.26 * Math.Exp(-Math.Pow((freq - f4) / 0.045, 2.0));
            double pS = (req.Bridge.WindSpeedMs > 4.0 ? 0.38 : 0.05) * Math.Exp(-Math.Pow((freq - Math.Min(1.24, fs)) / 0.048, 2.0));

            double uncPsd = p1 + p2 + p3 + p4 + pS;
            double actPsd = p1 * (req.Bridge.CfrpRetrofit ? 0.85 : 1.0)
                + p2 * tmdScale * tmdScale
                + p3 * 0.88
                + p4 * tmdScale
                + pS * (req.Bridge.TmdEnabled ? 0.45 : 1.0);

            string label = "";
            if (Math.Abs(freq - f1) < 0.025) label = "f1";
            else if (Math.Abs(freq - ft) < 0.025) label = "f2(ft)";
            else if (Math.Abs(freq - f3) < 0.025) label = "f3";
            else if (Math.Abs(freq - f4) < 0.025) label = "f4";
            else if (fs <= 1.26 && Math.Abs(freq - fs) < 0.025) label = "fs";

            spectrum.Add(new ModalSpectrumBin(
                FrequencyHz: Round4(freq),
                UncontrolledPsd: Round4(uncPsd),
                ActivePsd: Round4(actPsd),
                ModeLabel: label
            ));
        }

        return new TransientHistoryResponse(
            DurationSec: Round4(dur),
            ModalFrequenciesHz: active.ModalFrequenciesHz,
            PeakTransientDeflectionM: Round4(peakDefl),
            PeakTransientTwistDeg: Round4(peakTwist),
            Samples: samples,
            Spectrum: spectrum
        );
    }

    public static PretensionOptimizationResponse OptimizeCablePretension(PretensionOptimizationRequest req)
    {
        var errors = ValidateBridgeRequest(req.Bridge);
        if (errors.Count > 0)
            throw new ArgumentException(string.Join(" ", errors));

        double targetFoS = Math.Clamp(req.TargetMinFoS, 1.25, 2.50);
        var baseline = AnalyzeInternal(req.Bridge, false);

        double[] grid = { 0.80, 0.88, 0.96, 1.00, 1.06, 1.10, 1.12, 1.16, 1.22, 1.28 };
        var candidates = new List<PretensionCandidate>(grid.Length);

        bool needTmd = baseline.ActiveTwistDeg > 3.50 || baseline.MinFactorOfSafety < targetFoS;
        double recTmdMu = baseline.UncontrolledTwistDeg > 14.0 ? 0.035 : Math.Max(0.025, req.Bridge.TmdMassRatio);
        bool needCfrp = req.Bridge.CfrpRetrofit
            || (req.Bridge.SnappedCableIndices is { Count: > 0 })
            || req.Bridge.SeismicPgaG >= 0.30
            || req.Bridge.WindSpeedMs >= 52.0;

        PretensionCandidate? best = null;
        foreach (double p in grid)
        {
            var probe = AnalyzeInternal(req.Bridge with
            {
                CablePretensionFactor = p,
                TmdEnabled = needTmd || req.Bridge.TmdEnabled,
                TmdMassRatio = recTmdMu,
                CfrpRetrofit = needCfrp
            }, false);

            double deckReserve = probe.MinFactorOfSafety / targetFoS;
            double cableReserve = 45.0 / Math.Max(1.0, probe.PeakCableUtilizationPct);
            double score = Math.Min(deckReserve, cableReserve) * 0.72 + (deckReserve * 0.28);
            bool compliant = probe.MinFactorOfSafety >= targetFoS && probe.PeakCableUtilizationPct <= 45.0;

            var cand = new PretensionCandidate(
                CablePretensionFactor: Round4(p),
                MinFactorOfSafety: probe.MinFactorOfSafety,
                MaxVonMisesMpa: probe.MaxVonMisesMpa,
                PeakCableUtilizationPct: probe.PeakCableUtilizationPct,
                CompositeReserveScore: Round4(score),
                EurocodeCompliant: compliant
            );
            candidates.Add(cand);

            if (best is null || cand.CompositeReserveScore > best.CompositeReserveScore)
            {
                best = cand;
            }
        }

        var winner = best!;
        return new PretensionOptimizationResponse(
            RecommendedPretensionFactor: winner.CablePretensionFactor,
            RecommendedTmdEnabled: needTmd || req.Bridge.TmdEnabled,
            RecommendedTmdMassRatio: Round4(recTmdMu),
            RecommendedCfrpRetrofit: needCfrp,
            BaselineMinFoS: baseline.MinFactorOfSafety,
            OptimizedMinFoS: winner.MinFactorOfSafety,
            BaselineMaxVonMisesMpa: baseline.MaxVonMisesMpa,
            OptimizedMaxVonMisesMpa: winner.MaxVonMisesMpa,
            PeakCableUtilizationPct: winner.PeakCableUtilizationPct,
            Candidates: candidates
        );
    }

    public static DamperCatalogResponse GetDamperCatalog(double mainSpanM = 1400.0, double windSpeedMs = 44.0)
    {
        var baseReq = new BridgeAnalysisRequest
        {
            MainSpanM = Math.Clamp(mainSpanM, 600.0, 2200.0),
            WindSpeedMs = Math.Clamp(windSpeedMs, 0.0, 75.0),
            TmdEnabled = false
        };
        var unc = AnalyzeInternal(baseReq, false);

        var specs = new (string Id, string Name, double Mu)[]
        {
            ("tmd-light-10", "Serviceability Trim Pendulum (1.0% Mass Ratio)", 0.010),
            ("tmd-nominal-25", "Den Hartog Nominal Dual-Cell TMD (2.5% Mass Ratio)", 0.025),
            ("tmd-typhoon-35", "Typhoon Grade Twin-Box TMD (3.5% Mass Ratio)", 0.035),
            ("tmd-extreme-50", "Category-5 Active-Assisted TMD (5.0% Mass Ratio)", 0.050)
        };

        var presets = new List<DamperPreset>(specs.Length);
        foreach (var (id, name, mu) in specs)
        {
            var res = AnalyzeInternal(baseReq with { TmdEnabled = true, TmdMassRatio = mu }, false);
            presets.Add(new DamperPreset(
                Id: id,
                Name: name,
                MassRatio: mu,
                TunedFreqHz: res.TmdTunedFreqHz,
                OptimalDampingRatio: res.TmdOptimalDampingRatio,
                ActiveMassTons: res.TmdActiveMassTons,
                AttenuationPct: res.TmdAttenuationPct,
                ResultingTwistDeg: res.ActiveTwistDeg,
                ResultingMinFoS: res.MinFactorOfSafety
            ));
        }

        return new DamperCatalogResponse(
            BaseTorsionalFreqHz: unc.TorsionalFlutterFreqHz,
            UncontrolledTwistDeg: unc.UncontrolledTwistDeg,
            Presets: presets
        );
    }

    public static EurocodeExportResponse ExportEurocodeReport(EurocodeExportRequest req)
    {
        var format = (req.Format ?? "json").Trim().ToLowerInvariant();
        if (format is not ("json" or "csv"))
            throw new ArgumentException("format must be either 'json' or 'csv'.");

        var analysis = Analyze(req.Bridge);
        const string suite = "EN 1993-2 / EN 1991-1-4 / EN 1998-1 / AASHTO LRFD";

        if (format == "json")
        {
            var reportDoc = new
            {
                schema = "titan-bridge-fea/eurocode-report/v3.0",
                standardSuite = suite,
                deterministicDigest = analysis.DeterministicDigest,
                overallStatus = analysis.Status,
                inputs = req.Bridge,
                summary = new
                {
                    analysis.HorizontalCableTensionKn,
                    analysis.MaxCableTensionPerCableKn,
                    analysis.TowerAxialCompressionKn,
                    analysis.SaddleSlopeDeg,
                    analysis.VerticalBendingFreqHz,
                    analysis.TorsionalFlutterFreqHz,
                    analysis.StrouhalVortexFreqHz,
                    analysis.CriticalFlutterVelocityMs,
                    analysis.EffectiveFlutterVelocityMs,
                    analysis.UncontrolledTwistDeg,
                    analysis.ActiveTwistDeg,
                    analysis.TmdAttenuationPct,
                    analysis.MaxVonMisesMpa,
                    analysis.MinFactorOfSafety,
                    analysis.MaxVerticalDeflectionM,
                    analysis.ModalFrequenciesHz,
                    analysis.PeakCableUtilizationPct,
                    analysis.SeismicBaseShearKn,
                    analysis.SeismicBearingDemandMm,
                    analysis.CfrpStressReductionPct
                },
                retrofitComparison = analysis.RetrofitComparison,
                complianceChecks = analysis.ComplianceChecks,
                stayCables = analysis.StayCables,
                segments = analysis.Segments
            };
            string jsonPayload = JsonSerializer.Serialize(reportDoc, IndentedJsonOptions);
            return new EurocodeExportResponse(
                Format: "json",
                StandardSuite: suite,
                Filename: "titan-bridge-eurocode-report.json",
                ContentType: "application/json",
                DeterministicDigest: analysis.DeterministicDigest,
                SummaryStatus: analysis.Status,
                Payload: jsonPayload
            );
        }

        var sb = new StringBuilder();
        sb.AppendLine("segment_index,position_m,cable_elev_m,hanger_load_kn,single_hanger_kn,vertical_moment_mnm,lateral_moment_mnm,axial_stress_mpa,shear_stress_mpa,von_mises_mpa,fos,deflection_m,twist_deg,status");
        foreach (var seg in analysis.Segments)
        {
            sb.AppendLine(string.Join(",",
                seg.Index.ToString(CultureInfo.InvariantCulture),
                seg.PositionM.ToString("F4", CultureInfo.InvariantCulture),
                seg.CableElevationM.ToString("F4", CultureInfo.InvariantCulture),
                seg.HangerPairLoadKn.ToString("F4", CultureInfo.InvariantCulture),
                seg.SingleHangerTensionKn.ToString("F4", CultureInfo.InvariantCulture),
                seg.VerticalMomentMnm.ToString("F4", CultureInfo.InvariantCulture),
                seg.LateralMomentMnm.ToString("F4", CultureInfo.InvariantCulture),
                seg.AxialStressMpa.ToString("F4", CultureInfo.InvariantCulture),
                seg.ShearStressMpa.ToString("F4", CultureInfo.InvariantCulture),
                seg.VonMisesMpa.ToString("F4", CultureInfo.InvariantCulture),
                seg.FactorOfSafety.ToString("F4", CultureInfo.InvariantCulture),
                seg.VerticalDeflectionM.ToString("F4", CultureInfo.InvariantCulture),
                seg.TorsionalTwistDeg.ToString("F4", CultureInfo.InvariantCulture),
                seg.StressState));
        }

        return new EurocodeExportResponse(
            Format: "csv",
            StandardSuite: suite,
            Filename: "titan-bridge-eurocode-segments.csv",
            ContentType: "text/csv",
            DeterministicDigest: analysis.DeterministicDigest,
            SummaryStatus: analysis.Status,
            Payload: sb.ToString()
        );
    }

    private static string ClassifyState(double fos, double twistDeg)
    {
        if (fos < 1.25 || twistDeg >= 8.0) return "CRITICAL";
        if (fos < 1.65 || twistDeg >= 3.5) return "WARNING";
        return "SAFE";
    }

    public static string ComputeDeterministicDigest(
        double hTotal,
        double f1,
        double ft,
        double fs,
        double uCritEff,
        double activeTwist,
        double maxVonMises,
        double minFoS,
        int segmentCount)
    {
        string canonical = string.Create(
            CultureInfo.InvariantCulture,
            $"H={hTotal:F4}|f1={f1:F4}|ft={ft:F4}|fs={fs:F4}|Uc={uCritEff:F4}|th={activeTwist:F4}|vm={maxVonMises:F4}|fos={minFoS:F4}|n={segmentCount}");
        byte[] hash = SHA256.HashData(Encoding.UTF8.GetBytes(canonical));
        return Convert.ToHexString(hash).ToLowerInvariant();
    }

    private static double Round4(double value) => Math.Round(value, 4, MidpointRounding.AwayFromZero);
}
