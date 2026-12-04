export type Locale = 'en' | 'vi';

export interface TranslationBundle {
  appCode: string;
  appTitle: string;
  appSubtitle: string;
  sheetMeta: string;
  engineBadge: string;
  tabs: {
    twin3d: string;
    stressFea: string;
    flutterTmd: string;
    eurocodeExport: string;
  };
  statusLabels: {
    SAFE: string;
    WARNING: string;
    CRITICAL: string;
  };
  complianceLabels: {
    PASS: string;
    WARN: string;
    FAIL: string;
  };
  kpis: {
    cableTension: string;
    cableTensionSub: string;
    vonMises: string;
    vonMisesSub: string;
    flutterTwist: string;
    flutterTwistSub: string;
    modalFreqs: string;
    modalFreqsSub: string;
    factorOfSafety: string;
    fosSub: string;
  };
  controls: {
    panelTitle: string;
    presetsTitle: string;
    presetService: string;
    presetHurricane: string;
    presetTmdStabilized: string;
    presetCat5: string;
    windSpeed: string;
    truckConvoy: string;
    mainSpan: string;
    cableSag: string;
    steelGrade: string;
    tmdMassRatio: string;
    tmdToggleTitle: string;
    tmdEngaged: string;
    tmdDisengaged: string;
    tmdEngageAction: string;
    tmdDisengageAction: string;
    tmdAttenuationNote: string;
  };
  viewport: {
    title: string;
    subtitle: string;
    camSpan: string;
    camTower: string;
    camDeckTwist: string;
    legendSafe: string;
    legendWarn: string;
    legendCrit: string;
    windVectorLabel: string;
    tmdCounterPhase: string;
    loading3d: string;
    fallbackBanner: string;
    motionPause: string;
    motionResume: string;
  };
  stressTab: {
    envelopeTitle: string;
    envelopeSub: string;
    hangerTitle: string;
    hangerSub: string;
    momentSeries: string;
    vonMisesSeries: string;
    yieldLine: string;
    hangerSeries: string;
    cableProfileSeries: string;
    tableTitle: string;
    colSeg: string;
    colPos: string;
    colHanger: string;
    colMoment: string;
    colVonMises: string;
    colFos: string;
    colTwist: string;
    colState: string;
    cableGeometryTitle: string;
    towerCompression: string;
    saddleSlope: string;
    maxCableTension: string;
    totalHangerLoad: string;
    maxDeflection: string;
  };
  flutterTab: {
    sweepTitle: string;
    sweepSub: string;
    uncontrolledCurve: string;
    tmdCurve: string;
    critFlutterLine: string;
    tmdCritLine: string;
    vortexLockInZone: string;
    currentWindMarker: string;
    strouhalTitle: string;
    strouhalSub: string;
    strouhalFreq: string;
    verticalMode: string;
    torsionalMode: string;
    lockInSpeed: string;
    damperMatrixTitle: string;
    damperMatrixSub: string;
    colPreset: string;
    colMassRatio: string;
    colTunedFreq: string;
    colOptDamping: string;
    colActiveMass: string;
    colAttenuation: string;
    colTwist: string;
    colFos: string;
    applyPreset: string;
    activeLabel: string;
  };
  exportTab: {
    matrixTitle: string;
    matrixSub: string;
    colCode: string;
    colStandard: string;
    colCheck: string;
    colMeasured: string;
    colLimit: string;
    colResult: string;
    exportTitle: string;
    exportSub: string;
    formatJson: string;
    formatCsv: string;
    downloadBtn: string;
    copyBtn: string;
    copiedBtn: string;
    digestLabel: string;
    apiHintTitle: string;
    apiHintBody: string;
  };
  footer: string;
  shortcuts: {
    triggerLabel: string;
    title: string;
    closeLabel: string;
    tabsDesc: string;
    spaceDesc: string;
    resetDesc: string;
    langDesc: string;
    helpDesc: string;
  };
}

export const TRANSLATIONS: Record<Locale, TranslationBundle> = {
  en: {
    appCode: 'DWG-TB-3000 // REV 3.0',
    appTitle: 'Titan Bridge FEA',
    appSubtitle: '3D Suspension Bridge Structural FEA, Tacoma Wind-Flutter Resonance & Tuned Mass Damper Twin',
    sheetMeta: 'EN 1993-2 / EN 1991-1-4 / AASHTO LRFD',
    engineBadge: '.NET 10 + TS 1:1 FEA ENGINE',
    tabs: {
      twin3d: '01 3D Suspension Twin',
      stressFea: '02 Stress & Bending FEA',
      flutterTmd: '03 Wind Flutter & TMD',
      eurocodeExport: '04 Eurocode & Export',
    },
    statusLabels: {
      SAFE: 'STRUCTURALLY SAFE',
      WARNING: 'YIELD / FLUTTER WARN',
      CRITICAL: 'FLUTTER FRACTURE ALERT',
    },
    complianceLabels: {
      PASS: 'PASS',
      WARN: 'WARN',
      FAIL: 'FAIL',
    },
    kpis: {
      cableTension: 'Main Cable Tension H',
      cableTensionSub: 'Parabolic H = wL^2 / 8f',
      vonMises: 'Peak Von Mises Stress',
      vonMisesSub: 'Deck steel yield limit',
      flutterTwist: 'Peak Torsional Twist',
      flutterTwistSub: 'Tacoma flutter envelope',
      modalFreqs: 'Modal Frequencies f1 / ft',
      modalFreqsSub: 'Strouhal shedding fs',
      factorOfSafety: 'Min Factor of Safety',
      fosSub: 'Target ULS FoS >= 1.50',
    },
    controls: {
      panelTitle: 'Structural & Aerodynamic Controls',
      presetsTitle: 'Load Case Presets',
      presetService: 'Calm Service',
      presetHurricane: '44 m/s Hurricane',
      presetTmdStabilized: 'Hurricane + TMD',
      presetCat5: 'Cat-5 Typhoon',
      windSpeed: 'Crosswind Velocity U (m/s)',
      truckConvoy: 'Live Heavy Convoy (Trucks)',
      mainSpan: 'Main Span Length L (m)',
      cableSag: 'Parabolic Cable Sag f (m)',
      steelGrade: 'Deck Steel Grade (MPa)',
      tmdMassRatio: 'TMD Mass Ratio mu (%)',
      tmdToggleTitle: 'Tuned Mass Damper (Den Hartog)',
      tmdEngaged: 'TMD ENGAGED',
      tmdDisengaged: 'TMD STANDBY',
      tmdEngageAction: 'Engage TMD (-68% Twist)',
      tmdDisengageAction: 'Disengage TMD (Raw Flutter)',
      tmdAttenuationNote: 'Counter-phase internal pendulum blocks attenuate torsional flutter by -68.0% at nominal 2.5% mass ratio.',
    },
    viewport: {
      title: 'Interactive 3D Suspension Bridge Structural Twin',
      subtitle: 'Real-time Von Mises deck stress colormap, torsional flutter kinematics & TMD counter-oscillation',
      camSpan: 'SPAN',
      camTower: 'TOWER',
      camDeckTwist: 'DECK-TWIST',
      legendSafe: 'SAFE (<180 MPa)',
      legendWarn: 'YIELD WARN (180-280)',
      legendCrit: 'FRACTURE (>280 MPa)',
      windVectorLabel: 'CROSSWIND',
      tmdCounterPhase: 'TMD COUNTER-PHASE ACTIVE',
      loading3d: 'Initializing WebGL Structural Twin...',
      fallbackBanner: '2D Blueprint Engineering Fallback (WebGL context unavailable)',
      motionPause: 'PAUSE',
      motionResume: 'PLAY',
    },
    stressTab: {
      envelopeTitle: 'Bending Moment & Von Mises Stress Envelope (0..Span)',
      envelopeSub: 'Melan deflection theory girder bending combined with lateral wind and torsional warping stress',
      hangerTitle: 'Suspender Hanger Load Distribution & Parabolic Cable Elevation',
      hangerSub: 'Exact vertical weight conservation across hangers with mid-span truck convoy concentration',
      momentSeries: 'Bending Moment M(x) [MN-m]',
      vonMisesSeries: 'Von Mises Stress [MPa]',
      yieldLine: 'Steel Yield Limit',
      hangerSeries: 'Hanger Pair Load [kN]',
      cableProfileSeries: 'Cable Elevation [m]',
      tableTitle: 'Discretized Deck Segment FEA Matrix',
      colSeg: 'SEG',
      colPos: 'x (m)',
      colHanger: 'Hanger (kN)',
      colMoment: 'My (MN-m)',
      colVonMises: 'Von Mises (MPa)',
      colFos: 'FoS',
      colTwist: 'Twist (deg)',
      colState: 'State',
      cableGeometryTitle: 'Parabolic Main Cable & Tower Equilibrium',
      towerCompression: 'Tower Axial Compression',
      saddleSlope: 'Tower Saddle Angle',
      maxCableTension: 'Max Cable Tension (per cable)',
      totalHangerLoad: 'Total Conserved Hanger Load',
      maxDeflection: 'Max Mid-Span Vertical Deflection',
    },
    flutterTab: {
      sweepTitle: 'Tacoma Flutter Amplitude vs Crosswind Velocity (Uncontrolled vs TMD)',
      sweepSub: 'Selberg critical flutter threshold shift and -68% Den Hartog peak torsional attenuation',
      uncontrolledCurve: 'Uncontrolled Deck Twist (deg)',
      tmdCurve: 'TMD-Stabilized Twist (deg)',
      critFlutterLine: 'Uncontrolled U_crit',
      tmdCritLine: 'TMD U_crit (+24%)',
      vortexLockInZone: 'Strouhal Lock-In Band',
      currentWindMarker: 'Active Wind U',
      strouhalTitle: 'Modal Frequency & Strouhal Vortex-Shedding Telemetry',
      strouhalSub: 'fs = St * U / D (St = 0.12) compared against fundamental vertical f1 and torsional ft modes',
      strouhalFreq: 'Strouhal Shedding fs',
      verticalMode: 'Vertical Bending f1',
      torsionalMode: 'Torsional Flutter ft',
      lockInSpeed: 'Torsional Lock-In Velocity',
      damperMatrixTitle: 'Den Hartog Tuned Mass Damper Calibration Matrix',
      damperMatrixSub: 'Compare mass ratios against optimal frequency ratio alpha = 1/(1+mu) and damping zeta_opt',
      colPreset: 'TMD Configuration',
      colMassRatio: 'Mass Ratio',
      colTunedFreq: 'Tuned f_tmd',
      colOptDamping: 'Opt Damping',
      colActiveMass: 'Active Mass',
      colAttenuation: 'Attenuation',
      colTwist: 'Result Twist',
      colFos: 'Min FoS',
      applyPreset: 'Apply',
      activeLabel: 'ACTIVE',
    },
    exportTab: {
      matrixTitle: 'Eurocode EN 1993-2 / EN 1991-1-4 & AASHTO LRFD Compliance Matrix',
      matrixSub: 'Automated Ultimate Limit State (ULS) and Serviceability Limit State (SLS) structural audit',
      colCode: 'Check ID',
      colStandard: 'Clause',
      colCheck: 'Structural Criterion',
      colMeasured: 'Measured',
      colLimit: 'Design Limit',
      colResult: 'Verdict',
      exportTitle: 'Deterministic Engineering Report Exporter',
      exportSub: 'Export byte-identical JSON compliance dossier or segment CSV table with SHA-256 verification digest',
      formatJson: 'Eurocode JSON',
      formatCsv: 'Segment CSV',
      downloadBtn: 'Download Report',
      copyBtn: 'Copy Payload',
      copiedBtn: 'Copied',
      digestLabel: 'SHA-256 Telemetry Digest',
      apiHintTitle: '.NET 10 Minimal API Twin Endpoints',
      apiHintBody: 'Browser FEA math runs 1:1 with services/structural-fea-dotnet (POST /api/v1/analyze-bridge, /flutter-sweep, /export-eurocode, GET /dampers, /health).',
    },
    footer: 'TITAN BRIDGE FEA v3.0 // STRUCTURAL BLUEPRINT DAYLIGHT // DETERMINISTIC .NET 10 + THREE.JS DIGITAL TWIN',
    shortcuts: {
      triggerLabel: 'KEYS ?',
      title: 'BLUEPRINT STUDIO KEYBOARD SHORTCUTS',
      closeLabel: 'ESC',
      tabsDesc: 'Switch FEA engineering workspaces (1-4)',
      spaceDesc: 'Play / Pause 3D bridge flutter motion',
      resetDesc: 'Smooth reset 3D span camera',
      langDesc: 'Toggle EN / VI language',
      helpDesc: 'Toggle shortcut legend',
    },
  },
  vi: {
    appCode: 'BV-TB-3000 // PHIÊN BẢN 3.0',
    appTitle: 'Titan Bridge FEA',
    appSubtitle: 'Mô Phỏng 3D Phân Tích Phần Tử Hữu Hạn Cầu Treo Dây Võng, Cộng Hưởng Gió Tacoma & Bộ Giảm Chấn TMD',
    sheetMeta: 'EN 1993-2 / EN 1991-1-4 / AASHTO LRFD',
    engineBadge: 'BỘ GIẢI FEA 1:1 .NET 10 + TS',
    tabs: {
      twin3d: '01 Bản Sao 3D Cầu Treo',
      stressFea: '02 Ứng Suất & Mô-men Uốn',
      flutterTmd: '03 Xoắn Gió Flutter & TMD',
      eurocodeExport: '04 Tiêu Chuẩn Eurocode & Xuất',
    },
    statusLabels: {
      SAFE: 'KẾT CẤU AN TOÀN',
      WARNING: 'CẢNH BÁO CHẢY / XOẮN',
      CRITICAL: 'NGUY HIỂM CỘNG HƯỞNG',
    },
    complianceLabels: {
      PASS: 'ĐẠT',
      WARN: 'CẢNH BÁO',
      FAIL: 'KHÔNG ĐẠT',
    },
    kpis: {
      cableTension: 'Lực Căng Cáp Chính H',
      cableTensionSub: 'Parabol H = wL^2 / 8f',
      vonMises: 'Ứng Suất Von Mises Cực Đại',
      vonMisesSub: 'Giới hạn chảy thép dầm',
      flutterTwist: 'Góc Xoắn Dầm Cực Đại',
      flutterTwistSub: 'Biên độ rung xoắn Tacoma',
      modalFreqs: 'Tần Số Riêng f1 / ft',
      modalFreqsSub: 'Tần số xoáy Strouhal fs',
      factorOfSafety: 'Hệ Số An Toàn Tối Thiểu',
      fosSub: 'Mục tiêu ULS FoS >= 1.50',
    },
    controls: {
      panelTitle: 'Thông Số Kết Cấu & Khí Động Học',
      presetsTitle: 'Kịch Bản Tải Trọng Nhanh',
      presetService: 'Khai Thác Êm',
      presetHurricane: 'Bão 44 m/s',
      presetTmdStabilized: 'Bão + Bật TMD',
      presetCat5: 'Siêu Bão Cấp 5',
      windSpeed: 'Vận Tốc Gió Ngang U (m/s)',
      truckConvoy: 'Đoàn Xe Tải Nặng (Chiếc)',
      mainSpan: 'Chiều Dài Nhịp Chính L (m)',
      cableSag: 'Độ Võng Cáp Parabol f (m)',
      steelGrade: 'Mác Thép Dầm Hộp (MPa)',
      tmdMassRatio: 'Tỉ Lệ Khối Lượng TMD mu (%)',
      tmdToggleTitle: 'Bộ Giảm Chấn Khối Lượng TMD (Den Hartog)',
      tmdEngaged: 'ĐANG BẬT TMD',
      tmdDisengaged: 'TMD CHỜ',
      tmdEngageAction: 'Kích Hoạt TMD (Giảm 68% Xoắn)',
      tmdDisengageAction: 'Tắt TMD (Rung Xoắn Tự Do)',
      tmdAttenuationNote: 'Khối con lắc TMD dao động ngược pha trong dầm hộp giúp triệt tiêu -68.0% góc xoắn đỉnh tại tỉ lệ 2.5%.',
    },
    viewport: {
      title: 'Bản Sao Số 3D Kết Cấu Cầu Treo Dây Võng',
      subtitle: 'Bản đồ màu ứng suất Von Mises thời gian thực, động học xoắn gió & con lắc đối pha TMD',
      camSpan: 'TOÀN NHỊP',
      camTower: 'THÁP TRỤ',
      camDeckTwist: 'XOẮN DẦM',
      legendSafe: 'AN TOÀN (<180 MPa)',
      legendWarn: 'CẢNH BÁO (180-280)',
      legendCrit: 'NGUY HIỂM (>280 MPa)',
      windVectorLabel: 'GIÓ NGANG',
      tmdCounterPhase: 'TMD ĐỐI PHA ĐANG HOẠT ĐỘNG',
      loading3d: 'Đang khởi tạo khung cảnh 3D WebGL...',
      fallbackBanner: 'Chế độ bản vẽ kỹ thuật 2D dự phòng (Không có WebGL)',
      motionPause: 'TẠM DỪNG',
      motionResume: 'CHẠY',
    },
    stressTab: {
      envelopeTitle: 'Biểu Đồ Bao Mô-men Uốn & Ứng Suất Von Mises (0..Nhịp)',
      envelopeSub: 'Lý thuyết độ võng Melan kết hợp uốn gió ngang và ứng suất vênh xoắn dầm hộp thép',
      hangerTitle: 'Phân Bố Tải Dây Treo Đứng & Cao Độ Cáp Chính Parabol',
      hangerSub: 'Bảo toàn chính xác tổng trọng lượng đứng trên hệ dây treo với tập trung đoàn xe tải giữa nhịp',
      momentSeries: 'Mô-men Uốn M(x) [MN-m]',
      vonMisesSeries: 'Ứng Suất Von Mises [MPa]',
      yieldLine: 'Giới Hạn Chảy Thép',
      hangerSeries: 'Tải Cặp Dây Treo [kN]',
      cableProfileSeries: 'Cao Độ Cáp Chính [m]',
      tableTitle: 'Bảng Phân Tích Phần Tử Từng Đoạn Dầm',
      colSeg: 'ĐOẠN',
      colPos: 'x (m)',
      colHanger: 'Dây Treo (kN)',
      colMoment: 'My (MN-m)',
      colVonMises: 'Von Mises (MPa)',
      colFos: 'FoS',
      colTwist: 'Xoắn (độ)',
      colState: 'Trạng Thái',
      cableGeometryTitle: 'Cân Bằng Cáp Chính Parabol & Trụ Tháp',
      towerCompression: 'Lực Nén Dọc Trụ Tháp',
      saddleSlope: 'Góc Nghiêng Yên Cáp',
      maxCableTension: 'Lực Căng Cáp Cực Đại (1 cáp)',
      totalHangerLoad: 'Tổng Tải Dây Treo Bảo Toàn',
      maxDeflection: 'Độ Võng Đứng Cực Đại Giữa Nhịp',
    },
    flutterTab: {
      sweepTitle: 'Biên Độ Xoắn Flutter Theo Vận Tốc Gió (Không TMD vs Có TMD)',
      sweepSub: 'Dịch chuyển ngưỡng tới hạn Selberg và giảm -68% biên độ xoắn đỉnh nhờ bộ giảm chấn Den Hartog',
      uncontrolledCurve: 'Góc Xoắn Tự Do (độ)',
      tmdCurve: 'Góc Xoắn Có TMD (độ)',
      critFlutterLine: 'Ngưỡng U_crit Tự Do',
      tmdCritLine: 'Ngưỡng U_crit TMD (+24%)',
      vortexLockInZone: 'Vùng Khóa Xoáy Strouhal',
      currentWindMarker: 'Gió Hiện Tại U',
      strouhalTitle: 'Thông Số Tần Số Riêng & Tần Số Xoáy Strouhal',
      strouhalSub: 'fs = St * U / D (St = 0.12) đối chiếu với tần số uốn đứng f1 và tần số xoắn ft',
      strouhalFreq: 'Tần Số Xoáy Strouhal fs',
      verticalMode: 'Mode Uốn Đứng f1',
      torsionalMode: 'Mode Xoắn Flutter ft',
      lockInSpeed: 'Vận Tốc Khóa Xoáy Xoắn',
      damperMatrixTitle: 'Ma Trận Hiệu Chỉnh Bộ Giảm Chấn TMD Den Hartog',
      damperMatrixSub: 'So sánh các tỉ lệ khối lượng theo tỉ số tần số tối ưu alpha = 1/(1+mu) và độ cản tối ưu',
      colPreset: 'Cấu Hình TMD',
      colMassRatio: 'Tỉ Lệ mu',
      colTunedFreq: 'Tần Số f_tmd',
      colOptDamping: 'Độ Cản Tối Ưu',
      colActiveMass: 'Khối Lượng',
      colAttenuation: 'Giảm Chấn',
      colTwist: 'Góc Xoắn Sau',
      colFos: 'FoS Tối Thiểu',
      applyPreset: 'Áp Dụng',
      activeLabel: 'ĐANG DÙNG',
    },
    exportTab: {
      matrixTitle: 'Ma Trận Kiểm Định Tiêu Chuẩn Eurocode EN 1993-2 / EN 1991-1-4 & AASHTO LRFD',
      matrixSub: 'Kiểm tra tự động Trạng thái Giới hạn Cường độ (ULS) và Trạng thái Sử dụng (SLS)',
      colCode: 'Mã Kiểm Tra',
      colStandard: 'Điều Khoản',
      colCheck: 'Tiêu Chí Kết Cấu',
      colMeasured: 'Giá Trị Đo',
      colLimit: 'Giới Hạn Cho Phép',
      colResult: 'Kết Luận',
      exportTitle: 'Trình Xuất Báo Cáo Kỹ Thuật Tất Định',
      exportSub: 'Xuất hồ sơ JSON tuân thủ Eurocode hoặc bảng phần tử CSV kèm mã băm xác thực SHA-256',
      formatJson: 'Báo Cáo JSON',
      formatCsv: 'Bảng Đoạn CSV',
      downloadBtn: 'Tải Báo Cáo',
      copyBtn: 'Sao Chép Dữ Liệu',
      copiedBtn: 'Đã Sao Chép',
      digestLabel: 'Mã Băm Xác Thực SHA-256',
      apiHintTitle: 'Điểm Cuối REST API .NET 10 Song Sinh',
      apiHintBody: 'Bộ giải trình duyệt đồng bộ 1:1 với services/structural-fea-dotnet (POST /api/v1/analyze-bridge, /flutter-sweep, /export-eurocode, GET /dampers, /health).',
    },
    footer: 'TITAN BRIDGE FEA v3.0 // BẢN VẼ KẾT CẤU DAYLIGHT // BẢN SAO SỐ TẤT ĐỊNH .NET 10 + THREE.JS',
    shortcuts: {
      triggerLabel: 'PHÍM ?',
      title: 'PHÍM TẮT ĐIỀU KHIỂN STUDIO',
      closeLabel: 'ESC',
      tabsDesc: 'Chuyển đổi 4 thẻ phân tích FEA',
      spaceDesc: 'Chạy / Tạm dừng mô phỏng xoắn 3D',
      resetDesc: 'Đặt lại góc nhìn 3D mượt',
      langDesc: 'Đổi ngôn ngữ EN / VI',
      helpDesc: 'Bật / Tắt bảng phím tắt',
    },
  },
};
