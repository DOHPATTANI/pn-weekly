// Bind page dependencies at render time, after the app has initialized.
PN_PAGES.highways = createHighwayPage(() => ({ PN_PAVEMENT_FORM_ENABLED,
  canManageHighwayRoadManager, esc, formatKmPlusFromMetres, highwayPavementAdmin,
  highwayPavementDisplayColors, highwayRouteDisplayStyles, highwaySectionDisplayColors, selectHighwayWorkspaceViewModel,
  selectPavementViewModel, selectRowViewModel, viewToPath, visibleHighwayLineStyles
}));
