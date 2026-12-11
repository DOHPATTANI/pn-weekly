// Call only from the verified provider callback after consuming the provider state.
function pnSendOwnerSessionCallback_(verified, trustedFlow) {
  const providers = ['google', 'facebook', 'line'];
  if (!verified || !trustedFlow ||
      providers.indexOf(verified.provider) < 0 ||
      trustedFlow.provider !== verified.provider ||
      typeof verified.subject !== 'string' || !verified.subject.trim() || verified.subject.length > 180 ||
      typeof trustedFlow.id !== 'string' || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(trustedFlow.id) ||
      !Number.isSafeInteger(trustedFlow.expiresAt) || Date.now() >= trustedFlow.expiresAt) {
    throw new Error('PN sign-in could not finish');
  }
  const props = PropertiesService.getScriptProperties();
  const key = props.getProperty('PN_OWNER_SESSION_HMAC');
  const receiver = props.getProperty('PN_OWNER_SESSION_CALLBACK_URL');
  if (!key || key.length < 43 || receiver !== 'https://iiuearxdsbilcpsfzhyp.supabase.co/functions/v1/pn-owner-social-login/callback') {
    throw new Error('PN sign-in is not available');
  }
  const text = JSON.stringify({v:1, flowId:trustedFlow.id, receiptId:Utilities.getUuid(),
    provider:verified.provider, subject:verified.subject, issuedAt:Date.now()});
  const signature = Utilities.computeHmacSha256Signature(text, key, Utilities.Charset.UTF_8)
    .map(function(b){return ('0' + ((b+256)%256).toString(16)).slice(-2);}).join('');
  const res = UrlFetchApp.fetch(receiver, {method:'post',contentType:'application/json',
    payload:text,headers:{'X-PN-Owner-Callback':signature},muteHttpExceptions:true,followRedirects:false});
  if (res.getResponseCode() !== 204) throw new Error('PN sign-in could not finish');
  // The opaque slot identifies the flow only; the original browser still needs its private one-time proof.
  return 'https://dohpattani.github.io/pn-weekly/#owner-login=' + encodeURIComponent(trustedFlow.id);
}
