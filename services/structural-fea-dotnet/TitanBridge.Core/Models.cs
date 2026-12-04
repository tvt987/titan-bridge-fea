namespace TitanBridge.Core;

public sealed record HealthResponse(
    string Status,
    string Service,
    string Version,
    string Runtime,
    string EnginePrecision
);

public sealed record BridgeAnalysisRequest
{
    public double MainSpanM { get; init; } = 1400.0;
    public double CableSagM { get; init; } = 140.0;
    public double DeckWidthM { get; init; } = 24.0;
    public double DeckDepthM { get; init; } = 3.2;
    public double DeadLoadKnPerM { get; init; } = 210.0;
    public int TruckConvoyCount { get; init; } = 16;
    public double TruckMassTons { get; init; } = 44.0;
    public double WindSpeedMs { get; init; } = 44.0;
    public bool TmdEnabled { get; init; } = false;
    public double TmdMassRatio { get; init; } = 0.025;
    public double SteelYieldMpa { get; init; } = 355.0;
    public int SegmentCount { get; init; } = 28;
}

public sealed record SegmentResult(
    int Index,
    double PositionM,
    double NormalizedPosition,
    double CableElevationM,
    double HangerLengthM,
    double HangerPairLoadKn,
    double SingleHangerTensionKn,
    double VerticalMomentMnm,
    double LateralMomentMnm,
    double ShearForceKn,
    double AxialStressMpa,
    double ShearStressMpa,
    double VonMisesMpa,
    double FactorOfSafety,
    double VerticalDeflectionM,
    double TorsionalTwistDeg,
    string StressState
);

public sealed record ComplianceCheck(
    string Code,
    string Standard,
    string Name,
    double MeasuredValue,
    double LimitValue,
    string Unit,
    string Status
);

public sealed record BridgeAnalysisResponse(
    string Status,
    double HorizontalCableTensionKn,
    double MaxCableTensionPerCableKn,
    double TowerAxialCompressionKn,
    double SaddleSlopeDeg,
    double VerticalBendingFreqHz,
    double TorsionalFlutterFreqHz,
    double StrouhalVortexFreqHz,
    double VortexLockInVelocityMs,
    double CriticalFlutterVelocityMs,
    double EffectiveFlutterVelocityMs,
    double UncontrolledTwistDeg,
    double ActiveTwistDeg,
    double TmdAttenuationPct,
    double MaxVonMisesMpa,
    double MinFactorOfSafety,
    double MaxVerticalDeflectionM,
    double TotalHangerLoadKn,
    double PeakSingleHangerKn,
    double TmdTunedFreqHz,
    double TmdOptimalDampingRatio,
    double TmdActiveMassTons,
    string DeterministicDigest,
    IReadOnlyList<SegmentResult> Segments,
    IReadOnlyList<ComplianceCheck> ComplianceChecks
);

public sealed record FlutterSweepRequest
{
    public BridgeAnalysisRequest Bridge { get; init; } = new();
    public double MaxWindMs { get; init; } = 68.0;
    public double StepMs { get; init; } = 2.0;
}

public sealed record FlutterSweepPoint(
    double WindSpeedMs,
    double StrouhalFreqHz,
    double UncontrolledTwistDeg,
    double TmdTwistDeg,
    double UncontrolledVonMisesMpa,
    double TmdVonMisesMpa,
    bool VortexLockIn
);

public sealed record FlutterSweepResponse(
    double VerticalBendingFreqHz,
    double TorsionalFlutterFreqHz,
    double CriticalFlutterVelocityMs,
    double TmdCriticalFlutterVelocityMs,
    double VortexLockInVelocityMs,
    double NominalAttenuationPct,
    IReadOnlyList<FlutterSweepPoint> Points
);

public sealed record DamperPreset(
    string Id,
    string Name,
    double MassRatio,
    double TunedFreqHz,
    double OptimalDampingRatio,
    double ActiveMassTons,
    double AttenuationPct,
    double ResultingTwistDeg,
    double ResultingMinFoS
);

public sealed record DamperCatalogResponse(
    double BaseTorsionalFreqHz,
    double UncontrolledTwistDeg,
    IReadOnlyList<DamperPreset> Presets
);

public sealed record EurocodeExportRequest
{
    public string Format { get; init; } = "json";
    public BridgeAnalysisRequest Bridge { get; init; } = new();
}

public sealed record EurocodeExportResponse(
    string Format,
    string StandardSuite,
    string Filename,
    string ContentType,
    string DeterministicDigest,
    string SummaryStatus,
    string Payload
);

public sealed record ErrorResponse(
    string Error,
    IReadOnlyList<string> Details
);
