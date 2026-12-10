import assert from 'node:assert/strict';
import test from 'node:test';
import {createPnOwnerProfileClient,preparePnOwnerAvatar,pnOwnerAvatarUrl} from './owner-profile-client.mjs';

test('the profile helper uses only display RPC args and distinguishes remove from preserve',async()=>{
 const calls=[];let deny=false;
 const sdk={async rpc(...args){calls.push(args);return deny?{error:{code:'42501'}}:{data:{displayName:'Fixture',about:'',avatarBase64:null,providerToken:'do-not-expose'}};}};
 const p=createPnOwnerProfileClient({client:sdk});assert.equal((await p.loadProfile()).providerToken,undefined);
 await p.saveProfile({displayName:'  Fixture  ',about:' Demo ',role:'owner',email:'ignored@example.invalid'});
 await p.saveProfile({displayName:'Fixture',avatarBase64:null});
 await p.removeAvatar();
 assert.deepEqual(calls,[
  ['pn2_owner_display_profile',{}],
  ['pn2_save_owner_display_profile',{p_display_name:'Fixture',p_about:'Demo',p_avatar_update:false,p_avatar_base64:null}],
  ['pn2_save_owner_display_profile',{p_display_name:'Fixture',p_about:'',p_avatar_update:true,p_avatar_base64:null}],
  ['pn2_remove_owner_display_avatar',{}],
 ]);
 deny=true;await assert.rejects(()=>p.loadProfile(),/ยืนยันบัญชีเจ้าของ/);
 assert.throws(()=>p.saveProfile({displayName:'-',avatarBase64:'data:image/png;base64,abc'}),/รูปโปรไฟล์/);
});

test('untrusted avatar URLs and a pretend PNG fail before image decoding',async()=>{
 assert.equal(pnOwnerAvatarUrl('https://other.example.test/image.png'),null);
 assert.equal(pnOwnerAvatarUrl('data:image/svg+xml;base64,PHN2Zz4='),null);
 await assert.rejects(()=>preparePnOwnerAvatar(new Blob(['<svg id="fake"></svg>'],{type:'image/png'})),/ชนิดไฟล์/);
});
