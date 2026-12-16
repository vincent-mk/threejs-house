import { test } from 'node:test'
import assert from 'node:assert/strict'
import { model, rooms, unwrap, atlas } from '../src/model.js'
import { roomAt } from '../src/ui.js'
import { navigation } from '../src/navigation.js'
import { existsSync } from 'node:fs'

const house = model()
const nav = navigation(house.colliders)
const spots = rooms.map(([name, x, z]) => ({ name, x, z }))

test('All viewpoints have a thumbnail, correct zone and collision clearance', () => {
  for (const [i, { name, x, z }] of spots.entries()) {
    assert.ok(existsSync('public/rooms/' + i + '.webp'))
    assert.equal(roomAt(x, z), i, name)
    assert.ok(nav.clear(x, z), name)
  }
})
test('A walking route exists in both directions between every pair of viewpoints', () => {
  for (const from of spots)
    for (const to of spots) {
      if (from === to) continue
      const path = nav.route(from, to)
      assert.deepEqual(path.at(-1), to, from.name + ' → ' + to.name)
      let prev = from
      for (const p of path) {
        assert.ok(nav.line(prev, p))
        prev = p
      }
    }
})
test('Large deltas cannot tunnel through walls, glazing or furniture', () => {
  const player = { x: 0, z: 11.12 }
  nav.move(player, 0, -5)
  assert.ok(player.z > 9.3)
  nav.move(player, 0, 4)
  assert.ok(player.z < 11.4)
  nav.move(player, 8, 0)
  assert.ok(player.x < 2.31)
  assert.ok(nav.clear(player.x, player.z))
  assert.equal(nav.clear(0, 13.2), false)
  assert.equal(nav.clear(0, 4.547), false)
})
test('Light atlas is complete and in bounds', () => {
  const charts = unwrap(house.parts)
  assert.ok(charts.length > 1000)
  for (const c of charts) assert.ok(c.x + c.w <= atlas && c.y + c.h <= atlas)
  for (const { g } of house.parts) {
    const uv = g.attributes.uv1
    assert.equal(uv.count, g.attributes.position.count)
    assert.ok(uv.array.every((x) => x >= 0 && x <= 1))
  }
})

test('GitHub Pages serves a self-contained production entry', async () => {
  const { readFileSync } = await import('node:fs')
  const html = readFileSync('index.html', 'utf8')
  assert.doesNotMatch(html, /<(?:script|img|link)\b[^>]+(?:src|href)="(?!data:)/i)
  assert.ok(html.includes('<style>'))
  assert.ok(html.includes('window.houseImages='))
  assert.ok(html.includes('"maps/light.webp":"data:image/webp;base64,'))
})
