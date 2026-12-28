// Builds what npm ships: the overlay as one file, without the demo (see src/overlay/demo.ts).
import { build } from 'esbuild'
import { readFileSync, rmSync, writeFileSync } from 'node:fs'

const pkg = JSON.parse(readFileSync('package.json', 'utf8'))
rmSync('dist', { recursive: true, force: true })

const bundle = (entry, outfile) => build({
  entryPoints: [entry],
  outfile,
  bundle: true,
  format: 'esm',
  target: 'es2022',
  jsx: 'automatic',
  minify: true,
  external: ['react', 'react-dom', 'react/jsx-runtime'],
  banner: { js: "'use client';" },
  define: {
    DEMO: 'false',
    PACKAGE: JSON.stringify(pkg.name),
    // Your bundler decides this one.
    'process.env.NODE_ENV': 'process.env.NODE_ENV',
    'process.env.NEXT_PUBLIC_BALLOON_ROOT': 'undefined',
    'process.env.NEXT_PUBLIC_BALLOON_PORT': 'undefined',
    'process.env.NEXT_PUBLIC_OVERLAY_PORT': 'undefined',
  },
  // The demo comes out: the code behind DEMO, and the files only it uses.
  plugins: [
    {
      name: 'no-demo',
      setup(b) {
        b.onLoad({ filter: /\/(mock\/(skills|findings)\.ts|src\/overlay\/(StateControl|scenarios)\.tsx)$/ }, () => ({
          contents: ['mockSkills', 'findingsForSkill', 'presetFindings', 'StateControl', 'ScenarioDriver'].map((n) => `export const ${n} = undefined`).join('\n'),
        }))
        // Without its import, DEMO is the constant in "define" above, and esbuild drops the code behind it.
        b.onLoad({ filter: /src\/(overlay|kite)\/[a-zA-Z]+\.tsx?$/ }, ({ path }) => ({
          contents: readFileSync(path, 'utf8').replace(/^import \{ DEMO(, PACKAGE)? \} from '(\.|\.\.\/overlay)\/demo'$/m, ''),
          loader: path.endsWith('x') ? 'tsx' : 'ts',
        }))
      },
    },
  ],
  metafile: true,
})
const out = await bundle('src/index.tsx', 'dist/index.js')
await bundle('src/kite.tsx', 'dist/kite.js')

// The demo must not ship: a stand-in agent would claim fixes that never happened.
const js = readFileSync('dist/index.js', 'utf8')
const inputs = Object.keys(out.metafile.inputs)
const has = (t) => js.includes(t) || js.includes(t.replace('’', '\\u2019'))
const leaked = [...inputs.filter((f) => /agentation|central/i.test(f)), ...['/api/skill', 'find this rule in app/page.tsx', 'emil-design-eng', 'URLSearchParams(window.location', 'Want me to fix it?', '.cta-secondary', 'Couldn’t read its SKILL.md'].filter(has)]
if (/process\.env\.(?!NODE_ENV)/.test(js)) leaked.push('an env variable your bundler may not fill in')
if (leaked.length) {
  console.error(`Demo code in the build: ${leaked.join(', ')}`)
  process.exit(1)
}

// What production builds get.
writeFileSync('dist/off.js', "'use client';\nexport function Balloon() {\n  return null\n}\n")
writeFileSync(
  'dist/index.d.ts',
  `export interface BalloonProps {
  /** The port your agent's Balloon server listens on, when you changed it with BALLOON_PORT. Default 4848. */
  port?: number
}
/** Mount once, anywhere in your app. A development tool: it renders nothing in production. */
export declare function Balloon(props: BalloonProps): import('react').ReactElement | null
`,
)
writeFileSync('dist/kite-off.js', "'use client';\nexport function Kite() {\n  return null\n}\n")
writeFileSync(
  'dist/kite.d.ts',
  `export interface KiteProps {
  /** The port your Kite server listens on, when you changed it with KITE_PORT. Default 4849. */
  port?: number
}
/** Mount once, anywhere in your app. A development tool: it renders nothing in production. */
export declare function Kite(props: KiteProps): import('react').ReactElement | null
`,
)
writeFileSync('dist/THIRD-PARTY-LICENSES.txt', `Kubai Icons (https://icons.kubai.design)\n\n${readFileSync('node_modules/kubai-icons-react/LICENSE', 'utf8')}`)
console.log(`dist/index.js  ${(js.length / 1024).toFixed(0)} KB`)
