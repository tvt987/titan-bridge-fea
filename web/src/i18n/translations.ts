export type Locale = 'en' | 'vi';

export interface TranslationBundle {
  appCode: string;
  sheetMeta: string;
  appTitle: string;
  appSubtitle: string;
  engineBadgeTwin: string;
  engineBadgeLive: string;
  statusLabels: {
    SAFE: string;
    WARNING: string;
    CRITICAL: string;
  };
  lighting: {
    golden: string;
    storm: string;
    daylight: string;
    night: string;
  };
  fieldModes: {
    vonMises: string;
    bendingMoment: string;
    axialCable: string;
    retrofitDiff: string;
    archviz: string;
    cutawayToggle: string;
  };
  tree: {
    title: string;
    collapse: string;
    expand: string;
    clickToolLabel: string;
    toolInspect: string;
    toolSnapCable: string;
    toolDropConvoy: string;
    toolMeasure: string;
    northPylon: string;
    southPylon: string;
    mainSpanDeck: string;
    stayCables: string;
    tmdAssembly: string;
    seismicBearings: string;
    snapAction: string;
    repairAction: string;
    snappedBadge: string;
  };
  viewport: {
    loading3d: string;
    camFjordSpan: string;
    camPylonCrown: string;
    camDeckRoadway: string;
    camBoxCutaway: string;
    camShipChannel: string;
    resetView: string;
    pauseMotion: string;
    resumeMotion: string;
    soundOff: string;
    soundOn: string;
    tourStart: string;
    tourStop: string;
    tourStopTower: string;
    tourStopConvoy: string;
    tourStopFlutter: string;
    tourStopPanorama: string;
    tourNext: string;
    clearRuler: string;
    legendLow: string;
    legendYieldWarn: string;
    legendYieldMax: string;
    hintInspect: string;
    hintSnap: string;
    hintConvoy: string;
    hintMeasure: string;
    webglFallbackTitle: string;
    webglFallbackNote: string;
  };
  livingWorld: {
    barLabel: string;
    autoCycle: string;
    phaseAmbient: string;
    phaseHeavyConvoy: string;
    phaseStormGust: string;
    phaseDroneScan: string;
    descAmbient: string;
    descHeavyConvoy: string;
    descStormGust: string;
    descDroneScan: string;
  };
  kpis: {
    vonMises: string;
    flutterTwist: string;
    deflection: string;
    factorOfSafety: string;
    cableTension: string;
    modalFreqs: string;
  };
  drawer: {
    title: string;
    modStress: string;
    modFaults: string;
    modRetrofit: string;
    modDiagrams: string;
    modOptimizer: string;
    modExport: string;
    cutawayHeading: string;
    cutawayEnable: string;
    cutawayDisable: string;
    cutawayStation: string;
    windRibbons: string;
    geometryHeading: string;
    mainSpan: string;
    cableSag: string;
    deckDepth: string;
    steelGrade: string;
    hazardsHeading: string;
    injectSnapC12: string;
    injectConvoy120t: string;
    injectSeismic045g: string;
    injectTyphoon65ms: string;
    clearAllFaults: string;
    windSpeed: string;
    seismicPga: string;
    pointLoadMass: string;
    pointLoadPos: string;
    truckConvoy: string;
    presetsHeading: string;
    presetService: string;
    presetHurricane: string;
    presetTmdCfrp: string;
    presetSnapConvoy: string;
    presetSeismic: string;
    presetCat5: string;
    retrofitHeading: string;
    tmdToggle: string;
    tmdEngaged: string;
    tmdStandby: string;
    tmdMassRatio: string;
    cfrpToggle: string;
    cfrpActive: string;
    cfrpOff: string;
    abDiffHeading: string;
    abBaseline: string;
    abRetrofitted: string;
    abDelta: string;
    momentShearHeading: string;
    fftHeading: string;
    flutterSweepHeading: string;
    eurocodeHeading: string;
    optimizerHeading: string;
    runOptimizer: string;
    applyOptimal: string;
    pretensionSlider: string;
    exportHeading: string;
    openPrintDossier: string;
    downloadJson: string;
    downloadCsv: string;
    digestLabel: string;
    apiModeLabel: string;
    probeLiveApi: string;
  };
  transient: {
    title: string;
    play: string;
    pause: string;
    deflectionLabel: string;
    twistLabel: string;
    cableLabel: string;
    seismicLabel: string;
  };
  report: {
    title: string;
    subtitle: string;
    printPdf: string;
    close: string;
    summarySection: string;
    complianceSection: string;
    retrofitSection: string;
    cableSection: string;
    segmentSection: string;
  };
  shortcuts: {
    triggerLabel: string;
    title: string;
    closeLabel: string;
    modulesDesc: string;
    spaceDesc: string;
    resetDesc: string;
    cutawayDesc: string;
    langDesc: string;
    helpDesc: string;
  };
  footer: string;
}

export const TRANSLATIONS: Record<Locale, TranslationBundle> = {
  en: {
    appCode: 'TITAN-FJORD-40',
    sheetMeta: 'EN 1993-2 / EN 1991-1-4 / EN 1998-1 / AASHTO LRFD',
    appTitle: 'Titan Bridge FEA',
    appSubtitle: 'Nordic Fjord Cable-Stayed Structural Digital Twin',
    engineBadgeTwin: 'DETERMINISTIC TWIN',
    engineBadgeLive: 'LIVE .NET 10 API',
    statusLabels: {
      SAFE: 'STRUCTURALLY SAFE',
      WARNING: 'YIELD WARNING',
      CRITICAL: 'FRACTURE ALERT',
    },
    lighting: {
      golden: 'Golden 17:15',
      storm: 'Storm',
      daylight: 'Daylight 10:30',
      night: 'Night 20:30',
    },
    fieldModes: {
      vonMises: 'Von Mises',
      bendingMoment: 'Moment M(x)',
      axialCable: 'Cable Axial',
      retrofitDiff: 'A/B Diff',
      archviz: 'ArchViz',
      cutawayToggle: 'Section Cutaway',
    },
    tree: {
      title: 'Structural Tree',
      collapse: 'Collapse tree',
      expand: 'Expand tree',
      clickToolLabel: '3D Click Mode',
      toolInspect: 'Inspect',
      toolSnapCable: 'Snap Cable',
      toolDropConvoy: '120t Convoy',
      toolMeasure: 'Ruler',
      northPylon: 'North Pylon',
      southPylon: 'South Pylon',
      mainSpanDeck: 'Box-Girder Deck',
      stayCables: 'Stay Cables (C1-C24)',
      tmdAssembly: 'Tuned Damper',
      seismicBearings: 'Seismic LRB',
      snapAction: 'Snap',
      repairAction: 'Repair',
      snappedBadge: 'SNAPPED',
    },
    viewport: {
      loading3d: 'Initializing Nordic Fjord 3D WebGL2 Engine...',
      camFjordSpan: 'Fjord Span',
      camPylonCrown: 'Pylon Crown',
      camDeckRoadway: 'Roadway',
      camBoxCutaway: 'Box Cutaway',
      camShipChannel: 'Ship Channel',
      resetView: 'Reset',
      pauseMotion: 'Pause',
      resumeMotion: 'Resume',
      soundOff: 'Sound: OFF',
      soundOn: 'Sound: ON',
      tourStart: 'Tour',
      tourStop: 'Stop Tour',
      tourStopTower: 'Cable-Climbing Inspection Bot',
      tourStopConvoy: 'Heavy Freight Convoy & Under-Deck Gantry',
      tourStopFlutter: 'Fjord Ferry & LiDAR Drone',
      tourStopPanorama: 'Full Suspension Span Panorama',
      tourNext: 'Next Stop',
      clearRuler: 'Clear Ruler',
      legendLow: '0 MPa',
      legendYieldWarn: '80% fy',
      legendYieldMax: 'Yield fy',
      hintInspect: 'Click bridge assemblies to inspect telemetry',
      hintSnap: 'Click any stay cable C1-C24 to snap or repair',
      hintConvoy: 'Click deck span to drop 120t super-heavy convoy',
      hintMeasure: 'Click two points on bridge to measure span distance',
      webglFallbackTitle: 'Nordic Fjord Elevation Fallback',
      webglFallbackNote: 'WebGL2 unavailable; analytical FEA solver remains live.',
    },
    livingWorld: {
      barLabel: 'Live Scenario',
      autoCycle: 'Auto',
      phaseAmbient: 'Cable Bot Patrol',
      phaseHeavyConvoy: 'Heavy Convoy',
      phaseStormGust: 'Storm Gust',
      phaseDroneScan: 'Drone LiDAR Scan',
      descAmbient: 'Cable-climbing inspection bot pulsing ultrasonic rings; electric fjord ferry gliding under span',
      descHeavyConvoy: 'Heavy freight convoy & rail flexing main span while under-deck gantry scans deflection',
      descStormGust: 'Force 12 crosswind streamlines sweeping span; Den Hartog TMD & cable bot stabilizing',
      descDroneScan: 'Autonomous LiDAR drone & cable-climbing bot syncing ultrasonic NDT scan beside pylon',
    },
    kpis: {
      vonMises: 'Peak Von Mises',
      flutterTwist: 'Flutter Twist',
      deflection: 'Midspan Defl',
      factorOfSafety: 'Min Reserve FoS',
      cableTension: 'Cable Tension H',
      modalFreqs: 'Modes f1 / ft',
    },
    drawer: {
      title: 'FEA Solver & Compliance',
      modStress: 'Stress',
      modFaults: 'Faults',
      modRetrofit: 'A/B Diff',
      modDiagrams: 'Diagrams',
      modOptimizer: 'Optimize',
      modExport: 'Export',
      cutawayHeading: 'Box-Girder Section Cutaway',
      cutawayEnable: 'Open Box-Girder Cutaway',
      cutawayDisable: 'Close Cutaway Shell',
      cutawayStation: 'Cutaway Station x/L',
      windRibbons: 'CFD Vortex Ribbons',
      geometryHeading: 'Deck & Span Geometry',
      mainSpan: 'Main Span L',
      cableSag: 'Pylon/Cable Geometry f',
      deckDepth: 'Box-Girder Depth D',
      steelGrade: 'Orthotropic Steel Grade',
      hazardsHeading: 'Direct Hazard & Fault Injector',
      injectSnapC12: 'Snap Cable C12 (DAF 1.65)',
      injectConvoy120t: 'Drop 120t Convoy @ Midspan',
      injectSeismic045g: 'Trigger 0.45g Earthquake',
      injectTyphoon65ms: '65 m/s Vortex Typhoon',
      clearAllFaults: 'Clear All Faults',
      windSpeed: 'Crosswind Velocity U',
      seismicPga: 'Seismic Ground PGA',
      pointLoadMass: 'Heavy Convoy Point Load',
      pointLoadPos: 'Convoy Span Position x/L',
      truckConvoy: 'Live Freight Convoy',
      presetsHeading: 'Multi-Hazard Load Scenarios',
      presetService: 'Nordic Service',
      presetHurricane: '44 m/s Flutter',
      presetTmdCfrp: 'TMD + CFRP Safe',
      presetSnapConvoy: 'C12 Snap + 120t',
      presetSeismic: '0.45g Seismic',
      presetCat5: '65 m/s Cat-5',
      retrofitHeading: 'Active Retrofit Controls',
      tmdToggle: 'Den Hartog Tuned Mass Damper',
      tmdEngaged: 'ENGAGED',
      tmdStandby: 'STANDBY',
      tmdMassRatio: 'TMD Mass Ratio mu',
      cfrpToggle: 'CFRP Carbon Soffit Laminate',
      cfrpActive: 'BONDED',
      cfrpOff: 'UNRETROFITTED',
      abDiffHeading: 'A/B Unretrofitted vs TMD + CFRP Diff',
      abBaseline: 'Baseline',
      abRetrofitted: 'TMD+CFRP',
      abDelta: 'Delta',
      momentShearHeading: 'Bending Moment M(x) & Shear V(x)',
      fftHeading: '4-Mode FFT Modal Spectrum (f1..f4)',
      flutterSweepHeading: 'Wind-Speed Flutter Sweep (0-68 m/s)',
      eurocodeHeading: 'Eurocode 3 / AASHTO LRFD Matrix',
      optimizerHeading: 'Stay Cable Pre-Tension Optimizer',
      runOptimizer: 'Run Reserve-Factor Optimizer',
      applyOptimal: 'Apply Optimal Pre-Tension & Retrofit',
      pretensionSlider: 'Stay Pre-Tension Factor',
      exportHeading: 'Production Engineering Deliverables',
      openPrintDossier: 'A4 Eurocode Inspection Report (PDF)',
      downloadJson: 'Export FEA Mesh & Nodes (.json)',
      downloadCsv: 'Export Segment Stress Table (.csv)',
      digestLabel: 'SHA-256 Parity Digest',
      apiModeLabel: 'Solver Transport',
      probeLiveApi: 'Probe .NET 10 API',
    },
    transient: {
      title: 'Time-History (0-60s)',
      play: 'Play',
      pause: 'Pause',
      deflectionLabel: 'Defl d(t)',
      twistLabel: 'Twist th(t)',
      cableLabel: 'Stay T(t)',
      seismicLabel: 'PGA ag(t)',
    },
    report: {
      title: 'Eurocode Structural Inspection Dossier',
      subtitle: 'Titan Bridge FEA v4.0 — Nordic Fjord Cable-Stayed Crossing',
      printPdf: 'Print / Save A4 PDF',
      close: 'Close',
      summarySection: '1. Structural Equilibrium & Modal Summary',
      complianceSection: '2. Eurocode 3 / EN 1991-1-4 / AASHTO LRFD Compliance',
      retrofitSection: '3. A/B Unretrofitted vs TMD + CFRP Retrofit Delta',
      cableSection: '4. Critical Stay Cable Tension Audit (C1-C24)',
      segmentSection: '5. Box-Girder Segment Von Mises & Moment Envelope',
    },
    shortcuts: {
      triggerLabel: 'Keys',
      title: 'CAE Keyboard Shortcuts',
      closeLabel: 'Close',
      modulesDesc: 'Switch right solver modules',
      spaceDesc: 'Pause / resume 3D & transient playback',
      resetDesc: 'Reset camera to Nordic Fjord span',
      cutawayDesc: 'Toggle 3D box-girder section cutaway',
      langDesc: 'Toggle EN / VI interface',
      helpDesc: 'Open / close keyboard guide',
    },
    footer: 'TITAN BRIDGE FEA v4.0 | .NET 10 + TS IEEE-754 PARITY | ZERO-ERROR STATIC + LIVE TWIN',
  },
  vi: {
    appCode: 'TITAN-FJORD-40',
    sheetMeta: 'EN 1993-2 / EN 1991-1-4 / EN 1998-1 / AASHTO LRFD',
    appTitle: 'Titan Bridge FEA',
    appSubtitle: 'Bản Sao Số Kết Cấu Cầu Dây Văng Vịnh Fjord Bắc Âu',
    engineBadgeTwin: 'TWIN ĐỊNH LƯỢNG',
    engineBadgeLive: 'API .NET 10 TRỰC TIẾP',
    statusLabels: {
      SAFE: 'AN TOÀN KẾT CẤU',
      WARNING: 'CẢNH BÁO CHẢY DẺO',
      CRITICAL: 'NGUY CƠ PHÁ HỦY',
    },
    lighting: {
      golden: 'Hoàng Hôn 17:15',
      storm: 'Bão Tố',
      daylight: 'Ban Ngày 10:30',
      night: 'Đêm 20:30',
    },
    fieldModes: {
      vonMises: 'Von Mises',
      bendingMoment: 'Mô-men M(x)',
      axialCable: 'Lực Cáp',
      retrofitDiff: 'So Sánh A/B',
      archviz: 'Kiến Trúc',
      cutawayToggle: 'Mặt Cắt Dầm Hộp',
    },
    tree: {
      title: 'Cây Kết Cấu 3D',
      collapse: 'Thu gọn cây',
      expand: 'Mở rộng cây',
      clickToolLabel: 'Thao Tác Click 3D',
      toolInspect: 'Kiểm Tra',
      toolSnapCable: 'Đứt Cáp',
      toolDropConvoy: 'Đoàn 120t',
      toolMeasure: 'Đo Khoảng',
      northPylon: 'Tháp Bắc',
      southPylon: 'Tháp Nam',
      mainSpanDeck: 'Dầm Hộp Chính',
      stayCables: 'Cáp Văng (C1-C24)',
      tmdAssembly: 'Giảm Chấn TMD',
      seismicBearings: 'Gối LRB',
      snapAction: 'Cắt Đứt',
      repairAction: 'Khôi Phục',
      snappedBadge: 'ĐÃ ĐỨT',
    },
    viewport: {
      loading3d: 'Đang khởi tạo mô hình 3D WebGL2 Vịnh Fjord...',
      camFjordSpan: 'Toàn Nhịp',
      camPylonCrown: 'Đỉnh Tháp',
      camDeckRoadway: 'Mặt Đường',
      camBoxCutaway: 'Cắt Dầm Hộp',
      camShipChannel: 'Luồng Tàu',
      resetView: 'Đặt Lại',
      pauseMotion: 'Tạm Dừng',
      resumeMotion: 'Tiếp Tục',
      soundOff: 'Âm Thanh: TẮT',
      soundOn: 'Âm Thanh: BẬT',
      tourStart: 'Tour 3D',
      tourStop: 'Dừng Tour',
      tourStopTower: 'Robot Leo Cáp Kiểm Tra NDT',
      tourStopConvoy: 'Đoàn Tải Nặng & Xe Gầm Cầu',
      tourStopFlutter: 'Phà Điện Vịnh Fjord & Drone LiDAR',
      tourStopPanorama: 'Toàn Cảnh Nhịp Cầu Treo Bắc Âu',
      tourNext: 'Điểm Kế',
      clearRuler: 'Xóa Thước',
      legendLow: '0 MPa',
      legendYieldWarn: '80% fy',
      legendYieldMax: 'Giới hạn fy',
      hintInspect: 'Nhấn vào bộ phận cầu để xem thông số ứng suất',
      hintSnap: 'Nhấn vào dây cáp C1-C24 để mô phỏng đứt hoặc nối lại',
      hintConvoy: 'Nhấn lên mặt cầu để thả đoàn siêu trọng 120 tấn',
      hintMeasure: 'Nhấn 2 điểm trên cầu để đo khoảng cách thực',
      webglFallbackTitle: 'Mặt Đứng Cầu Vịnh Fjord Dự Phòng',
      webglFallbackNote: 'WebGL2 không khả dụng; bộ giải FEA vẫn hoạt động chính xác.',
    },
    livingWorld: {
      barLabel: 'Kịch Bản Sống',
      autoCycle: 'Tự Động',
      phaseAmbient: 'Robot Leo Cáp',
      phaseHeavyConvoy: 'Đoàn Tải Nặng',
      phaseStormGust: 'Gió Bão Cấp 12',
      phaseDroneScan: 'Drone Quét LiDAR',
      descAmbient: 'Robot leo cáp chính phát xung siêu âm NDT; phà điện vịnh Fjord lướt dưới nhịp cầu',
      descHeavyConvoy: 'Đoàn xe tải nặng & tàu điện uốn võng nhịp chính; xe gầm cầu quét chuyển vị trực tiếp',
      descStormGust: 'Gió bão cấp 12 quét ngang nhịp cầu; bộ giảm chấn TMD & robot cáp giám sát dao động',
      descDroneScan: 'Drone LiDAR & robot leo cáp đồng bộ quét nứt siêu âm dọc trụ tháp cầu Bắc',
    },
    kpis: {
      vonMises: 'Ứng Suất Von Mises',
      flutterTwist: 'Xoắn Khí Động',
      deflection: 'Độ Võng Giữa Nhịp',
      factorOfSafety: 'Hệ Số An Toàn',
      cableTension: 'Lực Căng Cáp H',
      modalFreqs: 'Tần Số f1 / ft',
    },
    drawer: {
      title: 'Bộ Giải FEA & Tiêu Chuẩn',
      modStress: 'Ứng Suất',
      modFaults: 'Sự Cố',
      modRetrofit: 'Gia Cường',
      modDiagrams: 'Biểu Đồ',
      modOptimizer: 'Tối Ưu',
      modExport: 'Xuất PDF',
      cutawayHeading: 'Mặt Cắt Dầm Hộp Khí Động 3D',
      cutawayEnable: 'Mở Mặt Cắt Dầm Hộp',
      cutawayDisable: 'Đóng Vỏ Dầm Hộp',
      cutawayStation: 'Vị Trí Mặt Cắt x/L',
      windRibbons: 'Dải Dòng Xoáy CFD',
      geometryHeading: 'Hình Học Nhịp & Dầm Hộp',
      mainSpan: 'Chiều Dài Nhịp Chính L',
      cableSag: 'Chiều Cao Tháp / Võng f',
      deckDepth: 'Chiều Cao Dầm Hộp D',
      steelGrade: 'Mác Thép Bản Trực Hướng',
      hazardsHeading: 'Tiêm Sự Cố & Tải Trọng Trực Tiếp',
      injectSnapC12: 'Cắt Đứt Cáp C12 (DAF 1.65)',
      injectConvoy120t: 'Thả Đoàn 120 Tấn Giữa Nhịp',
      injectSeismic045g: 'Kích Hoạt Động Đất 0.45g',
      injectTyphoon65ms: 'Siêu Bão Xoáy 65 m/s',
      clearAllFaults: 'Xóa Mọi Sự Cố',
      windSpeed: 'Vận Tốc Gió Ngang U',
      seismicPga: 'Gia Tốc Nền Động Đất PGA',
      pointLoadMass: 'Tải Tập Trung Siêu Trọng',
      pointLoadPos: 'Vị Trí Đoàn Xe x/L',
      truckConvoy: 'Số Xe Tải Lưu Thông',
      presetsHeading: 'Kịch Bản Đa Rủi Ro',
      presetService: 'Vận Hành Êm',
      presetHurricane: 'Gió Bão 44 m/s',
      presetTmdCfrp: 'TMD + CFRP An Toàn',
      presetSnapConvoy: 'Đứt C12 + 120t',
      presetSeismic: 'Động Đất 0.45g',
      presetCat5: 'Siêu Bão 65 m/s',
      retrofitHeading: 'Điều Khiển Hệ Gia Cường',
      tmdToggle: 'Giảm Chấn Khối Lượng TMD',
      tmdEngaged: 'ĐÃ KÍCH HOẠT',
      tmdStandby: 'CHỜ',
      tmdMassRatio: 'Tỷ Lệ Khối Lượng TMD',
      cfrpToggle: 'Dán Sợi Carbon CFRP Đáy Dầm',
      cfrpActive: 'ĐÃ GIA CƯỜNG',
      cfrpOff: 'CHƯA GIA CƯỜNG',
      abDiffHeading: 'So Sánh A/B Gốc vs TMD + CFRP',
      abBaseline: 'Nguyên Bản',
      abRetrofitted: 'TMD+CFRP',
      abDelta: 'Chênh Lệch',
      momentShearHeading: 'Biểu Đồ Mô-men M(x) & Lực Cắt V(x)',
      fftHeading: 'Phổ Tần Số Dao Động Riêng (f1..f4)',
      flutterSweepHeading: 'Đường Cong Mất Ổn Định Gió (0-68 m/s)',
      eurocodeHeading: 'Kiểm Tra Tiêu Chuẩn Eurocode 3 / AASHTO',
      optimizerHeading: 'Tối Ưu Lực Căng Trước Cáp Dây Văng',
      runOptimizer: 'Chạy Bộ Tối Ưu Hệ Số Dự Trữ',
      applyOptimal: 'Áp Dụng Cấu Hình Tối Ưu',
      pretensionSlider: 'Hệ Số Căng Trước Cáp',
      exportHeading: 'Hồ Sơ Kiểm Định Kết Cấu',
      openPrintDossier: 'Báo Cáo Kiểm Định Eurocode A4 (PDF)',
      downloadJson: 'Xuất Dữ Liệu Lưới FEA (.json)',
      downloadCsv: 'Xuất Bảng Ứng Suất Đoạn (.csv)',
      digestLabel: 'Mã Băm Xác Thực SHA-256',
      apiModeLabel: 'Kênh Bộ Giải',
      probeLiveApi: 'Kiểm Tra API .NET 10',
    },
    transient: {
      title: 'Lịch Sử Động (0-60s)',
      play: 'Chạy',
      pause: 'Dừng',
      deflectionLabel: 'Võng d(t)',
      twistLabel: 'Xoắn th(t)',
      cableLabel: 'Cáp T(t)',
      seismicLabel: 'PGA ag(t)',
    },
    report: {
      title: 'Hồ Sơ Kiểm Định Kết Cấu Eurocode',
      subtitle: 'Titan Bridge FEA v4.0 — Cầu Dây Văng Vượt Vịnh Fjord Bắc Âu',
      printPdf: 'In / Lưu PDF Khổ A4',
      close: 'Đóng',
      summarySection: '1. Tổng Hợp Cân Bằng Kết Cấu & Tần Số Riêng',
      complianceSection: '2. Ma Trận Tuân Thủ Eurocode 3 / EN 1991-1-4 / AASHTO LRFD',
      retrofitSection: '3. Phân Tích So Sánh A/B Gốc vs TMD + CFRP',
      cableSection: '4. Kiểm Toán Lực Căng 24 Cáp Dây Văng (C1-C24)',
      segmentSection: '5. Bao Ứng Suất Von Mises & Mô-men Dầm Hộp',
    },
    shortcuts: {
      triggerLabel: 'Phím Tắt',
      title: 'Phím Tắt Kỹ Sư CAE',
      closeLabel: 'Đóng',
      modulesDesc: 'Chuyển nhanh 6 mô-đun giải tích',
      spaceDesc: 'Tạm dừng / chạy mô phỏng 3D',
      resetDesc: 'Đặt lại góc nhìn Toàn Nhịp Fjord',
      cutawayDesc: 'Bật / tắt mặt cắt dầm hộp 3D',
      langDesc: 'Chuyển ngôn ngữ EN / VI',
      helpDesc: 'Mở / đóng bảng phím tắt',
    },
    footer: 'TITAN BRIDGE FEA v4.0 | ĐỒNG BỘ 1:1 .NET 10 + TS IEEE-754 | KHÔNG LỖI MẠNG',
  },
};
