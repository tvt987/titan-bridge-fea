using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using TitanBridge.Core;

namespace TitanBridge.Tests;

public sealed class ApiIntegrationTests : IClassFixture<WebApplicationFactory<Program>>
{
    private static readonly JsonSerializerOptions JsonOpts = new()
    {
        PropertyNameCaseInsensitive = true
    };

    private readonly HttpClient _client;

    public ApiIntegrationTests(WebApplicationFactory<Program> factory)
    {
        _client = factory.CreateClient();
    }

    [Fact]
    public async Task HealthEndpoint_ReturnsOkWithNet10Metadata()
    {
        var response = await _client.GetAsync("/api/v1/health");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var body = await response.Content.ReadFromJsonAsync<HealthResponse>(JsonOpts);
        Assert.NotNull(body);
        Assert.Equal("healthy", body.Status);
        Assert.Equal("titan-bridge-fea", body.Service);
        Assert.Equal("3.0.0", body.Version);
        Assert.Equal(".NET 10", body.Runtime);
    }

    [Fact]
    public async Task AnalyzeBridgeEndpoint_DefaultHurricaneUncontrolled_ReturnsCriticalAnd28Segments()
    {
        var response = await _client.PostAsJsonAsync("/api/v1/analyze-bridge", new BridgeAnalysisRequest());
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var data = await response.Content.ReadFromJsonAsync<BridgeAnalysisResponse>(JsonOpts);
        Assert.NotNull(data);
        Assert.Equal("CRITICAL", data.Status);
        Assert.Equal(28, data.Segments.Count);
        Assert.Equal(6, data.ComplianceChecks.Count);
        Assert.True(data.HorizontalCableTensionKn > 350_000.0);
    }

    [Fact]
    public async Task AnalyzeBridgeEndpoint_TmdEnabled_Returns68PercentAttenuationAndSafeStatus()
    {
        var response = await _client.PostAsJsonAsync("/api/v1/analyze-bridge", new BridgeAnalysisRequest
        {
            WindSpeedMs = 44.0,
            TmdEnabled = true,
            TmdMassRatio = 0.025
        });
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var data = await response.Content.ReadFromJsonAsync<BridgeAnalysisResponse>(JsonOpts);
        Assert.NotNull(data);
        Assert.Equal("SAFE", data.Status);
        Assert.Equal(68.0, data.TmdAttenuationPct);
        Assert.True(data.ActiveTwistDeg < 3.5);
    }

    [Theory]
    [InlineData(200.0, 140.0, 44.0)]
    [InlineData(1400.0, 300.0, 44.0)]
    [InlineData(1400.0, 140.0, -5.0)]
    [InlineData(1400.0, 140.0, 120.0)]
    public async Task AnalyzeBridgeEndpoint_InvalidInputs_Returns400WithErrorDetails(double span, double sag, double wind)
    {
        var response = await _client.PostAsJsonAsync("/api/v1/analyze-bridge", new BridgeAnalysisRequest
        {
            MainSpanM = span,
            CableSagM = sag,
            WindSpeedMs = wind
        });
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);

        var err = await response.Content.ReadFromJsonAsync<ErrorResponse>(JsonOpts);
        Assert.NotNull(err);
        Assert.NotEmpty(err.Details);
    }

    [Fact]
    public async Task FlutterSweepEndpoint_ReturnsFullVelocityCurve()
    {
        var response = await _client.PostAsJsonAsync("/api/v1/flutter-sweep", new FlutterSweepRequest
        {
            Bridge = new BridgeAnalysisRequest(),
            MaxWindMs = 64.0,
            StepMs = 4.0
        });
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var sweep = await response.Content.ReadFromJsonAsync<FlutterSweepResponse>(JsonOpts);
        Assert.NotNull(sweep);
        Assert.Equal(17, sweep.Points.Count);
        Assert.Equal(68.0, sweep.NominalAttenuationPct);
    }

    [Fact]
    public async Task FlutterSweepEndpoint_InvalidStep_Returns400()
    {
        var response = await _client.PostAsJsonAsync("/api/v1/flutter-sweep", new FlutterSweepRequest
        {
            MaxWindMs = 60.0,
            StepMs = 0.2
        });
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task DampersEndpoint_DefaultQuery_ReturnsFourPresets()
    {
        var response = await _client.GetAsync("/api/v1/dampers");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var catalog = await response.Content.ReadFromJsonAsync<DamperCatalogResponse>(JsonOpts);
        Assert.NotNull(catalog);
        Assert.Equal(4, catalog.Presets.Count);
        Assert.True(catalog.BaseTorsionalFreqHz > 0.2);
    }

    [Fact]
    public async Task DampersEndpoint_CustomSpanAndWind_RecomputesPresetsAccurately()
    {
        var response = await _client.GetAsync("/api/v1/dampers?mainSpanM=1800&windSpeedMs=36");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var catalog = await response.Content.ReadFromJsonAsync<DamperCatalogResponse>(JsonOpts);
        Assert.NotNull(catalog);
        Assert.True(catalog.BaseTorsionalFreqHz < 0.22);
    }

    [Fact]
    public async Task DampersEndpoint_OutOfRangeQuery_Returns400()
    {
        var response = await _client.GetAsync("/api/v1/dampers?mainSpanM=9999&windSpeedMs=44");
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task ExportEurocodeEndpoint_JsonFormat_MatchesAnalyzeDigest()
    {
        var bridge = new BridgeAnalysisRequest { WindSpeedMs = 44.0, TmdEnabled = true };
        var analyzeRes = await _client.PostAsJsonAsync("/api/v1/analyze-bridge", bridge);
        var analysis = await analyzeRes.Content.ReadFromJsonAsync<BridgeAnalysisResponse>(JsonOpts);

        var exportRes = await _client.PostAsJsonAsync("/api/v1/export-eurocode", new EurocodeExportRequest
        {
            Format = "json",
            Bridge = bridge
        });
        Assert.Equal(HttpStatusCode.OK, exportRes.StatusCode);
        var export = await exportRes.Content.ReadFromJsonAsync<EurocodeExportResponse>(JsonOpts);

        Assert.NotNull(analysis);
        Assert.NotNull(export);
        Assert.Equal(analysis.DeterministicDigest, export.DeterministicDigest);
        Assert.Equal("SAFE", export.SummaryStatus);
        using var doc = JsonDocument.Parse(export.Payload);
        Assert.Equal("titan-bridge-fea/eurocode-report/v3.0", doc.RootElement.GetProperty("schema").GetString());
    }

    [Fact]
    public async Task ExportEurocodeEndpoint_CsvFormat_ReturnsValidTable()
    {
        var exportRes = await _client.PostAsJsonAsync("/api/v1/export-eurocode", new EurocodeExportRequest
        {
            Format = "csv",
            Bridge = new BridgeAnalysisRequest { SegmentCount = 20 }
        });
        Assert.Equal(HttpStatusCode.OK, exportRes.StatusCode);
        var export = await exportRes.Content.ReadFromJsonAsync<EurocodeExportResponse>(JsonOpts);

        Assert.NotNull(export);
        Assert.Equal("text/csv", export.ContentType);
        Assert.EndsWith(".csv", export.Filename);
        var lines = export.Payload.Split('\n', StringSplitOptions.RemoveEmptyEntries);
        Assert.Equal(21, lines.Length);
    }

    [Fact]
    public async Task ExportEurocodeEndpoint_UnsupportedFormat_Returns400()
    {
        var exportRes = await _client.PostAsJsonAsync("/api/v1/export-eurocode", new EurocodeExportRequest
        {
            Format = "xml",
            Bridge = new BridgeAnalysisRequest()
        });
        Assert.Equal(HttpStatusCode.BadRequest, exportRes.StatusCode);
    }

    [Theory]
    [InlineData(0.0, "SAFE")]
    [InlineData(18.0, "SAFE")]
    [InlineData(38.0, "WARNING")]
    [InlineData(44.0, "CRITICAL")]
    [InlineData(55.0, "CRITICAL")]
    public async Task AnalyzeBridgeEndpoint_WindRegimeTransitions_ClassifyCorrectly(double windMs, string expectedStatus)
    {
        var response = await _client.PostAsJsonAsync("/api/v1/analyze-bridge", new BridgeAnalysisRequest
        {
            WindSpeedMs = windMs,
            TmdEnabled = false
        });
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var data = await response.Content.ReadFromJsonAsync<BridgeAnalysisResponse>(JsonOpts);
        Assert.NotNull(data);
        Assert.Equal(expectedStatus, data.Status);
    }
}
