'use client'
// Prototype only: jump to any state with mocked data. Dispatches into the same
// store as the real UI.
import { useEffect, useState, type ReactNode } from 'react'
import { useOv, type Proto, type State } from './store'
import { mockSkills } from '../../mock/skills'
import { findingsForSkill } from '../../mock/findings'
import { MONO, Z, tint } from './tokens'

const S = {
  bg: tint(MONO[100], 96),
  ink: MONO[900],
  mute: MONO[800],
  line: MONO[400],
  on: MONO[900],
}

function Opt<V extends string | number>({ label, value, options, onChange }: { label: string; value: V; options: [V, string][]; onChange: (v: V) => void }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
      <span style={{ color: S.mute }}>{label}</span>
      <div role="radiogroup" aria-label={label} style={{ display: 'flex', gap: 2, background: MONO[300], borderRadius: 7, padding: 2 }}>
        {options.map(([v, l]) => (
          <button
            key={String(v)}
            role="radio"
            aria-checked={v === value}
            onClick={() => onChange(v)}
            style={{ padding: '2px 7px', borderRadius: 5, background: v === value ? MONO[0] : 'transparent', boxShadow: v === value ? `0 1px 2px ${tint(MONO[900], 12)}` : 'none', color: v === value ? S.ink : S.mute, fontVariantNumeric: 'tabular-nums' }}
          >
            {l}
          </button>
        ))}
      </div>
    </div>
  )
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <span style={{ fontSize: 10, fontWeight: 600, letterSpacing: '.05em', textTransform: 'uppercase', color: S.mute }}>{title}</span>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>{children}</div>
    </div>
  )
}

export function StateControl() {
  const api = useOv()
  const { s, d } = api
  const [open, setOpenRaw] = useState(false)
  useEffect(() => {
    try {
      setOpenRaw(localStorage.getItem('overlay.state-control') === 'open')
    } catch {}
  }, [])
  const setOpen = (v: boolean) => {
    setOpenRaw(v)
    try {
      localStorage.setItem('overlay.state-control', v ? 'open' : 'closed')
    } catch {}
  }

  const setProto = (patch: Partial<Proto>) => {
    const skills = patch.skills !== undefined ? mockSkills(patch.skills) : undefined
    d({ type: 'proto', patch, skills })
  }
  const ensureFindings = () => {
    if (s.proto.findings === 0) setProto({ findings: 7 })
  }
  const jump = (scenario: string, patch: Partial<State>, after?: () => void) => {
    api.stopRun()
    d({ type: 'jump', scenario, patch: { flash: null, finishedNew: null, popupId: null, sub: null, undo: null, pending: null, runResult: null, ...patch } })
    after?.()
  }
  // A run needs something to run: bring back the 3-skill set if it's empty.
  const runLast = () => {
    if (api.get().skills.length === 0) setProto({ skills: 3 })
    setTimeout(() => {
      const st = api.get()
      const k = st.skills.find((x) => !x.tag) ?? st.skills[0]
      if (k) api.runSkill(k.id)
    }, 30)
  }
  const firstSkill = s.skills.find((k) => !k.tag)?.id
  const firstFinding = () => api.get().findings.find((f) => f.status !== 'dismissed')?.id
  // No agent: keep skill findings from an earlier run (2h old) so they show their age.
  const goNoAgent = () => {
    const st = api.get()
    if (!st.findings.length) {
      const k = st.skills.find((x) => x.name === 'web-design-guidelines') ?? st.skills[0]
      if (k) d({ type: 'addFindings', items: findingsForSkill(k).map((f) => ({ ...f, createdAt: Date.now() - 2 * 3600_000 })) })
    }
    d({ type: 'agent', on: false })
  }

  const J = ({ name, onClick }: { name: string; onClick: () => void }) => (
    <button
      onClick={onClick}
      style={{ padding: '3px 8px', borderRadius: 6, background: s.scenario === name ? S.on : MONO[0], color: s.scenario === name ? MONO[0] : S.ink, boxShadow: `inset 0 0 0 1px ${S.line}`, whiteSpace: 'nowrap' }}
    >
      {name}
    </button>
  )

  return (
    <div
      data-overlay="state"
      style={{
        position: 'fixed',
        top: 12,
        left: 12,
        zIndex: Z + 10,
        width: open ? 292 : 'auto',
        maxHeight: 'calc(100vh - 24px)',
        overflowY: 'auto',
        background: S.bg,
        color: S.ink,
        borderRadius: 12,
        boxShadow: `0 8px 28px ${tint(MONO[900], 14)}, inset 0 0 0 1px ${MONO[400]}`,
        fontSize: 11,
        lineHeight: '16px',
        backdropFilter: 'blur(12px)',
      }}
    >
      <button onClick={() => setOpen(!open)} aria-expanded={open} style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', padding: '8px 10px', fontWeight: 600, color: S.ink }}>
        <span style={{ width: 6, height: 6, borderRadius: '50%', background: MONO[900] }} />
        State
        <span style={{ marginLeft: 'auto', color: S.mute, fontWeight: 400 }}>{open ? s.scenario : '›'}</span>
      </button>
      {open && (
        <div style={{ padding: '2px 10px 12px', display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            <Opt label="Skills" value={s.proto.skills} options={[[0, '0'], [3, '3'], [14, '14'], [40, '40']]} onChange={(v) => setProto({ skills: v })} />
            <Opt label="Agent" value={s.agent ? 'on' : 'off'} options={[['on', 'Connected'], ['off', 'None']]} onChange={(v) => (v === 'on' ? d({ type: 'agent', on: true }) : goNoAgent())} />
            <Opt label="Run outcome" value={s.proto.outcome} options={[['success', 'Success'], ['fail', 'One fails']]} onChange={(v) => setProto({ outcome: v })} />
            <Opt label="Connect" value={s.proto.connect} options={[['works', 'Works'], ['fails', 'Fails']]} onChange={(v) => setProto({ connect: v })} />
            <Opt label="Fixes" value={s.proto.fixes} options={[['work', 'Work'], ['fail', 'Fail']]} onChange={(v) => setProto({ fixes: v })} />
            <Opt label="Findings" value={s.proto.findings} options={[['live', 'Live'], [0, '0'], [7, '7'], [60, '60']]} onChange={(v) => setProto({ findings: v })} />
          </div>

          <Group title="Notch">
            <J name="Clear" onClick={() => jump('Clear', { open: false }, () => setProto({ findings: 0 }))} />
            <J name="Findings" onClick={() => jump('Findings', { open: false }, ensureFindings)} />
            <J name="Running" onClick={() => jump('Running', { open: false, agent: true }, runLast)} />
            <J name="Run finished" onClick={() => jump('Run finished', { open: false, finishedNew: 9 }, ensureFindings)} />
            <J name="No agent" onClick={() => jump('No agent', { open: false, flash: 'noagent' }, goNoAgent)} />
          </Group>

          <Group title="Panel">
            <J name="Findings" onClick={() => jump('Panel · Findings', { open: true, section: 'findings' }, ensureFindings)} />
            <J name="All clear" onClick={() => jump('All clear', { open: true, section: 'findings' }, () => setProto({ findings: 0 }))} />
            <J name="Running" onClick={() => jump('Panel · Running', { open: true, section: 'findings', agent: true }, runLast)} />
            <J
              name="No agent"
              onClick={() =>
                jump('Panel · No agent', { open: true, section: 'findings' }, () => {
                  ensureFindings()
                  setTimeout(goNoAgent, 40)
                })
              }
            />
            <J name="Skills" onClick={() => jump('Skills', { open: true, section: 'skills' })} />
            <J name="Scanning" onClick={() => jump('Scanning', { open: true, section: 'skills' }, () => setTimeout(api.rescanSkills, 30))} />
            <J name="No skills" onClick={() => jump('No skills', { open: true, section: 'skills' }, () => setProto({ skills: 0 }))} />
            <J name="Problems" onClick={() => jump('Problems', { open: true, section: 'skills' }, () => setProto({ skills: 14 }))} />
            <J name="Skill detail" onClick={() => jump('Skill detail', { open: true, section: 'skills', sub: firstSkill ? { kind: 'skill', id: firstSkill } : null })} />
            <J name="Settings" onClick={() => jump('Settings', { open: true, section: 'settings' })} />
            <J name="Shortcuts" onClick={() => jump('Shortcuts', { open: true, section: 'settings', sub: { kind: 'shortcuts' } })} />
            <J name="Set up your agent" onClick={() => jump('Set up your agent', { open: true, section: 'settings', sub: { kind: 'setup' } })} />
          </Group>

          <Group title="Size">
            <J name="Compact" onClick={() => jump('Compact', { open: true, size: 'compact', section: 'findings' }, ensureFindings)} />
            <J name="Expanded" onClick={() => jump('Expanded', { open: true, size: 'expanded', section: 'findings' }, ensureFindings)} />
          </Group>

          <Group title="On the page">
            <J
              name="Popup"
              onClick={() =>
                jump('Popup', { open: false }, () => {
                  ensureFindings()
                  setTimeout(() => {
                    const id = firstFinding()
                    if (id) api.scrollToFinding(id)
                  }, 60)
                })
              }
            />
            <J
              name="Fixing"
              onClick={() =>
                jump('Fixing', { open: false, agent: true }, () => {
                  ensureFindings()
                  setTimeout(() => {
                    const id = firstFinding()
                    if (id) {
                      api.scrollToFinding(id)
                      setTimeout(() => api.fix(id), 500)
                    }
                  }, 60)
                })
              }
            />
            <J
              name="Thread"
              onClick={() =>
                jump('Thread', { open: false, agent: true }, () => {
                  ensureFindings()
                  setTimeout(() => {
                    const id = firstFinding()
                    if (!id) return
                    if (!api.get().findings.find((f) => f.id === id)?.thread.length) {
                      d({ type: 'reply', id, from: 'you', text: 'Is this intentional on the hero?' })
                      d({ type: 'reply', id, from: 'agent', text: 'No. The hero subtitle inherits #a3a3a3 from the muted token. I can switch it to the body token.' })
                    }
                    api.scrollToFinding(id)
                  }, 60)
                })
              }
            />
            <J name="Pins off" onClick={() => jump('Pins off', { settings: { ...s.settings, livePins: 'off' } })} />
            <J name="Pins on" onClick={() => jump('Pins on', { settings: { ...s.settings, livePins: 'all' } })} />
          </Group>
          <span style={{ color: S.mute }}>Keys: 1 2 3 , · Esc · ⌥R · expanded: ↑↓ F D R</span>
        </div>
      )}
    </div>
  )
}

