using TitanBridge.Core;

namespace TitanBridge.Tests;

public sealed class FlutterAndTmdTests
{
    [Fact]
    public void NominalTmd_AttenuatesPeakTorsionalDeflectionByExactly68Percent()
    {
        var unc = StructuralFeaEngine.Analyze(new BridgeAnalysisRequest { WindSpeedMs = 44.0, TmdEnabled = false, TmdMassRatio = 0.025 });
        var tmd = StructuralFeaEngine.Analyze(new BridgeAnalysisRequest { WindSpeedMs = 44.0, TmdEnabled = true, TmdMassRatio = 0.025 });

        Assert.Equal(0.0, unc.TmdAttenuationPct);
        Assert.Equal(68.0, tmd.TmdAttenuationPct);
        double ratio = tmd.ActiveTwistDeg / unc.UncontrolledTwistDeg;
        Assert.InRange(Math.Abs(ratio - 0.32), 0.0, 0.001);
    }

    [Fact]
    public void TmdEngagement_RescuesBridgeFromCriticalToSafeInHurricane44Ms()
    {
        var unc = StructuralFeaEngine.Analyze(new BridgeAnalysisRequest { WindSpeedMs = 44.0, TmdEnabled = false });
        var tmd = StructuralFeaEngine.Analyze(new BridgeAnalysisRequest { WindSpeedMs = 44.0, TmdEnabled = true });

        Assert.Equal("CRITICAL", unc.Status);
        Assert.Equal("SAFE", tmd.Status);
        Assert.True(tmd.MinFactorOfSafety > 1.75);
        Assert.True(tmd.MaxVonMisesMpa < unc.MaxVonMisesMpa * 0.72);
    }

    [Fact]
    public void DenHartogOptimalTmdParameters_MatchAnalyticalFormulas()
    {
        double mu = 0.025;
        var res = StructuralFeaEngine.Analyze(new BridgeAnalysisRequest { TmdEnabled = true, TmdMassRatio = mu });
        double expectedTunedFreq = res.TorsionalFlutterFreqHz / (1.0 + mu);
        double expectedDamping = Math.Sqrt((3.0 * mu) / (8.0 * Math.Pow(1.0 + mu, 3.0)));
        Assert.InRange(Math.Abs(res.TmdTunedFreqHz - expectedTunedFreq), 0.0, 0.0005);
        Assert.InRange(Math.Abs(res.TmdOptimalDampingRatio - expectedDamping), 0.0, 0.0005);
        Assert.True(res.TmdActiveMassTons > 500.0);
    }

    [Fact]
    public void TmdRaisesEffectiveCriticalFlutterVelocityBy24PercentAtNominalMu()
    {
        var unc = StructuralFeaEngine.Analyze(new BridgeAnalysisRequest { TmdEnabled = false, TmdMassRatio = 0.025 });
        var tmd = StructuralFeaEngine.Analyze(new BridgeAnalysisRequest { TmdEnabled = true, TmdMassRatio = 0.025 });

        Assert.Equal(unc.CriticalFlutterVelocityMs, unc.EffectiveFlutterVelocityMs);
        Assert.InRange(Math.Abs(tmd.EffectiveFlutterVelocityMs / unc.CriticalFlutterVelocityMs - 1.24), 0.0, 0.002);
    }

    [Theory]
    [InlineData(0.010)]
    [InlineData(0.020)]
    [InlineData(0.025)]
    [InlineData(0.040)]
    [InlineData(0.050)]
    public void HigherTmdMassRatio_ProducesGreaterOrEqualAttenuation(double mu)
    {
        var low = StructuralFeaEngine.Analyze(new BridgeAnalysisRequest { WindSpeedMs = 44.0, TmdEnabled = true, TmdMassRatio = 0.005 });
        var cur = StructuralFeaEngine.Analyze(new BridgeAnalysisRequest { WindSpeedMs = 44.0, TmdEnabled = true, TmdMassRatio = mu });
        Assert.True(cur.TmdAttenuationPct > low.TmdAttenuationPct);
        Assert.True(cur.ActiveTwistDeg < low.ActiveTwistDeg);
        Assert.True(cur.TmdAttenuationPct <= 82.0);
    }

    [Fact]
    public void VonMisesStressAndFactorOfSafety_FollowExactContinuumFormulaPerSegment()
    {
        var req = new BridgeAnalysisRequest { SteelYieldMpa = 355.0, WindSpeedMs = 36.0 };
        var res = StructuralFeaEngine.Analyze(req);

        foreach (var seg in res.Segments)
        {
            double expectedVm = Math.Sqrt(seg.AxialStressMpa * seg.AxialStressMpa + 3.0 * seg.ShearStressMpa * seg.ShearStressMpa);
            Assert.InRange(Math.Abs(seg.VonMisesMpa - expectedVm), 0.0, 0.05);
            double expectedFos = req.SteelYieldMpa / Math.Max(1.0, seg.VonMisesMpa);
            Assert.InRange(Math.Abs(seg.FactorOfSafety - expectedFos), 0.0, 0.01);
        }
    }

    [Fact]
    public void HigherSteelYieldGrade_IncreasesMinFactorOfSafetyProportionally()
    {
        var s275 = StructuralFeaEngine.Analyze(new BridgeAnalysisRequest { SteelYieldMpa = 275.0, WindSpeedMs = 30.0 });
        var s460 = StructuralFeaEngine.Analyze(new BridgeAnalysisRequest { SteelYieldMpa = 460.0, WindSpeedMs = 30.0 });
        Assert.InRange(Math.Abs(s460.MinFactorOfSafety / s275.MinFactorOfSafety - (460.0 / 275.0)), 0.0, 0.01);
    }

    [Fact]
    public void CalmWindConditions_ProduceSafeStatusAndAllEurocodePass()
    {
        var res = StructuralFeaEngine.Analyze(new BridgeAnalysisRequest { WindSpeedMs = 12.0, TruckConvoyCount = 12, TmdEnabled = false });
        Assert.Equal("SAFE", res.Status);
        Assert.True(res.MinFactorOfSafety > 2.2);
        Assert.Equal(6, res.ComplianceChecks.Count);
        Assert.All(res.ComplianceChecks, c => Assert.Equal("PASS", c.Status));
    }

    [Fact]
    public void ExtremeTyphoon55MsUncontrolled_SaturatesAtCatastrophic28DegFractureRegime()
    {
        var res = StructuralFeaEngine.Analyze(new BridgeAnalysisRequest { WindSpeedMs = 55.0, TmdEnabled = false });
        Assert.Equal("CRITICAL", res.Status);
        Assert.Equal(28.0, res.UncontrolledTwistDeg);
        Assert.True(res.MinFactorOfSafety < 1.0);
        Assert.Contains(res.ComplianceChecks, c => c.Code == "EC3-ULS-VM" && c.Status == "FAIL");
    }

    [Fact]
    public void FlutterSweep_ProducesExpectedPointCountAndStrictTmdDominance()
    {
        var sweep = StructuralFeaEngine.RunFlutterSweep(new FlutterSweepRequest
        {
            Bridge = new BridgeAnalysisRequest { TmdMassRatio = 0.025 },
            MaxWindMs = 68.0,
            StepMs = 2.0
        });

        Assert.Equal(35, sweep.Points.Count);
        Assert.Equal(68.0, sweep.NominalAttenuationPct);
        Assert.True(sweep.TmdCriticalFlutterVelocityMs > sweep.CriticalFlutterVelocityMs);

        foreach (var pt in sweep.Points.Where(p => p.WindSpeedMs > 0))
        {
            Assert.True(pt.TmdTwistDeg < pt.UncontrolledTwistDeg);
            Assert.True(pt.TmdVonMisesMpa <= pt.UncontrolledVonMisesMpa);
        }
    }

    [Fact]
    public void FlutterSweep_DetectsStrouhalVortexLockInBandAroundLockInVelocity()
    {
        var sweep = StructuralFeaEngine.RunFlutterSweep(new FlutterSweepRequest
        {
            Bridge = new BridgeAnalysisRequest(),
            MaxWindMs = 40.0,
            StepMs = 1.0
        });

        Assert.Contains(sweep.Points, p => p.VortexLockIn);
    }

    [Fact]
    public void DamperCatalog_ReturnsFourMonotonicDenHartogPresets()
    {
        var catalog = StructuralFeaEngine.GetDamperCatalog(1400.0, 44.0);
        Assert.Equal(4, catalog.Presets.Count);
        Assert.Contains(catalog.Presets, p => p.Id == "tmd-nominal-25" && Math.Abs(p.AttenuationPct - 68.0) < 0.01);

        for (int i = 1; i < catalog.Presets.Count; i++)
        {
            Assert.True(catalog.Presets[i].MassRatio > catalog.Presets[i - 1].MassRatio);
            Assert.True(catalog.Presets[i].AttenuationPct > catalog.Presets[i - 1].AttenuationPct);
            Assert.True(catalog.Presets[i].ResultingTwistDeg < catalog.Presets[i - 1].ResultingTwistDeg);
        }
    }

    [Fact]
    public void DeterministicDigest_IsIdenticalAcrossRepeatedInvocationsAndChangesOnInputDelta()
    {
        var a = StructuralFeaEngine.Analyze(new BridgeAnalysisRequest { WindSpeedMs = 44.0, TmdEnabled = false });
        var b = StructuralFeaEngine.Analyze(new BridgeAnalysisRequest { WindSpeedMs = 44.0, TmdEnabled = false });
        var c = StructuralFeaEngine.Analyze(new BridgeAnalysisRequest { WindSpeedMs = 44.0, TmdEnabled = true });

        Assert.Equal(64, a.DeterministicDigest.Length);
        Assert.Equal(a.DeterministicDigest, b.DeterministicDigest);
        Assert.NotEqual(a.DeterministicDigest, c.DeterministicDigest);
    }

    [Fact]
    public void GoldenParity_UncontrolledHurricane44Ms_MatchesCanonicalSha256Digest()
    {
        var res = StructuralFeaEngine.Analyze(new BridgeAnalysisRequest { WindSpeedMs = 44.0, TmdEnabled = false });
        Assert.Equal("5688a7f5f2e8500f7ffbe5d5e6cff7fa28f05cb9d3fae86c7faef8fea4c50c29", res.DeterministicDigest);
        Assert.Equal(376132.8, res.HorizontalCableTensionKn);
        Assert.Equal(8.8688, res.ActiveTwistDeg);
        Assert.Equal(281.4363, res.MaxVonMisesMpa);
        Assert.Equal(1.2614, res.MinFactorOfSafety);
    }

    [Fact]
    public void GoldenParity_TmdStabilizedHurricane44Ms_MatchesCanonicalSha256Digest()
    {
        var res = StructuralFeaEngine.Analyze(new BridgeAnalysisRequest { WindSpeedMs = 44.0, TmdEnabled = true });
        Assert.Equal("2e9f8c34ada203b95079f08388d3d120beb7c02609e83360f3cbb2ee03959455", res.DeterministicDigest);
        Assert.Equal(2.838, res.ActiveTwistDeg);
        Assert.Equal(199.5932, res.MaxVonMisesMpa);
        Assert.Equal(1.7786, res.MinFactorOfSafety);
    }

    [Fact]
    public void EurocodeExport_JsonContainsSchemaDigestChecksAndSegments()
    {
        var export = StructuralFeaEngine.ExportEurocodeReport(new EurocodeExportRequest
        {
            Format = "json",
            Bridge = new BridgeAnalysisRequest { WindSpeedMs = 44.0, TmdEnabled = true }
        });

        Assert.Equal("json", export.Format);
        Assert.Equal("application/json", export.ContentType);
        Assert.Contains("titan-bridge-fea/eurocode-report/v3.0", export.Payload);
        Assert.Contains(export.DeterministicDigest, export.Payload);
        Assert.Contains("EC3-ULS-VM", export.Payload);
    }

    [Fact]
    public void EurocodeExport_CsvContainsHeaderAndExactSegmentRows()
    {
        var export = StructuralFeaEngine.ExportEurocodeReport(new EurocodeExportRequest
        {
            Format = "csv",
            Bridge = new BridgeAnalysisRequest { SegmentCount = 24, WindSpeedMs = 32.0 }
        });

        Assert.Equal("csv", export.Format);
        Assert.Equal("text/csv", export.ContentType);
        var lines = export.Payload.Split('\n', StringSplitOptions.RemoveEmptyEntries);
        Assert.Equal(25, lines.Length); // 1 header + 24 segments
        Assert.StartsWith("segment_index,position_m,", lines[0]);
    }

    [Theory]
    [InlineData(500.0, 140.0, 44.0, 28)]
    [InlineData(2500.0, 140.0, 44.0, 28)]
    [InlineData(1400.0, 50.0, 44.0, 28)]
    [InlineData(1400.0, 140.0, 90.0, 28)]
    [InlineData(1400.0, 140.0, 44.0, 8)]
    public void Validation_RejectsOutOfBoundsStructuralParameters(double span, double sag, double wind, int segs)
    {
        var req = new BridgeAnalysisRequest
        {
            MainSpanM = span,
            CableSagM = sag,
            WindSpeedMs = wind,
            SegmentCount = segs
        };
        Assert.NotEmpty(StructuralFeaEngine.ValidateBridgeRequest(req));
        Assert.Throws<ArgumentException>(() => StructuralFeaEngine.Analyze(req));
    }
}
