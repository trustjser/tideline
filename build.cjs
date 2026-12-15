const fs=require('fs'),esbuild=require('esbuild')
const split=process.argv.includes('--split')
const define={TESTING:JSON.stringify(process.argv.includes('--test'))}
const license='\n<!--\n'+fs.readFileSync('node_modules/three/LICENSE','utf8')+'-->'
if(split){
  // 分离打包：dist/ 下 js、css、图片各归其位，文件名带内容 hash，便于长期缓存与 CDN 部署
  fs.rmSync('dist',{recursive:true,force:true}) // 清掉旧的 hash 文件，避免残留
  fs.mkdirSync('dist',{recursive:true})
  esbuild.buildSync({entryPoints:[{in:'main.js',out:'app'}],bundle:true,minify:true,target:'es2021',format:'iife',
    outdir:'dist',entryNames:'[name]-[hash]',assetNames:'assets/[name]-[hash]',loader:{'.png':'file'},define})
  esbuild.buildSync({entryPoints:['style.css'],minify:true,outdir:'dist',entryNames:'[name]-[hash]'})
  const js='./'+fs.readdirSync('dist').find(f=>/^app-.+\.js$/.test(f))
  const css='./'+fs.readdirSync('dist').find(f=>/^style-.+\.css$/.test(f))
  const src=fs.readFileSync('index.html','utf8')
    .replace('<style>/* inline */</style>',`<link rel="stylesheet" href="${css}">`)
    .replace('<script>/* bundle */</script>',`<script src="${js}"></script>`)
  fs.writeFileSync('dist/index.html',src+license)
  console.log(`dist/index.html + dist/${js.slice(2)} + dist/${css.slice(2)} + dist/assets/*.png`)
}else{
  // 单文件打包（原有行为，供测试与单 HTML 分发）
  fs.mkdirSync('../outputs',{recursive:true})
  const code=esbuild.buildSync({entryPoints:['main.js'],bundle:true,write:false,minify:true,target:'es2021',format:'iife',loader:{'.png':'dataurl'},define}).outputFiles[0].text
  const css=fs.readFileSync('style.css','utf8')
  const src=fs.readFileSync('index.html','utf8').replace('/* inline */',()=>css).replace('/* bundle */',()=>code.replace(/<\/script/ig,'<\\/script'))
  fs.writeFileSync(process.argv.includes('--test')?'test.html':'../outputs/Tideline.html',src+license)
}
