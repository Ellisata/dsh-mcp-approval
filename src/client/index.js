import { ENTRY_ID } from './constants.js'
import { defineClientModule } from './host-adapter.js'
import { initRuntime } from './runtime.js'
import { plugin } from './app.js'

defineClientModule({
  id: ENTRY_ID,
  initRuntime,
  createPlugin: () => plugin,
})
