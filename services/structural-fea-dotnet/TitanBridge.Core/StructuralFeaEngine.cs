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

    public static BridgeAnalysisResponse Analyze(BridgeAnalysisRequest req)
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
        double sy = req.SteelYieldMpa;
        int nSeg = req.SegmentCount;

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

        // 3. Thin-walled orthotropic steel box-girder properties
        double massTonsPerM = wTotal / GravityMs2;
        double polarInertiaTonsM = massTonsPerM * (B * B + D * D) / 12.0;

        double flangeWidth = 0.85 * B;
        double iy = 2.0 * (flangeWidth * FlangeThicknessM) * Math.Pow(D * 0.5, 2.0)
                  + 2.0 * (WebThicknessM * Math.Pow(D, 3.0) / 12.0);
        double wy = iy / (D * 0.5);
        double wz = 2.0 * (D * WebThicknessM) * (0.425 * B)
                  + (2.0 * FlangeThicknessM * flangeWidth * flangeWidth) / 6.0;

        double aCell = 0.75 * B * D;
        double jt = (4.0 * aCell * aCell * BoxWallThicknessM) / (2.0 * (0.75 * B + D));
        double wt = 2.0 * aCell * BoxWallThicknessM;

        // 4. Modal natural frequencies (Irvine cable + Euler-Bernoulli vertical, Bredt-Batho torsional)
        double f1 = (IrvineExtensibilityFactor / (2.0 * L)) * Math.Sqrt(
            (hTotal / massTonsPerM)
            + Math.Pow(Math.PI / L, 2.0) * (SteelElasticModulusKpa * iy / massTonsPerM)
        );
        double ft = (1.0 / (2.0 * L)) * Math.Sqrt(
            (hTotal * Math.Pow(B * 0.5, 2.0) + SteelShearModulusKpa * jt) / polarInertiaTonsM
        );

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

        // 7. Normalized convoy envelope ensuring exact sum(F_hanger) = w_total * L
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

        // 8. Segment-by-segment FEA envelope along 0..L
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

            // Bending moments (MN*m) & vertical shear (kN)
            double myKnM = (staticMidMomentDead + staticMidMomentLive * cNorm) * parabShape * 1.40;
            double mzKnM = lateralMidMoment * parabShape;
            double vyKn = 0.015 * wTotal * L * Math.Abs(0.5 - u);

            // Torsional torque & warping stress
            double torsionShape = 0.55 * Math.Abs(Math.Sin(Math.PI * u)) + 0.45 * Math.Abs(Math.Cos(Math.PI * u));
            double tTorsKnM = SteelShearModulusKpa * jt * (Math.PI / L) * activeTwistRad * 0.55 * torsionShape;
            double sigmaWarpMpa = 16.5 * localTwistDeg;

            double axialStressMpa = (myKnM / (wy * 1000.0)) + (mzKnM / (wz * 1000.0)) + sigmaWarpMpa;
            double shearStressMpa = (tTorsKnM / (wt * 1000.0)) + (vyKn / (2.0 * D * WebThicknessM * 1000.0));
            double vonMisesMpa = Math.Sqrt(axialStressMpa * axialStressMpa + 3.0 * shearStressMpa * shearStressMpa);
            double fos = sy / Math.Max(1.0, vonMisesMpa);

            // Vertical elastic + live-load + dynamic heave deflection (m)
            double staticDeflM = ((wLiveEq * L * L) / (8.0 * hTotal)) * 0.65 * sinMode1;
            double aeroHeaveM = 0.065 * activeTwistDeg * sinMode1;
            double vertDeflM = staticDeflM + aeroHeaveM;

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

        // 9. Eurocode (EN 1993-2, EN 1991-1-4) & AASHTO LRFD Compliance Matrix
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
            ComplianceChecks: checks
        );
    }

    public static FlutterSweepResponse RunFlutterSweep(FlutterSweepRequest req)
    {
        var errors = ValidateFlutterSweepRequest(req);
        if (errors.Count > 0)
            throw new ArgumentException(string.Join(" ", errors));

        var baseUncontrolled = Analyze(req.Bridge with { TmdEnabled = false });
        var baseTmd = Analyze(req.Bridge with { TmdEnabled = true });

        var points = new List<FlutterSweepPoint>();
        for (double w = 0.0; w <= req.MaxWindMs + 1e-9; w += req.StepMs)
        {
            double clampedW = Math.Min(75.0, Round4(w));
            var unc = Analyze(req.Bridge with { WindSpeedMs = clampedW, TmdEnabled = false });
            var tmd = Analyze(req.Bridge with { WindSpeedMs = clampedW, TmdEnabled = true });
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

    public static DamperCatalogResponse GetDamperCatalog(double mainSpanM = 1400.0, double windSpeedMs = 44.0)
    {
        var baseReq = new BridgeAnalysisRequest
        {
            MainSpanM = Math.Clamp(mainSpanM, 600.0, 2200.0),
            WindSpeedMs = Math.Clamp(windSpeedMs, 0.0, 75.0),
            TmdEnabled = false
        };
        var unc = Analyze(baseReq);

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
            var res = Analyze(baseReq with { TmdEnabled = true, TmdMassRatio = mu });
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
        const string suite = "EN 1993-2 / EN 1991-1-4 / AASHTO LRFD";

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
                    analysis.MaxVerticalDeflectionM
                },
                complianceChecks = analysis.ComplianceChecks,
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
