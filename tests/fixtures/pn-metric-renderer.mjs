import {readFileSync} from 'node:fs';
// Execute the actual shared render functions without adding a production public export for test wiring.
export function pnMetricRendererFixture(miniIcon){
 const source=readFileSync(new URL('../../src/reference-layout.js',import.meta.url),'utf8');
 const declarations=source.slice(source.indexOf('function renderPnMetricCard'),source.indexOf('function renderReferenceMetrics'));
 return new Function('miniIcon',declarations+'return {renderPnMetricCard,pnMetricHeading};')(miniIcon);
}
