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

    // Wave 11 Multi-Hazard, Stay-Cable & Retrofit Extensions (backward-compatible defaults)
    public IReadOnlyList<int> SnappedCableIndices { get; init; } = Array.Empty<int>();
    public double PointLoadMassTons { get; init; } = 0.0;
    public double PointLoadPositionRatio { get; init; } = 0.50;
    public double SeismicPgaG { get; init; } = 0.0;
    public bool CfrpRetrofit { get; init; } = false;
    public double CablePretensionFactor { get; init; } = 1.0;
}

public sealed record StayCableResult(
    int Index,
    string Code,
    string Pylon,
    double SpanPositionRatio,
    double LengthM,
    double InclinationDeg,
    double TensionKn,
    double AxialStressMpa,
    double UtilizationPct,
    bool Snapped,
    string State
);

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

public sealed record RetrofitDiffSummary(
    double BaselineMaxVonMisesMpa,
    double RetrofittedMaxVonMisesMpa,
    double VonMisesDeltaPct,
    double BaselineTwistDeg,
    double RetrofittedTwistDeg,
    double TwistDeltaPct,
    double BaselineDeflectionM,
    double RetrofittedDeflectionM,
    double DeflectionDeltaPct,
    double BaselineMinFoS,
    double RetrofittedMinFoS,
    double BaselineCriticalFlutterMs,
    double RetrofittedCriticalFlutterMs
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
    IReadOnlyList<ComplianceCheck> ComplianceChecks,
    IReadOnlyList<double> ModalFrequenciesHz,
    IReadOnlyList<StayCableResult> StayCables,
    double PeakCableUtilizationPct,
    double SeismicBaseShearKn,
    double SeismicBearingDemandMm,
    double CfrpStressReductionPct,
    RetrofitDiffSummary RetrofitComparison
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

public sealed record TransientHistoryRequest
{
    public BridgeAnalysisRequest Bridge { get; init; } = new();
    public double DurationSec { get; init; } = 60.0;
    public int SampleCount { get; init; } = 121;
}

public sealed record TransientSample(
    double TimeSec,
    double MidspanDeflectionM,
    double TorsionalTwistDeg,
    double PeakCableTensionMn,
    double SeismicGroundAccelG,
    double ConvoyCentroidRatio
);

public sealed record ModalSpectrumBin(
    double FrequencyHz,
    double UncontrolledPsd,
    double ActivePsd,
    string ModeLabel
);

public sealed record TransientHistoryResponse(
    double DurationSec,
    IReadOnlyList<double> ModalFrequenciesHz,
    double PeakTransientDeflectionM,
    double PeakTransientTwistDeg,
    IReadOnlyList<TransientSample> Samples,
    IReadOnlyList<ModalSpectrumBin> Spectrum
);

public sealed record PretensionCandidate(
    double CablePretensionFactor,
    double MinFactorOfSafety,
    double MaxVonMisesMpa,
    double PeakCableUtilizationPct,
    double CompositeReserveScore,
    bool EurocodeCompliant
);

public sealed record PretensionOptimizationRequest
{
    public BridgeAnalysisRequest Bridge { get; init; } = new();
    public double TargetMinFoS { get; init; } = 1.50;
}

public sealed record PretensionOptimizationResponse(
    double RecommendedPretensionFactor,
    bool RecommendedTmdEnabled,
    double RecommendedTmdMassRatio,
    bool RecommendedCfrpRetrofit,
    double BaselineMinFoS,
    double OptimizedMinFoS,
    double BaselineMaxVonMisesMpa,
    double OptimizedMaxVonMisesMpa,
    double PeakCableUtilizationPct,
    IReadOnlyList<PretensionCandidate> Candidates
);

public sealed record ErrorResponse(
    string Error,
    IReadOnlyList<string> Details
);
