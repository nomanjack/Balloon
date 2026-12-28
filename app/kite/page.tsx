// A made-up product screen to try Kite on: a plain, believable dashboard with
// real decisions buried in it.
import { KiteMount } from './kite-mount'
import './kite-demo.css'

const STATS = [
  ['Open projects', '14'],
  ['Hours this week', '162'],
  ['Unbilled', '$8,240'],
  ['Overdue invoices', '3'],
]

const PROJECTS = [
  { name: 'Harbor rebrand', client: 'Harbor Coffee', due: '12 Jan', budget: 92, status: 'At risk', owner: 'Ines' },
  { name: 'Checkout redesign', client: 'Fathom', due: '20 Jan', budget: 48, status: 'On track', owner: 'Tomás' },
  { name: 'Annual report', client: 'Northwind', due: '9 Jan', budget: 71, status: 'Waiting on client', owner: 'Priya' },
  { name: 'Mobile onboarding', client: 'Lumen Health', due: '2 Feb', budget: 23, status: 'On track', owner: 'Ines' },
  { name: 'Packaging system', client: 'Orchard Foods', due: '6 Jan', budget: 104, status: 'Over budget', owner: 'Sam' },
]

const INVOICES = [
  ['Harbor Coffee', '$4,800', '21 days late'],
  ['Orchard Foods', '$12,150', '9 days late'],
  ['Northwind', '$2,300', '2 days late'],
]

export default function Page() {
  return (
    <div className="studio">
      <header className="bar">
        <strong className="brand">Fieldwork</strong>
        <nav aria-label="Main">
          <a href="#" aria-current="page">Overview</a>
          <a href="#">Projects</a>
          <a href="#">Time</a>
          <a href="#">Invoices</a>
        </nav>
        <button className="btn">New project</button>
      </header>
      <main>
        <h1>Overview</h1>
        <section className="stats" aria-label="This week">
          {STATS.map(([k, v]) => (
            <div className="stat" key={k}>
              <span className="stat-label">{k}</span>
              <span className="stat-value">{v}</span>
            </div>
          ))}
        </section>
        <section className="projects">
          <h2>Projects</h2>
          <table>
            <thead>
              <tr>
                <th>Project</th>
                <th>Client</th>
                <th>Owner</th>
                <th>Due</th>
                <th>Budget used</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {PROJECTS.map((p) => (
                <tr key={p.name}>
                  <td>{p.name}</td>
                  <td>{p.client}</td>
                  <td>{p.owner}</td>
                  <td>{p.due}</td>
                  <td>{p.budget}%</td>
                  <td>{p.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <section className="invoices">
          <h2>Overdue invoices</h2>
          <ul>
            {INVOICES.map(([who, amount, late]) => (
              <li key={who}>
                <span>{who}</span>
                <span>{amount}</span>
                <span className="late">{late}</span>
                <button className="btn">Send reminder</button>
              </li>
            ))}
          </ul>
        </section>
      </main>
      <KiteMount />
    </div>
  )
}
