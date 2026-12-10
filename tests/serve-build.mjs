import { createServer } from 'node:http'
import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { resolve, sep } from 'node:path'

const root = resolve('dist')
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm' }
const prefix = '/from-zero/'

createServer(async (req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname
  if (!path.startsWith(prefix)) { res.writeHead(404).end(); return }
  const file = resolve(root, path.slice(prefix.length) || 'index.html')
  try {
    if (!file.startsWith(root + sep) || !(await stat(file)).isFile()) throw new Error('Invalid asset')
    const extension = file.slice(file.lastIndexOf('.'))
    res.writeHead(200, { 'Content-Type': mime[extension] ?? 'application/octet-stream' })
    createReadStream(file).pipe(res)
  } catch {
    res.writeHead(404).end()
  }
}).listen(4184, '127.0.0.1')
