// Adapter contracts are server-only; never treat callback query values or an email claim as ownership.
const ownerProviders=new Set(['google','facebook','line']);
const ownerUUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const ownerProof=/^[A-Za-z0-9_-]{43,128}$/;
export class SocialLoginUnavailable extends Error {
 constructor(){super('ไม่สามารถยืนยันการลงชื่อเข้าใช้ได้ กรุณาเริ่มจากหน้า PN Weekly อีกครั้ง');this.name='SocialLoginUnavailable';}
}
// consumeVerifiedReceipt must atomically verify the one-time challenge digest, provider,
// expiry and signed server receipt, and return only the verified immutable subject.
export async function finishOwnerSocialLogin({flowId,proof},adapters){
 if(typeof flowId!=='string'||!ownerUUID.test(flowId)||typeof proof!=='string'||!ownerProof.test(proof))
  throw new SocialLoginUnavailable();
 try {
  const receipt=await adapters.consumeVerifiedReceipt({flowId,proof});
  if(!receipt||!ownerProviders.has(receipt.provider)||typeof receipt.subject!=='string'
   ||receipt.subject.length<1||receipt.subject.length>255)throw new SocialLoginUnavailable();
  const binding=await adapters.findActiveBinding(receipt.provider,receipt.subject);
  if(!binding||binding.active!==true||typeof binding.ownerId!=='string'||!ownerUUID.test(binding.ownerId))
   throw new SocialLoginUnavailable();
  // This adapter must mint a short-lived, single-use credential only for a pre-existing
  // owner Auth ID. It may never create an Auth user or accept a provider profile's email.
  const granted=await adapters.issueForExistingOwner(binding.ownerId);
  if(!granted||granted.ownerId!==binding.ownerId||typeof granted.exchangeProof!=='string'
   ||!ownerProof.test(granted.exchangeProof))throw new SocialLoginUnavailable();
  return {exchangeProof:granted.exchangeProof};
 }catch{
  // Don't echo provider subjects, tokens, internal failures or personal profile details.
  throw new SocialLoginUnavailable();
 }
}
