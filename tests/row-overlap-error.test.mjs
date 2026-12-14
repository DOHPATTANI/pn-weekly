import test from 'node:test';
import assert from 'node:assert/strict';
import {cloudRpcResponseError} from '../src/cloud-client.js';

const constraint='doh_highway_row_active_interval_excl';
const dbReply={code:'23P01',message:'conflicting key value violates exclusion constraint "'+constraint+'"',details:'private-record-id'};
test('ROW exclusion failure retains SQLSTATE while exposing only recovery text',()=>{
 for(const rpc of ['pn2_highway_upsert_row_segment','pn2_highway_toggle_active','pn2_highway_commit_import']){
  const err=cloudRpcResponseError(rpc,dbReply,409);
  assert.equal(err.status,409);assert.equal(err.code,'23P01');assert.equal(err.rowOverlap,true);
  assert.match(err.message,/ตรวจช่วง กม\. และฝั่งทาง/);
  assert.doesNotMatch(err.message,/private-record-id|doh_highway|23P01/);
  assert.equal(err.details,undefined);
 }
});
test('legacy ROW P0001 scoped overlap hides the existing record ID',()=>{
 const err=cloudRpcResponseError('pn2_highway_upsert_row_segment',{
  code:'P0001',message:'ช่วง กม. ทับซ้อนกับข้อมูลเขตทางที่ใช้งานอยู่ (private-row-001)'
 },400);
 assert.equal(err.rowOverlap,true);assert.doesNotMatch(err.message,/private-row/);
});
test('different conflicts, RPCs, malformed codes and timeouts keep prior semantics',()=>{
 const rpc='pn2_highway_commit_import';
 for(const error of [{...dbReply,code:'23505'},{...dbReply,message:'violates exclusion constraint "other"'},{code:'not-a-state',message:'network issue'}]){
  const err=cloudRpcResponseError(rpc,error,400);assert.equal(err.rowOverlap,undefined);assert.equal(err.message,error.message);
 }
 assert.equal(cloudRpcResponseError('pn2_highway_upsert_pavement_segment',dbReply,409).rowOverlap,undefined);
 assert.match(cloudRpcResponseError(rpc,{code:'57014',message:'statement timeout'},500).message,/เกินกำหนด/);
 assert.match(cloudRpcResponseError(rpc,null,503).message,/HTTP 503/);
});
