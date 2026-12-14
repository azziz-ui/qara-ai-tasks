import { chromium } from 'playwright'
import {createServer} from 'node:http'
import {readFileSync,existsSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {extname} from 'node:path'
import {strict as assert} from 'node:assert'
const types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml','.wasm':'application/wasm','.woff2':'font/woff2'}
const server=createServer((req,res)=>{
  const file=new URL(req.url,'http://localhost').pathname.replace(/^\/qara-ai-tasks\//,'')||'index.html'
  if(!/^[a-z0-9.\-_/]+$/i.test(file)||file.includes('..')||!types[extname(file)]||!existsSync('dist/'+file)){
    res.writeHead(404);res.end();return
  }
  const body=gzipSync(readFileSync('dist/'+file))
  res.writeHead(200,{'Content-Type':types[extname(file)],'Content-Encoding':'gzip','Content-Length':body.length,'Cache-Control':'public, max-age=300'})
  res.end(body)
})
await new Promise(r=>server.listen(0,'127.0.0.1',r))
const chrome=process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'
const browser=await chromium.launch(existsSync(chrome)?{executablePath:chrome}:{})
try{
  const page=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:360,height:800},reducedMotion:'reduce'})
  const CDP=await page.context().newCDPSession(page)
  await CDP.send('Network.enable')
  await CDP.send('Network.emulateNetworkConditions',{offline:false,latency:150,downloadThroughput:750000/8,uploadThroughput:300000/8,connectionType:'cellular3g'})
  await CDP.send('Emulation.setCPUThrottlingRate',{rate:3})
  const errors=[],files=[]
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
  page.on('pageerror',e=>errors.push(String(e)))
  page.context().on('request',e=>files.push(e.url()))
  const start=Date.now()
  await page.goto('http://127.0.0.1:'+server.address().port+'/qara-ai-tasks/',{timeout:90000})
  await page.locator('a[href="#triage"]').waitFor({timeout:60000})
  await page.evaluate(()=>document.fonts.ready)
  const loaded=await page.evaluate(()=>[performance.getEntriesByType('navigation')[0],...performance.getEntriesByType('resource')].map(res=>[res.name.split('/').pop(),res.encodedBodySize]))
  console.log('catalog ready ms',Date.now()-start,'resources',loaded,'bytes',loaded.reduce((a,r)=>a+r[1],0))
  assert(!files.some(url=>url.includes('.wasm')))
  await page.locator('a[href="#triage"]').click()
  await page.getByTestId('reference').click()
  const run=Date.now()
  await page.getByTestId('run').click()
  await page.getByTestId('score').or(page.getByRole('alert')).first().waitFor({timeout:75000})
  if(await page.getByRole('alert').count()) throw Error(await page.getByRole('alert').first().innerText()+' '+JSON.stringify({files,errors}))
  const score=await page.getByTestId('score').innerText()
  console.log('first benchmark ms',Date.now()-run,score)
  assert.match(score,/16\/16/)
  await page.getByTestId('live').click()
  await page.getByTestId('jury').fill('Заказ №7700 Гоголя 1, точнее Ермекова 21Б')
  await page.getByTestId('diff').getByText(/Ермекова 21б/).waitFor({timeout:75000})
  await page.getByTestId('run').click()
  await page.getByTestId('score').waitFor({timeout:75000})
  assert.match(await page.getByTestId('score').innerText(),/16\/16/)
  assert.deepEqual(errors,[])
  console.log('No page or console errors. Live to benchmark OK.')
} catch(e){console.error(e.message);process.exitCode=1}
finally{await browser.close();server.close()}
