// Bind split page module dependencies at render time, after the app has initialized.
PN_PAGES.dashboard = createDashboardPage(() => ({ dashboardLayoutPreset, esc, miniSparklineSVG, renderPnStatusIcon, selectDashboardViewModel, today }));

PN_PAGES.reports = createReportsPage(() => ({ esc, fmt, reportMatchesScope, rowsFor, sortTableRecords, miniIcon }));
PN_PAGES.catalog = createCatalogPage();
PN_PAGES.audit = createAuditPage(() => ({ esc, historyRowMatches, importHistoryHTML }));
PN_PAGES.settings = createSettingsPage();
PN_PAGES.quality = createQualityPage(() => ({ esc, managementActionIcon, qualityIssues, qualityReviewKey, sortTableRecords }));
