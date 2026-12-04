using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using TitanBridge.Core;

namespace TitanBridge.Tests;

public sealed class GoldenVectorsParityTests : IClassFixture<WebApplicationFactory<Program>>
{
    private static readonly JsonSerializerOptions JsonOpts = new()
    {
        PropertyNameCaseInsensitive = true
    };

    private readonly HttpClient _client;

    public GoldenVectorsParityTests(WebApplicationFactory<Program> factory)
    {
        _client = factory.CreateClient();
    }

    private static string ResolveGoldenVectorsPath()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null)
        {
            string candidate = Path.Combine(dir.FullName, "tests", "golden_vectors.json");
            if (File.Exists(candidate))
            {
                return candidate;
            }
            dir = dir.Parent;
        }
        throw new FileNotFoundException("Could not locate shared tests/golden_vectors.json from test runtime directory.");
    }

    private sealed record GoldenFixtureFile(string Schema, IReadOnlyList<GoldenCase> Cases);

    private sealed record GoldenCase(string Id, BridgeAnalysisRequest Input, GoldenExpected Expected);

    private sealed record GoldenExpected(
        string Status,
        string DeterministicDigest,
        double HorizontalCableTensionKn,
        double VerticalBendingFreqHz,
        double TorsionalFlutterFreqHz,
        IReadOnlyList<double> ModalFrequenciesHz,
        double ActiveTwistDeg,
        double MaxVonMisesMpa,
        double MinFactorOfSafety,
        double MaxVerticalDeflectionM,
        double PeakCableUtilizationPct,
        double SeismicBaseShearKn,
        double SeismicBearingDemandMm,
        double CfrpStressReductionPct,
        double RetrofitVonMisesDeltaPct,
        double TransientPeakDeflectionM,
        double TransientPeakTwistDeg,
        double RecommendedPretensionFactor,
        double OptimizedMinFoS
    );

    public static IEnumerable<object[]> GoldenCaseIds()
    {
        string json = File.ReadAllText(ResolveGoldenVectorsPath());
        var parsed = JsonSerializer.Deserialize<GoldenFixtureFile>(json, JsonOpts)!;
        foreach (var c in parsed.Cases)
        {
            yield return new object[] { c.Id };
        }
    }

    [Theory]
    [MemberData(nameof(GoldenCaseIds))]
    public void GoldenVector_MatchesBitForBitBetweenDotNetAndTypeScript(string caseId)
    {
        string json = File.ReadAllText(ResolveGoldenVectorsPath());
        var parsed = JsonSerializer.Deserialize<GoldenFixtureFile>(json, JsonOpts)!;
        var gc = parsed.Cases.Single(c => c.Id == caseId);

        var res = StructuralFeaEngine.Analyze(gc.Input);
        Assert.Equal(gc.Expected.Status, res.Status);
        Assert.Equal(gc.Expected.DeterministicDigest, res.DeterministicDigest);
        Assert.InRange(Math.Abs(res.HorizontalCableTensionKn - gc.Expected.HorizontalCableTensionKn), 0.0, 0.005);
        Assert.InRange(Math.Abs(res.VerticalBendingFreqHz - gc.Expected.VerticalBendingFreqHz), 0.0, 0.0005);
        Assert.InRange(Math.Abs(res.TorsionalFlutterFreqHz - gc.Expected.TorsionalFlutterFreqHz), 0.0, 0.0005);
        Assert.Equal(4, res.ModalFrequenciesHz.Count);
        for (int i = 0; i < 4; i++)
        {
            Assert.InRange(Math.Abs(res.ModalFrequenciesHz[i] - gc.Expected.ModalFrequenciesHz[i]), 0.0, 0.0005);
        }
        Assert.InRange(Math.Abs(res.ActiveTwistDeg - gc.Expected.ActiveTwistDeg), 0.0, 0.002);
        Assert.InRange(Math.Abs(res.MaxVonMisesMpa - gc.Expected.MaxVonMisesMpa), 0.0, 0.005);
        Assert.InRange(Math.Abs(res.MinFactorOfSafety - gc.Expected.MinFactorOfSafety), 0.0, 0.002);
        Assert.InRange(Math.Abs(res.MaxVerticalDeflectionM - gc.Expected.MaxVerticalDeflectionM), 0.0, 0.002);
        Assert.InRange(Math.Abs(res.PeakCableUtilizationPct - gc.Expected.PeakCableUtilizationPct), 0.0, 0.005);
        Assert.InRange(Math.Abs(res.SeismicBaseShearKn - gc.Expected.SeismicBaseShearKn), 0.0, 0.05);
        Assert.InRange(Math.Abs(res.SeismicBearingDemandMm - gc.Expected.SeismicBearingDemandMm), 0.0, 0.005);
        Assert.InRange(Math.Abs(res.CfrpStressReductionPct - gc.Expected.CfrpStressReductionPct), 0.0, 0.005);
        Assert.InRange(Math.Abs(res.RetrofitComparison.VonMisesDeltaPct - gc.Expected.RetrofitVonMisesDeltaPct), 0.0, 0.005);

        var th = StructuralFeaEngine.RunTransientHistory(new TransientHistoryRequest { Bridge = gc.Input, DurationSec = 60.0, SampleCount = 121 });
        Assert.Equal(121, th.Samples.Count);
        Assert.Equal(32, th.Spectrum.Count);
        Assert.InRange(Math.Abs(th.PeakTransientDeflectionM - gc.Expected.TransientPeakDeflectionM), 0.0, 0.005);
        Assert.InRange(Math.Abs(th.PeakTransientTwistDeg - gc.Expected.TransientPeakTwistDeg), 0.0, 0.005);

        var opt = StructuralFeaEngine.OptimizeCablePretension(new PretensionOptimizationRequest { Bridge = gc.Input, TargetMinFoS = 1.50 });
        Assert.InRange(Math.Abs(opt.RecommendedPretensionFactor - gc.Expected.RecommendedPretensionFactor), 0.0, 0.0005);
        Assert.InRange(Math.Abs(opt.OptimizedMinFoS - gc.Expected.OptimizedMinFoS), 0.0, 0.005);
    }

    [Fact]
    public async Task TransientHistoryEndpoint_Returns121SamplesAnd32ModalBins()
    {
        var resp = await _client.PostAsJsonAsync("/api/v1/transient-history", new TransientHistoryRequest
        {
            Bridge = new BridgeAnalysisRequest { WindSpeedMs = 44.0, SeismicPgaG = 0.45 },
            DurationSec = 60.0,
            SampleCount = 121
        });
        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);

        var body = await resp.Content.ReadFromJsonAsync<TransientHistoryResponse>(JsonOpts);
        Assert.NotNull(body);
        Assert.Equal(121, body.Samples.Count);
        Assert.Equal(32, body.Spectrum.Count);
        Assert.Equal(4, body.ModalFrequenciesHz.Count);
        Assert.True(body.PeakTransientDeflectionM > 1.0);
    }

    [Fact]
    public async Task OptimizePretensionEndpoint_RecommendsSafeEurocodeConfiguration()
    {
        var resp = await _client.PostAsJsonAsync("/api/v1/optimize-pretension", new PretensionOptimizationRequest
        {
            Bridge = new BridgeAnalysisRequest { WindSpeedMs = 44.0, TmdEnabled = false, SnappedCableIndices = new[] { 12 } },
            TargetMinFoS = 1.50
        });
        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);

        var body = await resp.Content.ReadFromJsonAsync<PretensionOptimizationResponse>(JsonOpts);
        Assert.NotNull(body);
        Assert.Equal(10, body.Candidates.Count);
        Assert.True(body.OptimizedMinFoS > body.BaselineMinFoS);
        Assert.True(body.RecommendedTmdEnabled);
        Assert.True(body.RecommendedCfrpRetrofit);
    }

    [Fact]
    public void StayCableSnap_AppliesDynamicAmplificationFactorToAdjacentCables()
    {
        var intact = StructuralFeaEngine.Analyze(new BridgeAnalysisRequest { WindSpeedMs = 24.0 });
        var snapped = StructuralFeaEngine.Analyze(new BridgeAnalysisRequest { WindSpeedMs = 24.0, SnappedCableIndices = new[] { 12 } });

        Assert.Equal(24, snapped.StayCables.Count);
        Assert.True(snapped.StayCables[11].Snapped);
        Assert.Equal(0.0, snapped.StayCables[11].TensionKn);
        Assert.True(snapped.StayCables[10].TensionKn > intact.StayCables[10].TensionKn * 1.45);
        Assert.True(snapped.StayCables[12].TensionKn > intact.StayCables[12].TensionKn * 1.45);
    }
}
