import variant from '@jitl/quickjs-wasmfile-release-sync'
import {newQuickJSWASMModuleFromVariant, type QuickJSWASMModule} from 'quickjs-emscripten-core'
import type {Job, Result} from './index.ts'

const engine = newQuickJSWASMModuleFromVariant(variant)

// Capture intrinsics before the solution runs. Never dump guest objects into the host.
const serializer = `(() => {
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
})()`

function execute(module: QuickJSWASMModule, source: string, input: string, context: unknown): Result {
  const vm = module.newContext()
  const runtime = vm.runtime
  runtime.setMemoryLimit(16 * 1024 * 1024)
  runtime.setMaxStackSize(512 * 1024)
  try {
    const encode = vm.unwrapResult(vm.evalCode(serializer))
    try {
      const program = source + '\n;solve(' + JSON.stringify(input) + ',' +
        'JSON.parse(' + JSON.stringify(JSON.stringify(context)) + '))'
      // Charge only guest compilation, execution and serialization to this case.
      const deadline = performance.now() + 100
      let interrupted = false
      runtime.setInterruptHandler(() => interrupted ||= performance.now() > deadline)
      const compiled = vm.evalCode(program, 'solution.js', {type: 'global', compileOnly: true})
      if (compiled.error) {
        compiled.error.dispose()
        return {error: interrupted ? 'timeout' : 'syntax'}
      }
      compiled.value.dispose()
      const result = vm.evalCode(program, 'solution.js', {type: 'global'})
      if (result.error) {
        result.error.dispose()
        return {error: interrupted ? 'timeout' : 'runtime'}
      }
      try {
        const encoded = vm.callFunction(encode, vm.undefined, result.value)
        if (encoded.error) {
          encoded.error.dispose()
          return {error: interrupted ? 'timeout' : 'invalid'}
        }
        const text = encoded.value.consume(handle => vm.getString(handle))
        return text ? {value: JSON.parse(text)} : {error: 'size'}
      } finally { result.value.dispose() }
    } finally { encode.dispose() }
  } finally { vm.dispose() }
}

self.onmessage = async ({data}: MessageEvent<Job>) => {
  try {
    const module = await engine
    self.postMessage('engine-ready')
    self.postMessage(data.inputs.map(input =>
      data.sources.map(source => execute(module, source, input, data.context))))
  } catch { self.postMessage(null) }
}
