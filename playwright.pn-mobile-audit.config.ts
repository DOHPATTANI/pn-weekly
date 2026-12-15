import config from './playwright.config';
const engine=process.env.PN_MOBILE_ENGINE==='webkit'?'webkit':'chromium';
export default {...config,use:{...config.use,browserName:engine,serviceWorkers:'allow',
 launchOptions:engine==='webkit'?{}:config.use?.launchOptions,
 proxy:{server:'http://127.0.0.1:9',bypass:'localhost,127.0.0.1'},trace:'off',screenshot:'off',video:'off'},
 projects:config.projects?.filter(p=>['mobile-390','desktop-reference'].includes(p.name)).map(p=>({...p,use:{...p.use,browserName:engine}}))};
