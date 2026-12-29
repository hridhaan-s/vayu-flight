import {build} from './blocks.js'

self.onmessage = async e => {
  const job = e.data
  try {
    const out = await build(job), transfer = out.transfer
    delete out.transfer
    self.postMessage({id: job.id, out}, transfer)
  } catch (err) {
    self.postMessage({id: job.id, error: String(err && err.message || err)})
  }
}
