module.exports = {
  appId: 'io.github.danalexilewis.oozestudio',
  productName: 'Oozestudio',
  copyright: 'Apache 2.0',
  electronVersion: require('electron/package.json').version,
  directories: {
    app: 'desktop/dist/app',
    output: 'desktop/dist/release',
    buildResources: 'desktop',
  },
  icon: 'desktop/icon.png',
  asarUnpack: ['companion/**'],
  publish: null,
  win: { target: [{ target: 'nsis', arch: ['x64'] }] },
  nsis: { artifactName: 'Oozestudio-Setup.${ext}' },
  // Not signed by Apple. The "-" lets it run on Apple's own chips, which refuse unsigned programs.
  mac: {
    target: [{ target: 'dmg', arch: ['arm64'] }],
    identity: '-',
    category: 'public.app-category.utilities',
  },
  dmg: { artifactName: 'Oozestudio-Mac.${ext}' },
  linux: { target: ['dir'], category: 'Utility' },
}
