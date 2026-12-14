var e={type:`sync`,importFFI:()=>import(`./ffi-4V2b7xu3.js`).then(e=>e.QuickJSFFI),importModuleLoader:()=>import(`./emscripten-module.browser-DLULwZ0b.js`).then(e=>e.default)};async function t(e){let t=n(await e),[r,i,{QuickJSWASMModule:a}]=await Promise.all([t.importModuleLoader().then(n),t.importFFI(),import(`./module-ES6BEMUI-DJ9Lo2xZ.js`).then(n)]),o=await r();return o.type=`sync`,new a(o,new i(o))}function n(e){return e&&`default`in e&&e.default?e.default&&`default`in e.default&&e.default.default?e.default.default:e.default:e}const r=t(e);function i(e,t,n,r){let i=e.newContext(),a=i.runtime;a.setMemoryLimit(16777216),a.setMaxStackSize(524288);try{let e=i.unwrapResult(i.evalCode(`(() => {
  const stringify = JSON.stringify, finite = Number.isFinite
  return value => {
    let count = 0
    const text = stringify(value, (_, item) => {
      if (++count > 8192) throw 0
      const type = typeof item
      if (type !== 'object' && type !== 'boolean' && type !== 'string' &&
          !(type === 'number' && finite(item))) throw 0
      return item
    })
    return text.length > 32768 ? '' : text
  }
})()`));try{let o=t+`
;solve(`+JSON.stringify(n)+`,JSON.parse(`+JSON.stringify(JSON.stringify(r))+`))`,s=performance.now()+100,c=!1;a.setInterruptHandler(()=>c||(c=performance.now()>s));let l=i.evalCode(o,`solution.js`,{type:`global`,compileOnly:!0});if(l.error)return l.error.dispose(),{error:c?`timeout`:`syntax`};l.value.dispose();let u=i.evalCode(o,`solution.js`,{type:`global`});if(u.error)return u.error.dispose(),{error:c?`timeout`:`runtime`};try{let t=i.callFunction(e,i.undefined,u.value);if(t.error)return t.error.dispose(),{error:c?`timeout`:`invalid`};let n=t.value.consume(e=>i.getString(e));return n?{value:JSON.parse(n)}:{error:`size`}}finally{u.value.dispose()}}finally{e.dispose()}}finally{i.dispose()}}self.onmessage=async({data:e})=>{try{let t=await r;self.postMessage(`engine-ready`),self.postMessage(e.inputs.map(n=>e.sources.map(r=>i(t,r,n,e.context))))}catch{self.postMessage(null)}};