const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('oozestudio', {
  state: () => ipcRenderer.invoke('state'),
  watch: (changed) => ipcRenderer.on('state', (event, state) => changed(state)),
  logs: () => ipcRenderer.invoke('logs'),
  async run(command, value) {
    const problem = await ipcRenderer.invoke('run', command, value)
    if (problem) throw Error(problem)
  },
})
