// Stands in for `claude -p` in the tests. What it does is in the prompt it's sent.
import { writeFileSync } from 'node:fs'
let prompt = ''
for await (const c of process.stdin) prompt += c
const say = (m) => process.stdout.write(JSON.stringify(m) + '\n')
const tools = process.argv[process.argv.indexOf('--tools') + 1]
if (prompt.includes('HANG')) await new Promise((r) => setTimeout(r, 60_000))
if (prompt.includes('BREAK')) {
  process.stderr.write('Not logged in\n')
  process.exit(1)
}
if (tools.includes('Edit')) {
  for (const [f, body] of [['page.txt', 'new design\n'], ['added.txt', 'added\n']]) {
    say({ type: 'assistant', message: { content: [{ type: 'tool_use', name: 'Write', input: { file_path: `${process.cwd()}/${f}` } }] } })
    writeFileSync(f, body)
  }
  say({ type: 'result', is_error: false, structured_output: { done: true, summary: 'Built it.' } })
} else say({ type: 'result', is_error: false, structured_output: { title: 'A title', why: `tools:${tools}`, html: '<p>hi</p>', css: '' } })
