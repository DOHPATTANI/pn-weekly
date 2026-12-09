import { validateGeoJsonLineGeometry } from './highway-rules.js';

/**
 * Clip an authoritative registered reference at two exact measured vertices.
 * The caller must establish provenance of calibration from a trusted survey source.
 * This does not trust user-supplied station labels, and does not fetch or persist data.
 * No distance-ratio interpolation or stitching across geometry parts.
 */
export function clipCalibratedConstructionReference({
 geometry, sectionId, geometryRevision, calibration, kmStartM, kmEndM
} = {}) {
 const validId = id => typeof id === 'string' && id.length > 0;
 const validRevision = n => Number.isSafeInteger(n) && n > 0;
 const validMeasure = n => typeof n === 'number' && Number.isFinite(n) && n >= 0;
 if (!validId(sectionId) || !validRevision(geometryRevision) ||
     !calibration || calibration.sectionId !== sectionId ||
     calibration.geometryRevision !== geometryRevision ||
     !validMeasure(kmStartM) || !validMeasure(kmEndM) || kmStartM === kmEndM) return null;
 const source = validateGeoJsonLineGeometry(geometry);
 if (!source.valid || !source.hasGeometry || source.geom.type !== 'LineString') return null;
 const coords = source.geom.coordinates;
 const anchors = calibration.anchors;
 if (!Array.isArray(anchors) || anchors.length < 2 || anchors.length > coords.length) return null;
 const measured = new Map();
 let lastIndex = -1, lastMeasure, direction = 0;
 for (const anchor of anchors) {
  if (!anchor || typeof anchor !== 'object') return null;
  const { vertexIndex, stationM } = anchor;
  if (!Number.isSafeInteger(vertexIndex) || vertexIndex <= lastIndex || vertexIndex >= coords.length ||
      !validMeasure(stationM)) return null;
  if (lastIndex >= 0) {
   const sign = Math.sign(stationM - lastMeasure);
   if (!sign || (direction && sign !== direction)) return null;
   direction = sign;
  }
  measured.set(stationM, vertexIndex);
  lastIndex = vertexIndex;
  lastMeasure = stationM;
 }
 const first = measured.get(kmStartM), last = measured.get(kmEndM);
 if (first === undefined || last === undefined) return null;
 const clipped = coords.slice(Math.min(first, last), Math.max(first, last) + 1).map(p => [...p]);
 if (first > last) clipped.reverse();
 if (clipped.every(p => p[0] === clipped[0][0] && p[1] === clipped[0][1])) return null;
 return {type:'LineString', coordinates:clipped};
}
