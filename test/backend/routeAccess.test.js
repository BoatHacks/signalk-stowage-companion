const test = require('node:test')
const assert = require('node:assert')
const express = require('express')

const pluginFactory = require('../../plugin/index.js')

// Mimics Signal K server's PluginRouter: routes registered through
// router.access(level) are recorded with that level, plain ones as admin.
function recordingRouter () {
  const router = express.Router()
  const levels = {}
  const plain = {}
  for (const m of ['get', 'post', 'put', 'patch', 'delete']) {
    plain[m] = router[m].bind(router)
    router[m] = (path, ...handlers) => {
      levels[m.toUpperCase() + ' ' + path] = 'admin'
      return plain[m](path, ...handlers)
    }
  }
  router.access = (level) => {
    const registrar = {}
    for (const m of ['get', 'post', 'put', 'patch', 'delete']) {
      registrar[m] = (path, ...handlers) => {
        levels[m.toUpperCase() + ' ' + path] = level
        plain[m](path, ...handlers)
        return registrar
      }
    }
    return registrar
  }
  return { router, levels }
}

test('routes are registered at readonly/readwrite, none admin-only', () => {
  const plugin = pluginFactory({ debug: () => {}, error: () => {} })
  const { router, levels } = recordingRouter()
  plugin.registerWithRouter(router)
  assert.deepStrictEqual(levels, {
    'GET /status': 'readonly',
    'POST /status/refresh': 'readwrite',
    'POST /identify/barcode': 'readwrite',
    'POST /identify/manual': 'readwrite',
    'GET /identify/manual/fetch': 'readwrite',
    'GET /wasm/zxing_reader.wasm': 'readonly'
  })
})
