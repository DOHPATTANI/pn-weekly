// Bind page dependencies at render time, after the app has initialized.
PN_PAGES.highways = createHighwayPage(() => ({
  PN_OWNER_DEVICE_ENABLED, PN_PAVEMENT_FORM_ENABLED, PN_ROADNET_READ_ONLY, PN_ROADNET_READ_ONLY_NOTICE,
  canManageHighwayRoadManager, esc, formatKmPlusFromMetres, highwayPavementAdmin,
  highwayPavementDisplayColors, highwayRouteDisplayStyles, highwaySectionDisplayColors, selectHighwayWorkspaceViewModel,
  selectPavementViewModel, selectRowViewModel, viewToPath, visibleHighwayLineStyles
}));
