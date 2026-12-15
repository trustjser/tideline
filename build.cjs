const fs=require('fs'),esbuild=require('esbuild')
fs.mkdirSync('../outputs',{recursive:true})
const code=esbuild.buildSync({entryPoints:['main.js'],bundle:true,write:false,minify:true,target:'es2021',format:'iife',loader:{'.png':'dataurl'},define:{TESTING:JSON.stringify(process.argv.includes('--test'))}}).outputFiles[0].text
const css=fs.readFileSync('style.css','utf8')
const src=fs.readFileSync('index.html','utf8').replace('/* inline */',()=>css).replace('/* bundle */',()=>code.replace(/<\/script/ig,'<\\/script'))
fs.writeFileSync(process.argv.includes('--test')?'test.html':'../outputs/Tideline.html',src+'\n<!--\n'+fs.readFileSync('node_modules/three/LICENSE','utf8')+'-->')
