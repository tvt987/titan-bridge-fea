using System.Text.Json;
using TitanBridge.Core;

var builder = WebApplication.CreateBuilder(args);

builder.Services.ConfigureHttpJsonOptions(options =>
{
    options.SerializerOptions.PropertyNamingPolicy = JsonNamingPolicy.CamelCase;
    options.SerializerOptions.WriteIndented = false;
});

builder.Services.AddCors(options =>
{
    options.AddDefaultPolicy(policy =>
        policy.AllowAnyOrigin()
              .AllowAnyHeader()
              .AllowAnyMethod());
});

var app = builder.Build();
app.UseCors();

app.MapGet("/api/v1/health", () =>
    Results.Ok(new HealthResponse(
        Status: "healthy",
        Service: "titan-bridge-fea",
        Version: "3.0.0",
        Runtime: ".NET 10",
        EnginePrecision: "IEEE-754-float64"
    )));

app.MapPost("/api/v1/analyze-bridge", (BridgeAnalysisRequest? request) =>
{
    var req = request ?? new BridgeAnalysisRequest();
    var errors = StructuralFeaEngine.ValidateBridgeRequest(req);
    if (errors.Count > 0)
    {
        return Results.BadRequest(new ErrorResponse("Invalid structural FEA parameters.", errors));
    }

    return Results.Ok(StructuralFeaEngine.Analyze(req));
});

app.MapPost("/api/v1/flutter-sweep", (FlutterSweepRequest? request) =>
{
    var req = request ?? new FlutterSweepRequest();
    var errors = StructuralFeaEngine.ValidateFlutterSweepRequest(req);
    if (errors.Count > 0)
    {
        return Results.BadRequest(new ErrorResponse("Invalid flutter sweep parameters.", errors));
    }

    return Results.Ok(StructuralFeaEngine.RunFlutterSweep(req));
});

app.MapPost("/api/v1/transient-history", (TransientHistoryRequest? request) =>
{
    var req = request ?? new TransientHistoryRequest();
    var errors = StructuralFeaEngine.ValidateBridgeRequest(req.Bridge);
    if (errors.Count > 0)
    {
        return Results.BadRequest(new ErrorResponse("Invalid transient history parameters.", errors));
    }

    return Results.Ok(StructuralFeaEngine.RunTransientHistory(req));
});

app.MapPost("/api/v1/optimize-pretension", (PretensionOptimizationRequest? request) =>
{
    var req = request ?? new PretensionOptimizationRequest();
    var errors = StructuralFeaEngine.ValidateBridgeRequest(req.Bridge);
    if (errors.Count > 0)
    {
        return Results.BadRequest(new ErrorResponse("Invalid pre-tension optimization parameters.", errors));
    }

    return Results.Ok(StructuralFeaEngine.OptimizeCablePretension(req));
});

app.MapGet("/api/v1/dampers", (double? mainSpanM, double? windSpeedMs) =>
{
    double span = mainSpanM ?? 1400.0;
    double wind = windSpeedMs ?? 44.0;
    if (span < 600.0 || span > 2200.0 || wind < 0.0 || wind > 75.0)
    {
        return Results.BadRequest(new ErrorResponse(
            "Invalid damper query parameters.",
            new[] { "mainSpanM must be within [600, 2200] and windSpeedMs within [0, 75]." }));
    }

    return Results.Ok(StructuralFeaEngine.GetDamperCatalog(span, wind));
});

app.MapPost("/api/v1/export-eurocode", (EurocodeExportRequest? request) =>
{
    var req = request ?? new EurocodeExportRequest();
    var errors = new List<string>(StructuralFeaEngine.ValidateBridgeRequest(req.Bridge));
    var fmt = (req.Format ?? "json").Trim().ToLowerInvariant();
    if (fmt is not ("json" or "csv"))
    {
        errors.Add("format must be either 'json' or 'csv'.");
    }

    if (errors.Count > 0)
    {
        return Results.BadRequest(new ErrorResponse("Invalid Eurocode export request.", errors));
    }

    return Results.Ok(StructuralFeaEngine.ExportEurocodeReport(req));
});

app.Run();

public partial class Program;
