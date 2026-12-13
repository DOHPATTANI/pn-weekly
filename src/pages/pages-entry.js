// Bind split page module dependencies at render time, after the app has initialized.
PN_PAGES.dashboard = createDashboardPage(() => ({ dashboardLayoutPreset, esc, miniSparklineSVG, renderPnStatusIcon, selectDashboardViewModel, today }));
PN_PAGES.weekly = createWeeklyPage(() => ({ fmt }));
PN_PAGES.projects = createProjectsPage(() => ({ esc }));
PN_PAGES.p301 = createP301Page(() => ({ esc, fmt, p301Record, p301WorkflowStatus, registryRecords, renderReferenceMetrics, selectP301ReferenceMetrics }));
PN_PAGES.assetHistory = createAssetHistoryPage(() => ({ ASSET_HISTORY_COLUMNS, assetRouteKey, esc, fmt, fmtKmPlus, formatControlSectionOption, inferSegmentDirectionSide, kmMetres, p301Money, selectControlSectionPavement, assetPavementCoverageLabel, selectAssetHighwayContext }));
PN_PAGES.reports = createReportsPage(() => ({ esc, fmt, reportMatchesScope, rowsFor, sortTableRecords, miniIcon }));
PN_PAGES.catalog = createCatalogPage();
PN_PAGES.audit = createAuditPage(() => ({ esc, historyRowMatches, importHistoryHTML }));
PN_PAGES.settings = createSettingsPage();
PN_PAGES.quality = createQualityPage(() => ({ esc, managementActionIcon, qualityIssues, qualityReviewKey, sortTableRecords }));
