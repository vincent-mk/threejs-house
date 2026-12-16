import fs from 'node:fs'
import { model, unwrap, atlas } from '../src/model.js'

fs.mkdirSync('.bake', { recursive: true })
const { parts, lights, windows } = model(),
  charts = unwrap(parts)
let v = [],
  indices = [],
  vertices = [],
  faces = []
for (const { g, m, charts: c } of parts) {
  const { position: p, normal, uv1 } = g.attributes
  const start = v.length / 3
  g.start = start
  v.push(...p.array)
  if (!['glass', 'lamp', 'led'].includes(m)) for (const i of g.index.array) indices.push(start + i)
  if (!c)
    for (let i = 0; i < p.count; i++)
      vertices.push(Math.floor(uv1.getX(i) * atlas), Math.floor((1 - uv1.getY(i)) * atlas), start + i)
}
const normals = new Float32Array(v.length)
for (const { g } of parts) normals.set(g.attributes.normal.array, g.start * 3)
for (const { x, y, w, h, n, g, f } of charts) faces.push(x, y, w, h, n, g.start + f * (n + 1) ** 2)
for (const [name, array, Type] of [
  ['v', v, Float32Array],
  ['normals', normals, Float32Array],
  ['tri', indices, Uint32Array],
  ['vertices', vertices, Uint32Array],
  ['charts', faces, Uint32Array],
  ['windows', windows.flat(), Float32Array],
  ['lights', lights.flat(), Float32Array],
])
  fs.writeFileSync('.bake/' + name, new Type(array))
console.log('Atlas rows', charts.at(-1).y, 'triangles', indices.length / 3)
