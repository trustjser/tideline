const {chromium}=require('playwright');
const fs=require('fs'),path=require('path')
const systemShell=path.join(require('os').homedir(),'Library/Caches/ms-playwright/chromium_headless_shell-1217/chrome-headless-shell-mac-arm64/chrome-headless-shell');
const exe=process.env.CHROMIUM_PATH||(fs.existsSync(systemShell)?systemShell:undefined);
(async()=>{
 const b=await chromium.launch({executablePath:exe,headless:true,args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-gpu-sandbox']});
 try{
 let pg=await b.newPage({hasTouch:process.argv.includes('--touch'),viewport:{width:+process.argv[2]||1440,height:+process.argv[3]||900},deviceScaleFactor:1});
 const errors=[];
 pg.on('console',msg=>{if(msg.type()==='error'){console.error(msg.text().slice(0,2500));errors.push(msg.text())}});
 pg.on('pageerror',e=>{console.error(e);errors.push(String(e))});
 const url='file://'+path.resolve(process.argv.includes('--final')?'../outputs/Tideline.html':'test.html');
 await pg.context().setOffline(true);
 pg.on('request',req=>{if(!/^(file|data|blob):/.test(req.url())) throw Error('Nonlocal asset detected')});
 await pg.goto(url,{waitUntil:'load',timeout:18000});
 const snap=async name=>{await pg.waitForTimeout(280);await pg.screenshot({path:name+'.png',timeout:14000})}
 await pg.locator('#boot').waitFor({state:'hidden',timeout:34000});
 await snap('frame');
 if(process.argv[4] && !process.argv[4].startsWith('-'))await require('./'+process.argv[4]+'.cjs')(pg,snap);
 if(errors.length)throw new Error(errors[0].slice(0,1500));
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
