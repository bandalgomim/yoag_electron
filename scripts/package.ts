// bun run package: the Windows app in release/yoag-win32-x64/yoag.exe. Close yoag first, or build it
// beside the running one with `bun run package release-new` and swap the folders later.
import { packager } from '@electron/packager'
import path from 'node:path'

const root = path.resolve(import.meta.dir, '..')
const KEEP = ['', '/package.json', '/dist', '/dist/main.js', '/assets', '/assets/icon.ico']

const [folder] = await packager({
  dir: root,
  out: path.join(root, process.argv[2] ?? 'release'),
  name: 'yoag',
  platform: 'win32',
  arch: 'x64',
  icon: path.join(root, 'assets', 'icon.ico'),
  asar: true,
  overwrite: true,
  prune: false, // main.js is one bundled file: no packages go in
  ignore: (file: string) => !KEEP.includes(file.replaceAll('\\', '/')),
})
console.log(folder)
