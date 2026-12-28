// A lo-fi screen to try Kite on: Balloon's placeholder bars and blocks, no
// copy. What each part is lives in its label, for screen readers and designers.
import { KiteMount } from './kite-mount'
import './kite-demo.css'

const Bar = ({ w, tone }: { w: number; tone?: 'strong' | 'big' }) => <i className={tone} style={{ width: w }} />

const COLUMNS = ['Project', 'Client', 'Owner', 'Due', 'Budget used', 'Status']
const ROWS = [
  [128, 88, 40, 44, 32, 56],
  [152, 56, 52, 48, 28, 64],
  [104, 80, 44, 40, 32, 112],
  [140, 96, 40, 44, 28, 64],
  [120, 104, 36, 40, 36, 84],
]

export default function Page() {
  return (
    <div className="lofi">
      <header aria-label="Top bar">
        <Bar w={72} tone="strong" />
        <nav aria-label="Main navigation">
          {[56, 52, 36, 56].map((w, i) => (
            <Bar key={i} w={w} tone={i ? undefined : 'strong'} />
          ))}
        </nav>
        <button aria-label="New project" />
      </header>
      <main aria-label="Projects overview">
        <Bar w={168} tone="big" />
        <section className="stats" aria-label="This week in numbers">
          {['Open projects', 'Hours this week', 'Unbilled', 'Overdue invoices'].map((k, i) => (
            <div className="stat" key={k} role="group" aria-label={k}>
              <Bar w={[84, 96, 56, 104][i]} />
              <Bar w={[36, 52, 88, 24][i]} tone="big" />
            </div>
          ))}
        </section>
        <section aria-label="Projects">
          <Bar w={80} tone="strong" />
          <table aria-label="Projects table">
            <thead>
              <tr>
                {COLUMNS.map((c) => (
                  <th key={c} aria-label={c}>
                    <Bar w={48} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ROWS.map((r, i) => (
                <tr key={i}>
                  {r.map((w, j) => (
                    <td key={j}>
                      <Bar w={w} tone={j ? undefined : 'strong'} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <section aria-label="Overdue invoices">
          <Bar w={128} tone="strong" />
          <ul aria-label="Overdue invoices list">
            {[112, 120, 80].map((w, i) => (
              <li key={i} aria-label="Overdue invoice: client, amount, days late">
                <Bar w={w} tone="strong" />
                <Bar w={52} />
                <Bar w={76} />
                <button aria-label="Send reminder" />
              </li>
            ))}
          </ul>
        </section>
      </main>
      <KiteMount />
    </div>
  )
}
