import {build} from 'esbuild'
import {readFileSync, writeFileSync} from 'node:fs'
const bundle=await build({entryPoints:['src/main.jsx'],bundle:true,minify:true,write:false,
  target:'es2020',jsx:'automatic',loader:{'.svg':'base64'},legalComments:'inline'})
const font=readFileSync('node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2').toString('base64')
const lenisCss=readFileSync('node_modules/lenis/dist/lenis.css','utf8').replaceAll('\r\n','\n')
const css=readFileSync('src/style.css','utf8').replaceAll('\r\n','\n')
const code=bundle.outputFiles[0].text.replaceAll(/<\/script/gi,'<\\/script')
writeFileSync('../backend/index.html',`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="no-referrer"><title>Raat Paani · Pump schedule</title>
<style>@font-face{font-family:Manrope;src:url(data:font/woff2;base64,${font});font-weight:200 800;font-display:swap}
${lenisCss}
${css}</style></head><body><div id="root"></div><script>${code}</script></body></html>`)
const licenses=['react','react-dom','scheduler','lucide-react','qrcode.react','@fontsource-variable/manrope','lenis','gsap'].map(name=>{
  const dir='node_modules/'+name+'/'
  for (const file of ['LICENSE','LICENSE.txt','LICENSE.md','OFL.txt']) {
    try{return name+'\n'+readFileSync(dir+file,'utf8')}catch{}
  }
  try{
    const pkg=JSON.parse(readFileSync(dir+'package.json','utf8'))
    if(pkg.license)return `${name}\nLicense: ${pkg.license}`
  }catch{}
  throw Error('Missing license for '+name)
})
writeFileSync('../docs/third-party.txt',licenses.join('\n\n'))
