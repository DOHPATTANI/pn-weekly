// Local seam prototype only. Accept only a fresh read after checking selected row and registry identity.
// The ordinary view must display the returned status; unchanged base features are not a confirmed placement.
export function withConfirmedRowMapFeature(features,selected,reference,proof){
 const unchanged=status=>({status,features});
 if(proof?.supportsRowMapEditorV2!==true)return unchanged('capability-unavailable');
 if(proof.status!=='ready')return unchanged('scope-unavailable');
 const b=proof.expected?.basis,r=proof.row,p=r?.placement;
 if(!selected||!reference||!b||!r||selected.isReadOnlySample||!selected.id||!selected.sectionId||
    b.sectionId!==selected.sectionId||b.sectionId!==reference.sectionId||r.id!==selected.id||
    b.kmStartM!==reference.kmStartM||b.kmEndM!==reference.kmEndM||b.kmDirectionStatus!==reference.kmDirectionStatus||
    b.sourceGeometryRevision!==reference.sourceGeometryRevision||b.sourceSystem!==reference.sourceSystem||
    b.routeCode!==selected.routeCode||b.sectionCode!==selected.sectionCode||
    r.kmStartM!==selected.kmStartM||r.kmEndM!==selected.kmEndM||
    r.leftWidthM!==selected.rowWidthLeftM||r.rightWidthM!==selected.rowWidthRightM||
    typeof proof.expected.rowRevision!=='string'||!proof.expected.rowRevision||
    typeof proof.expected.sectionBasisIdentity!=='string'||!proof.expected.sectionBasisIdentity||
    !Array.isArray(reference.coordinates)||JSON.stringify(proof.reference?.coordinates)!==JSON.stringify(reference.coordinates))
  return unchanged('scope-mismatch');
 if(p===null)return unchanged('no-placement');
 if(p?.status==='stale')return unchanged('stale-placement');
 if(!p||p.status!=='current'||!Number.isSafeInteger(p.revision)||p.revision<1||
    p.sourceGeometryRevision!==b.sourceGeometryRevision||
    !['registry-aligned-approximate','manual-within-row-width-approximate'].includes(p.placementMethod)||
    (p.placementMethod==='manual-within-row-width-approximate'&&typeof p.widthBasisId!=='string'))
  return unchanged('invalid-placement');
 const shape=p.geometry,points=shape?.coordinates;
 if(shape?.type!=='LineString'||!Array.isArray(points)||points.length<2||points.length>20000||
    !points.every((xy,i)=>Array.isArray(xy)&&xy.length===2&&xy.every(Number.isFinite)&&
     Math.abs(xy[0])<=180&&Math.abs(xy[1])<=90&&(i===0||xy[0]!==points[i-1][0]||xy[1]!==points[i-1][1])))
  return unchanged('invalid-placement');
 const shapeCopy={type:'LineString',coordinates:points.map(([lon,lat])=>[lon,lat])};
 const found=features.find(f=>f.id===selected.id&&f.sectionId===selected.sectionId);
 // The controller passes selected only from filteredSegments. A new persisted
 // row can be visible in the table without any older approximate map feature.
 const mapped={...(found??selected),selected:true,layerKind:'row',geometry:shapeCopy,referenceGeom:shapeCopy,
  geometrySource:'confirmed-row-placement',rowAxisReverse:false,hasGeometry:true,placementStatus:'confirmed-approximate'};
 // Keep source records and recorded geometry intact; only the selected visible map feature is replaced.
 return {status:'confirmed-approximate',features:found?features.map(f=>f===found?mapped:f):[...features,mapped]};
}
