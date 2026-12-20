import {PGlite} from '@electric-sql/pglite';
import {readFile} from 'node:fs/promises';
// Only the ID and extent mandated by the SQL capability are retained; the path is generated, not surveyed.
export const sectionBasis={id:'HWY-S-6E46A27FF8F8',route_code:'0042',section_code:'0201',source_system:'doh_roadnet',
  geometry_revision:1,km_direction_status:'ascending',km_start_m:69759,km_end_m:90000};
const geom={type:'LineString',coordinates:Array.from({length:1508},(_,i)=>{
  const t=i/1507;
  return [+(101.01+.15*t).toFixed(8),+(6.71+.10*t+.002*Math.sin(8*t)).toFixed(8)];
})};
export const sectionGeometry=geom;
export const migration=await readFile(new URL('../../supabase/migrations/20261220083809_row_provisional_endpoint_draft_v1.sql',import.meta.url),'utf8');
const setup=`create role anon; create role authenticated;
 create table public.doh_highway_routes (id text primary key,workspace_id uuid,route_code text,is_active boolean);
 create table public.doh_highway_control_sections(id text primary key,workspace_id uuid,route_id text,section_code text,
  source_system text, geometry_revision integer,km_direction_status text,km_start_m integer,km_end_m integer,reference_geom jsonb,is_active boolean);
 create table public.doh_highway_row_segments(id text primary key,workspace_id uuid,section_id text,
  geometry_revision integer,updated_at timestamptz,km_start_m integer,km_end_m integer,side text,
  row_width_left_m numeric,row_width_right_m numeric,is_active boolean,geometry jsonb);
 insert into public.doh_highway_routes values('route','00000000-0000-0000-0000-000000000001','0042',true);
 insert into public.doh_highway_control_sections values('HWY-S-6E46A27FF8F8','00000000-0000-0000-0000-000000000001',
  'route','0201','doh_roadnet',1,'ascending',69759,90000,'${JSON.stringify(geom)}',true);
 insert into public.doh_highway_row_segments values
 ('selected','00000000-0000-0000-0000-000000000001','HWY-S-6E46A27FF8F8',1,'2000-01-01T00:00Z',69759,69837,'both',17,19,true,null),
 ('next','00000000-0000-0000-0000-000000000001','HWY-S-6E46A27FF8F8',1,'2000-01-01T01:00Z',69837,74900,'both',27,26,true,null),
 ('inactive','00000000-0000-0000-0000-000000000001','HWY-S-6E46A27FF8F8',1,'2000-01-01T01:00Z',74900,77900,'both',27,26,false,null);
`;

export async function makeRowEndpointDB(){const db=new PGlite();await db.exec(setup);await db.exec(migration);return db;}
