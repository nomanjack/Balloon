import assert from 'node:assert/strict'
import { test } from 'node:test'
import { checkOf, command, kindOf, pluginOf, pointers, viewOf } from '../src/kite/words.ts'

const said = (t) => pointers(t).map((p) => `${p.word}:${p.role}`)

test('pointing words, what they name, and which ones are only borrowed from', () => {
  assert.deepEqual(said('Make this table calmer, like that list'), ['this table:change', 'that list:borrow'])
  assert.deepEqual(said('move this over here'), ['this:change', 'here:change'])
  assert.deepEqual(said('make that bigger'), ['that:change'])
  assert.deepEqual(said('these cards should match those'), ['these cards:change', 'those:borrow'])
})
test('grammar is not pointing', () => {
  assert.deepEqual(said('a table that shows what is late'), [])
  assert.deepEqual(said('there is too much going on in this section'), ['this section:change'])
})
test('commands are the whole of what was said', () => {
  const takes = ['Refine', 'Rethink', 'Leap']
  const c = (t) => command(t, takes)
  assert.deepEqual(c('Next.'), { do: 'next' })
  assert.deepEqual(c('okay show me leap'), { do: 'show', take: 2 })
  assert.deepEqual(c('the second one'), { do: 'show', take: 1 })
  assert.deepEqual(c('the fifth'), { do: 'show', take: 4 })
  assert.deepEqual(c('go back to the original'), { do: 'original' })
  assert.deepEqual(c('Keep it'), { do: 'keep' })
  assert.deepEqual(c('make it red, no, never mind'), { do: 'forget' })
  for (const t of ['keep it calmer', 'keep the header but lose the rows', 'show me what is late first', 'next to the title add a date', 'undo the shadow on the cards']) assert.equal(c(t), null, t)
})
test('the job is in the words', () => {
  assert.equal(kindOf('make this calmer'), 'explore')
  assert.equal(kindOf('give me the empty and error states'), 'states')
  assert.equal(kindOf('make it work on a phone'), 'fit')
  assert.equal(kindOf('clean this up'), 'tidy')
})

test('asking to measure the page is not asking to change it', () => {
  for (const t of ['What breaks on a phone?', 'check this on mobile', 'does this page work on small screens']) assert.equal(checkOf(t), 'responsive', t)
  for (const t of ['how fast is this page', 'check the performance', 'performance stats']) assert.equal(checkOf(t), 'speed', t)
  for (const t of ['make this work on a phone', 'make this table calmer', 'show the speed of delivery first', 'add a loading state']) assert.equal(checkOf(t), null, t)
})

test('a plugin is asked for by name, its dashes spoken as spaces', () => {
  const all = [{ id: 'a', name: 'calm-tables' }, { id: 'b', name: 'calm' }]
  assert.equal(pluginOf('Use calm tables on this', all), 'a')
  assert.equal(pluginOf('redo this with the calm skill', all), 'b')
  assert.equal(pluginOf('make this calm', all), null)
})

test('looking at another size, only when that is all that was asked', () => {
  for (const [t, w] of [['Show me this on a phone', 390], ['see it at 600 pixels', 600], ['now show the page on a tablet.', 768], ['preview this design on a small phone', 320], ['back to normal', 0]]) assert.equal(viewOf(t), w, t)
  for (const t of ['show the table as cards on mobile', 'make this work on a phone', 'show me the second', 'what breaks on a phone']) assert.equal(viewOf(t), null, t)
  assert.equal(checkOf('test the responsiveness'), 'responsive')
})
