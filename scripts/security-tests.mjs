import { existsSync, readdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { spawn, spawnSync } from 'node:child_process'

// Only this child process uses the selected JDK; system settings remain unchanged.
const candidates = [process.env.BUDGETIT_JAVA_HOME, process.env.JAVA_HOME]
if (process.platform === 'win32') {
  const root = join(process.env.ProgramFiles || 'C:/Program Files', 'Java')
  if (existsSync(root)) candidates.push(...readdirSync(root).filter((name) => /^jdk-(2[1-9]|[3-9]\d)/.test(name)).sort().map((name) => join(root, name)))
}
let javaHome
for (const candidate of candidates.filter(Boolean)) {
  const java = join(candidate, 'bin', process.platform === 'win32' ? 'java.exe' : 'java')
  if (!existsSync(java)) continue
  const probe = spawnSync(java, ['-version'], { encoding: 'utf8', timeout: 10000, windowsHide: true })
  const major = Number(`${probe.stderr}${probe.stdout}`.match(/version "(\d+)/)?.[1])
  if (probe.status === 0 && major >= 21) { javaHome = candidate; break }
}
if (!javaHome) {
  console.error('A working JDK 21+ is required. Set BUDGETIT_JAVA_HOME to its directory; see README.md.')
  process.exit(1)
}
const require = createRequire(import.meta.url)
const cli = join(dirname(require.resolve('firebase-tools/package.json')), 'lib/bin/firebase.js')
const command = 'node --experimental-strip-types --test --test-concurrency=1 tests/security/firestore.test.ts tests/security/account-flow.test.ts'
const serve = process.argv.includes('--serve')
const child = spawn(process.execPath, [cli, serve ? 'emulators:start' : 'emulators:exec', '--project', 'demo-budgetit', '--config', 'firebase.json', '--only', 'auth,firestore', ...(serve ? [] : [command])], {
  stdio: 'inherit', windowsHide: true,
  env: { ...process.env, JAVA_HOME: javaHome, PATH: `${join(javaHome, 'bin')}${process.platform === 'win32' ? ';' : ':'}${process.env.PATH}`, CI: 'true', FIREBASE_CLI_DISABLE_UPDATE_CHECK: 'true' },
})
child.on('error', (error) => { console.error(error.message); process.exitCode = 1 })
child.on('exit', (code) => { process.exitCode = code ?? 1 })
