using TitanBridge.Core;

namespace TitanBridge.Tests;

public sealed class CableAndModalPhysicsTests
{
    [Fact]
    public void ParabolicCableTension_MatchesExactClosedFormEquation()
    {
        var req = new BridgeAnalysisRequest
        {
            MainSpanM = 1400.0,
            CableSagM = 140.0,
            DeadLoadKnPerM = 210.0,
            TruckConvoyCount = 0
        };

        var res = StructuralFeaEngine.Analyze(req);
        double expectedH = 210.0 * 1400.0 * 1400.0 / (8.0 * 140.0);
        Assert.InRange(Math.Abs(res.HorizontalCableTensionKn - expectedH), 0.0, 0.01);
    }

    [Fact]
    public void ParabolicCableTension_IncludesLiveTruckConvoyWeight()
    {
        var empty = StructuralFeaEngine.Analyze(new BridgeAnalysisRequest { TruckConvoyCount = 0 });
        var loaded = StructuralFeaEngine.Analyze(new BridgeAnalysisRequest { TruckConvoyCount = 24, TruckMassTons = 50.0 });
        Assert.True(loaded.HorizontalCableTensionKn > empty.HorizontalCableTensionKn);

        double addedW = (24 * 50.0 * StructuralFeaEngine.GravityMs2) / 1400.0;
        double expectedDeltaH = addedW * 1400.0 * 1400.0 / (8.0 * 140.0);
        Assert.InRange(Math.Abs((loaded.HorizontalCableTensionKn - empty.HorizontalCableTensionKn) - expectedDeltaH), 0.0, 0.05);
    }

    [Theory]
    [InlineData(800.0, 80.0)]
    [InlineData(1200.0, 120.0)]
    [InlineData(1400.0, 140.0)]
    [InlineData(1800.0, 180.0)]
    [InlineData(2000.0, 200.0)]
    public void CableSaddleSlope_AtConstantSagRatioTenPercent_IsConstantAt21Point8Deg(double span, double sag)
    {
        var res = StructuralFeaEngine.Analyze(new BridgeAnalysisRequest { MainSpanM = span, CableSagM = sag });
        double expectedDeg = Math.Atan(0.4) * 180.0 / Math.PI;
        Assert.InRange(Math.Abs(res.SaddleSlopeDeg - expectedDeg), 0.0, 0.01);
    }

    [Fact]
    public void ReducingCableSag_IncreasesHorizontalTensionInversely()
    {
        var deepSag = StructuralFeaEngine.Analyze(new BridgeAnalysisRequest { CableSagM = 180.0 });
        var shallowSag = StructuralFeaEngine.Analyze(new BridgeAnalysisRequest { CableSagM = 90.0 });
        Assert.InRange(Math.Abs(shallowSag.HorizontalCableTensionKn / deepSag.HorizontalCableTensionKn - 2.0), 0.0, 0.001);
    }

    [Fact]
    public void MaxCableTensionPerCable_ExceedsHalfHorizontalTensionBySecantTheta()
    {
        var res = StructuralFeaEngine.Analyze(new BridgeAnalysisRequest());
        double thetaRad = res.SaddleSlopeDeg * Math.PI / 180.0;
        double expected = (res.HorizontalCableTensionKn * 0.5) / Math.Cos(thetaRad);
        Assert.InRange(Math.Abs(res.MaxCableTensionPerCableKn - expected), 0.0, 0.5);
    }

    [Fact]
    public void SuspenderHangerLoads_ConserveTotalVerticalWeightExactly()
    {
        var req = new BridgeAnalysisRequest { DeadLoadKnPerM = 225.0, TruckConvoyCount = 20, TruckMassTons = 45.0, SegmentCount = 32 };
        var res = StructuralFeaEngine.Analyze(req);
        double expectedTotalKn = (req.DeadLoadKnPerM * req.MainSpanM) + (req.TruckConvoyCount * req.TruckMassTons * StructuralFeaEngine.GravityMs2);
        Assert.InRange(Math.Abs(res.TotalHangerLoadKn - expectedTotalKn), 0.0, 0.5);
    }

    [Fact]
    public void SuspenderHangerLengths_FollowSymmetricParabolicProfile()
    {
        var res = StructuralFeaEngine.Analyze(new BridgeAnalysisRequest { SegmentCount = 28 });
        Assert.Equal(28, res.Segments.Count);
        for (int i = 0; i < 14; i++)
        {
            Assert.InRange(Math.Abs(res.Segments[i].HangerLengthM - res.Segments[27 - i].HangerLengthM), 0.0, 0.001);
        }
        // Shortest near mid-span, tallest near towers
        Assert.True(res.Segments[0].HangerLengthM > res.Segments[13].HangerLengthM);
        Assert.True(res.Segments[13].HangerLengthM >= StructuralFeaEngine.SaddleClearanceM);
    }

    [Fact]
    public void TowerAxialCompression_MatchesTotalSpanVerticalLoad()
    {
        var req = new BridgeAnalysisRequest { MainSpanM = 1400.0, DeadLoadKnPerM = 210.0, TruckConvoyCount = 16, TruckMassTons = 44.0 };
        var res = StructuralFeaEngine.Analyze(req);
        double expected = 210.0 * 1400.0 + 16 * 44.0 * 9.81;
        Assert.InRange(Math.Abs(res.TowerAxialCompressionKn - expected), 0.0, 0.5);
    }

    [Fact]
    public void LiveTruckConvoy_ConcentratesHangerLoadNearMidSpan()
    {
        var res = StructuralFeaEngine.Analyze(new BridgeAnalysisRequest { TruckConvoyCount = 40, TruckMassTons = 60.0, SegmentCount = 28 });
        var endSeg = res.Segments[0];
        var midSeg = res.Segments[14];
        Assert.True(midSeg.HangerPairLoadKn > endSeg.HangerPairLoadKn);
    }

    [Fact]
    public void CrosswindEccentricity_IncreasesSingleHangerPeakTensionBeyondHalfPairLoad()
    {
        var calm = StructuralFeaEngine.Analyze(new BridgeAnalysisRequest { WindSpeedMs = 0.0 });
        var storm = StructuralFeaEngine.Analyze(new BridgeAnalysisRequest { WindSpeedMs = 50.0 });
        Assert.InRange(Math.Abs(calm.Segments[14].SingleHangerTensionKn - 0.5 * calm.Segments[14].HangerPairLoadKn), 0.0, 0.01);
        Assert.True(storm.Segments[14].SingleHangerTensionKn > 0.5 * storm.Segments[14].HangerPairLoadKn);
    }

    [Fact]
    public void ModalNaturalFrequencies_AreInRealisticLongSpanSuspensionBand()
    {
        var res = StructuralFeaEngine.Analyze(new BridgeAnalysisRequest());
        Assert.InRange(res.VerticalBendingFreqHz, 0.08, 0.16);
        Assert.InRange(res.TorsionalFlutterFreqHz, 0.18, 0.36);
        Assert.True(res.TorsionalFlutterFreqHz > res.VerticalBendingFreqHz * 1.8);
    }

    [Fact]
    public void LongerSpan_LowersBothVerticalAndTorsionalNaturalFrequencies()
    {
        var shortSpan = StructuralFeaEngine.Analyze(new BridgeAnalysisRequest { MainSpanM = 900.0, CableSagM = 90.0 });
        var longSpan = StructuralFeaEngine.Analyze(new BridgeAnalysisRequest { MainSpanM = 2000.0, CableSagM = 200.0 });
        Assert.True(longSpan.VerticalBendingFreqHz < shortSpan.VerticalBendingFreqHz);
        Assert.True(longSpan.TorsionalFlutterFreqHz < shortSpan.TorsionalFlutterFreqHz);
    }

    [Fact]
    public void DeeperBoxGirder_RaisesTorsionalNaturalFrequency()
    {
        var shallow = StructuralFeaEngine.Analyze(new BridgeAnalysisRequest { DeckDepthM = 2.0 });
        var deep = StructuralFeaEngine.Analyze(new BridgeAnalysisRequest { DeckDepthM = 5.0 });
        Assert.True(deep.TorsionalFlutterFreqHz > shallow.TorsionalFlutterFreqHz);
    }

    [Theory]
    [InlineData(10.0, 3.2)]
    [InlineData(25.0, 3.2)]
    [InlineData(44.0, 3.2)]
    [InlineData(60.0, 4.0)]
    public void StrouhalVortexSheddingFrequency_FollowsExactFormula(double windMs, double depthM)
    {
        var res = StructuralFeaEngine.Analyze(new BridgeAnalysisRequest { WindSpeedMs = windMs, DeckDepthM = depthM });
        double expected = StructuralFeaEngine.StrouhalNumber * windMs / depthM;
        Assert.InRange(Math.Abs(res.StrouhalVortexFreqHz - expected), 0.0, 0.0005);
    }

    [Fact]
    public void VortexLockInVelocity_MatchesTorsionalFrequencyOverStrouhal()
    {
        var req = new BridgeAnalysisRequest { DeckDepthM = 3.2 };
        var res = StructuralFeaEngine.Analyze(req);
        double expectedLockIn = res.TorsionalFlutterFreqHz * req.DeckDepthM / StructuralFeaEngine.StrouhalNumber;
        Assert.InRange(Math.Abs(res.VortexLockInVelocityMs - expectedLockIn), 0.0, 0.05);
    }

    [Theory]
    [InlineData(14)]
    [InlineData(28)]
    [InlineData(42)]
    [InlineData(56)]
    public void SegmentCount_MatchesRequestedDiscretizationAndMonotonicPositions(int count)
    {
        var res = StructuralFeaEngine.Analyze(new BridgeAnalysisRequest { SegmentCount = count });
        Assert.Equal(count, res.Segments.Count);
        for (int i = 1; i < count; i++)
        {
            Assert.True(res.Segments[i].PositionM > res.Segments[i - 1].PositionM);
        }
    }
}
