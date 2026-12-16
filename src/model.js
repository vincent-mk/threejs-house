import * as T from 'three'

// Dimensions are in metres. +Z points towards the terrace.
export const rooms = [
  ['客厅', 0.09, 11.135, -0.12, 6.9, 1.414, -0.086],
  ['餐厅', 1.6, 6.59, -0.36, 4.18, 1.52, -0.18],
  ['厨房', 0.22, 3.27, 0, 0, 1.48, -0.09],
  ['主卧', 3.15, 7.81, 4.72, 9.74, 1.5, -0.14],
  ['书房', 2.95, 2.95, 4.65, 1.21, 1.53, -0.16],
  ['次卧', -3.07, 7.88, -4.69, 9.74, 1.48, -0.14],
  ['客卧', -3.05, 3.14, -4.82, 1.78, 1.49, -0.15],
  ['主卫', 3.82, 6.2, 4.98, 5.31, 1.5, -0.17],
  ['客卫', -3.82, 6.2, -4.88, 5.03, 1.5, -0.17],
  ['阳台', 1.63, 11.85, -0.78, 12.42, 1.45, -0.24],
  ['玄关', 5.64, 3.89, 0, 4.25, 1.52, -0.12],
]
export const paints = {
  wall: [0xfff4e7, 'plaster'],
  trim: [0xfff9f2],
  ceiling: [0xfff5e8],
  floor: [0xffeed8, 'floor', 0.44],
  wood: [0xc78f65, 'wood', 0.42],
  darkwood: [0x966644, 'wood', 0.49],
  oak: [0xe8bd96, 'wood', 0.48],
  rug: [0xd6c6b1, 'rug'],
  cloth: [0xfff0da, 'linen'],
  linen: [0xfff7ea, 'linen'],
  taupe: [0x957966, 'linen'],
  sand: [0xc3a990, 'linen'],
  olive: [0x747567, 'linen'],
  bark: [0x705649, 'linen'],
  tile: [0xf3eee9, 'stone', 0.39],
  stone: [0xfff8ee, 'stone', 0.34],
  art: [0xffffff, 'art'],
  print: [0xffffff, 'print'],
  ink: [0x24201d, null, 0.42, 0.22],
  black: [0x100e0e, null, 0.3],
  brass: [0xd29b58, null, 0.29, 0.72],
  steel: [0xc6bfb6, null, 0.22, 0.86],
  fridge: [0x696665, null, 0.27, 0.66],
  ceramic: [0xfffbef, null, 0.25],
  pottery: [0x63574a, 'plaster'],
  moss: [0x697434],
  green: [0x455029],
  sage: [0xa3a364],
  lamp: [0xffdfae],
  led: [0xffedd6],
  screen: [0x191719, null, 0.14, 0.25],
  glass: [0xdff2ee, null, 0.1],
  mirror: [0xd4d2cc, null, 0.05, 0.95],
}
export const atlas = 4096
export function model() {
  let seed = 18
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const parts = [],
    colliders = [],
    walls = [],
    lights = [],
    windows = []
  const pi = Math.PI,
    V = T.Vector3
  let transform = new T.Matrix4()
  function at(x, y, z, a, fn) {
    const saved = transform
    transform = saved.clone().multiply(new T.Matrix4().makeRotationY(a).setPosition(x, y, z))
    fn()
    transform = saved
  }
  function point(x, y, z) {
    return new V(x, y, z).applyMatrix4(transform)
  }
  function bounds(x, z, w, d, wall = false) {
    const p = point(x - w / 2, 0, z - d / 2),
      q = point(x + w / 2, 0, z + d / 2)
    const rect = [Math.min(p.x, q.x), Math.min(p.z, q.z), Math.max(p.x, q.x), Math.max(p.z, q.z)]
    colliders.push(rect)
    if (wall) walls.push(rect)
  }
  function light(x, y, z, intensity, type = 0) {
    lights.push([...point(x, y, z).toArray(), intensity, type])
  }
  function add(g, m, x, y, z, rot, charts = false) {
    if (rot) g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(...rot)))
    g.translate(x, y, z).applyMatrix4(transform)
    parts.push({ g, m, charts })
  }
  // Rounded solids retain six rectangular UV charts for the light baker.
  function box(m, x, y, z, w, h, d, r = 0, rot = null, puff = 0) {
    const n = puff ? 14 : r ? 6 : 1,
      g = new T.BoxGeometry(w, h, d, n, n, n)
    const { position: p, uv } = g.attributes,
      dims = [w, h, d],
      size = (n + 1) ** 2
    const tex = paints[m][1],
      shift = rand()
    for (let i = 0; i < p.count; i++) {
      const face = Math.floor(i / size),
        axis = face >> 1
      const a = axis === 0 ? d : w,
        b = axis === 1 ? d : h,
        u = uv.getX(i),
        v = uv.getY(i)
      if (tex && tex !== 'art' && tex !== 'print') {
        let s =
          tex === 'wood' ? 1.65 : tex === 'floor' ? 3.2 : tex === 'stone' ? 1.6 : tex === 'plaster' ? 1.1 : 0.53
        let U = (u * a) / s,
          V = (v * b) / s
        if (tex === 'wood' && a > b) [U, V] = [V, U]
        if (tex === 'floor') {
          U += x / s - a / s / 2
          V += -z / s - b / s / 2
        } else {
          U += shift
          V += shift * 0.31
        }
        uv.setXY(i, U, V)
      }
      if (!r) continue
      const xyz = [p.getX(i), p.getY(i), p.getZ(i)]
      const radius = Math.min(r, w * 0.49, h * 0.49, d * 0.49)
      // Concentrate samples at edges for hard joinery.
      if (!puff)
        for (let j = 0; j < 3; j++) {
          const t = (xyz[j] * 2) / dims[j]
          if (j !== axis && Math.abs(t) > 0.1)
            xyz[j] = Math.sign(t) * (dims[j] * 0.5 - (1 - Math.abs(t)) * 1.55 * radius)
        }
      const core = xyz.map((v, j) => Math.sign(v) * Math.min(Math.abs(v), dims[j] / 2 - radius))
      const normal = xyz.map((v, j) => v - core[j]),
        len = Math.hypot(...normal)
      for (let j = 0; j < 3; j++) {
        const j1 = (j + 1) % 3,
          j2 = (j + 2) % 3
        const a = (xyz[j1] * 2) / dims[j1],
          b = (xyz[j2] * 2) / dims[j2]
        const bulge = puff * (1 - a * a) * (1 - b * b)
        const tuck = puff * 0.064 * (Math.sin(a * 21 + b * 4) + Math.sin(b * 29 - a * 5)) * (a * a + b * b)
        xyz[j] = core[j] + (normal[j] / len) * (radius + bulge + tuck)
      }
      p.setXYZ(i, ...xyz)
    }
    if (r) g.computeVertexNormals()
    add(g, m, x, y, z, rot, { n, dims })
  }
  function cyl(m, x, y, z, r, h, top = r, rot = null, N = 24) {
    add(new T.CylinderGeometry(top, r, h, N), m, x, y, z, rot)
  }
  function ball(m, x, y, z, w, h = w, d = w, rot = null, N = 16) {
    add(new T.SphereGeometry(1, N, Math.ceil(N * 0.7)).scale(w, h, d), m, x, y, z, rot)
  }
  function rod(m, x, y, z, X, Y, Z, r, r2 = r) {
    const dir = new V(X - x, Y - y, Z - z),
      g = new T.CylinderGeometry(r2, r, dir.length(), 10)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new V(0, 1, 0), dir.normalize()))
    add(g, m, (x + X) / 2, (y + Y) / 2, (z + Z) / 2)
  }
  const H = 2.85
  function wall(x, z, w, d) {
    box('wall', x, H / 2, z, w, H, d)
    box('trim', x, 0.049, z, w + 0.022, 0.098, d + 0.022, 0.004)
    bounds(x, z, w, d, true)
  }
  const wx = (a, b, z) => wall((a + b) / 2, z, b - a, 0.15),
    wz = (x, a, b) => wall(x, (a + b) / 2, 0.15, b - a)
  function door(x, z, w = 1, a = 0, hinge = 1) {
    at(x, 0, z, a, () => {
      box('wall', 0, (H + 2.3) / 2, 0, w, H - 2.3, 0.15)
      for (const s of [-1, 1]) box('wood', s * (w / 2 - 0.015), 1.17, 0, 0.075, 2.34, 0.196, 0.005)
      box('wood', 0, 2.305, 0, w + 0.04, 0.07, 0.196, 0.006)
      at(hinge * (-w / 2 + 0.065), 0, 0, pi / 2, () => {
        box('wood', w * 0.437, 1.13, 0, w * 0.875, 2.235, 0.047, 0.009)
        bounds(w * 0.437, 0, w * 0.875, 0.05)
        for (let s of [-1, 1]) {
          cyl('steel', w * 0.77, 1, s * 0.033, 0.031, 0.023, 0.031, [pi / 2, 0, 0])
          box('steel', w * 0.72, 1, s * 0.072, 0.14, 0.024, 0.022, 0.008)
          rod('steel', w * 0.77, 1, s * 0.072, w * 0.77, 1, 0, 0.011)
        }
      })
    })
  }
  function windowUnit(x, z, w, sill, a = 0) {
    at(x, 0, z, a, () => {
      const top = 2.53,
        h = top - sill
      if (sill) box('wall', 0, sill / 2, 0, w, sill, 0.16)
      box('wall', 0, (H + top) / 2, 0, w, H - top, 0.16)
      bounds(0, 0, w, 0.14, true)
      windows.push([...point(0, (sill + top) / 2, 0).toArray(), w, h, a])
      for (let side of [-1, 1]) {
        box('ink', side * (w / 2 - 0.038), sill + h / 2, 0, 0.076, h, 0.11)
        box('ink', 0, sill + ((side + 1) * h) / 2, 0, w, 0.085, 0.12)
      }
      for (let xx of w > 2.4 ? [-w * 0.247, w * 0.247] : [0]) box('ink', xx, sill + h / 2, 0, 0.042, h, 0.083)
      box('stone', 0, sill - 0.03, 0, w, 0.075, 0.245, 0.008)
    })
  }
  box('floor', 0, -0.065, 5.7, 12.4, 0.13, 11.4)
  box('ceiling', 0, H + 0.08, 5.7, 12.4, 0.16, 11.55)
  for (const z of [0, 11.4]) {
    wx(-6.2, -5.58, z)
    windowUnit(-4.55, z, 2.06, 0.76)
    wx(-3.52, z ? -1.98 : -1.49, z)
    if (!z) windowUnit(0, 0, 2.98, 0.94)
    else {
      windowUnit(-0.69, z, 2.58, 0.035)
      box('ink', 1.24, 2.54, z, 1.28, 0.08, 0.115)
      box('wall', 1.24, 2.74, z, 1.28, 0.32, 0.15)
    }
    wx(z ? 1.88 : 1.49, 3.52, z)
    windowUnit(4.55, z, 2.06, 0.76)
    wx(5.58, 6.2, z)
  }
  for (const s of [-1, 1]) {
    wz(s * 6.12, 0, 4.82)
    windowUnit(6.12 * s, 5.35, 1.06, 1.41, pi / 2)
    wz(6.12 * s, 5.88, 11.42)
    wz(s * 2.31, 0, 3.14)
    wz(s * 2.31, 6.56, 11.42)
    const z = s < 0 ? 3.7 : 4.65
    wz(s * 3.53, z, 5.72)
    wz(s * 3.53, 6.72, 7.04)
    wx(s < 0 ? -6.12 : 3.53, s < 0 ? -3.53 : 6.12, z)
    wx(s < 0 ? -6.12 : 3.53, s < 0 ? -3.53 : 6.12, 7)
    door(3.53 * s, 6.22, 1, (-s * pi) / 2, -s)
    door(2.92 * s, 7, 1.22, pi, -s)
  }
  wz(-2.31, 3.14, 3.78)
  door(-2.92, 3.7, 1.22, 0, -1)
  wx(3.39, 6.12, 3.14)
  door(2.85, 3.14, 1.08)
  wx(2.31, 3.53, 4.65)
  wz(2.31, 4.65, 5.33)
  wx(-2.31, -1.52, 3.14)
  wx(1.52, 2.31, 3.14)
  box('wall', 0, 2.63, 3.14, 3.04, 0.44, 0.15)
  box('darkwood', 5.995, 1.16, 3.9, 0.12, 2.32, 1.22, 0.012)
  box('wood', 5.924, 1.14, 3.9, 0.035, 2.23, 1.11, 0.009)
  box('brass', 5.87, 1.13, 4.3, 0.064, 0.43, 0.035, 0.008)
  // Coffers, indirect lighting and recessed spots.
  function ceiling(x, z, w, d) {
    at(x, 0, z, 0, () => {
      for (let s of [-1, 1]) {
        for (let i of [0, 1])
          at(i ? 0 : s * (w / 2 - 0.19), 0, i ? s * (d / 2 - 0.19) : 0, i ? pi / 2 : 0, () => {
            const length = i ? w - 0.76 : d
            box('wall', 0, 2.676, 0, 0.38, 0.108, length)
            box('led', -s * 0.165, 2.74, 0, 0.038, 0.022, length)
            for (let j = 0; j < Math.ceil(length / 0.45); j++)
              light(-s * 0.17, 2.755, ((j + 0.5) * length) / Math.ceil(length / 0.45) - length * 0.5, 0.36, 2)
          })
      }
      for (let i = -1; i <= 1; i++)
        for (let s of [-1, 1]) {
          const xx = s * (w * 0.5 - 0.71),
            zz = i * (d / 2 - 0.78)
          cyl('trim', xx, 2.844, zz, 0.068, 0.02)
          cyl('led', xx, 2.831, zz, 0.048, 0.011)
          light(xx, 2.8, zz, 0.79, 1)
        }
    })
  }
  ceiling(0, 8.36, 4.54, 5.92)
  ceiling(0, 4.29, 4.54, 2.07)
  ceiling(0, 1.54, 4.54, 3)
  for (let s of [-1, 1]) {
    ceiling(4.21 * s, 9.2, 3.72, 4.27)
    ceiling(4.21 * s, s < 0 ? 1.85 : 1.57, 3.72, s < 0 ? 3.55 : 3.02)
    for (let z of [4.15, 6.17]) {
      cyl('led', s * 2.91, 2.84, z, 0.055, 0.02)
      light(s * 2.91, 2.78, z, 1, 1)
    }
  }
  light(4.73, 2.7, 3.9, 1, 1)
  function plant(x, y, z, k = 1, tall = false) {
    at(x, y, z, 0, () => {
      cyl('pottery', 0, 0.082 * k, 0, 0.091 * k, 0.164 * k, 0.123 * k)
      cyl('ink', 0, 0.166 * k, 0, 0.112 * k, 0.006)
      cyl('pottery', 0, 0.157 * k, 0, 0.128 * k, 0.019 * k)
      const n = tall ? 19 : 11
      for (let i = 0; i < n; i++) {
        let a = i * 2.4,
          h = (tall ? 0.35 + rand() * 0.49 : 0.14 + rand() * 0.19) * k
        let dx = Math.sin(a) * k * (tall ? 0.244 : 0.14),
          dz = Math.cos(a) * k * (tall ? 0.244 : 0.14)
        rod('green', 0, 0.16 * k, 0, dx, h + 0.16 * k, dz, 0.003 * k, 0.001 * k)
        for (let j = 0; j < 7; j++) {
          const t = 0.32 + j * 0.109,
            b = a + j * 2.41,
            L = (tall ? 0.078 : 0.048) * k * (0.6 + rand() * 0.6)
          ball(
            ['green', 'moss', 'sage'][Math.floor(rand() * 3)],
            dx * t + Math.sin(b) * L * 0.69,
            0.16 * k + h * t + L * 0.31,
            dz * t + Math.cos(b) * L * 0.69,
            L * 0.42,
            L,
            0.008 * k,
            [1.1, b, 0, 'YXZ'],
            7,
          )
        }
      }
    })
  }
  function art(x, y, z, w, h, a = 0, kind = 'art') {
    at(x, y, z, a, () => {
      box('darkwood', 0, 0, 0, w, h, 0.047, 0.006)
      box(kind, 0, 0, 0.025, w - 0.042, h - 0.042, 0.008)
    })
  }
  function books(x, y, z, k = 1) {
    for (let i = 0; i < 3; i++)
      at(x, y + 0.015 * k + i * 0.03 * k, z, i * 0.12, () => {
        box(i === 1 ? 'bark' : 'linen', 0, 0, 0, 0.32 * k, 0.029 * k, 0.23 * k)
        if (i === 2) box('print', 0, 0.016 * k, 0, 0.286 * k, 0.002, 0.207 * k)
      })
  }
  function lamp(x, y, z) {
    at(x, y, z, 0, () => {
      cyl('brass', 0, 0.019, 0, 0.109, 0.038)
      ball('brass', 0, 0.133, 0, 0.124, 0.119, 0.124)
      cyl('brass', 0, 0.256, 0, 0.025, 0.086)
      cyl('lamp', 0, 0.389, 0, 0.19, 0.229, 0.151)
      for (let s of [-1, 1]) cyl('brass', 0, 0.389 + s * 0.115, 0, s < 0 ? 0.191 : 0.153, 0.004)
      light(0, 0.39, 0, 0.27)
    })
  }
  function cabinet(x, z, w = 0.59) {
    bounds(x, z, w, 0.5)
    box('darkwood', x, 0.278, z, w - 0.046, 0.51, 0.46, 0.008)
    box('wood', x, 0.55, z, w, 0.044, 0.5, 0.008)
    for (let i of [0, 1]) {
      box('wood', x, 0.19 + i * 0.213, z + 0.237, w - 0.052, 0.21, 0.034, 0.004)
      box('brass', x, 0.214 + i * 0.213, z + 0.262, 0.135, 0.013, 0.022)
    }
  }
  function carpet(x, z, w, d) {
    box('rug', x, 0.012, z, w, 0.023, d, 0.01)
    for (let s of [-1, 1]) {
      box('sand', x + s * (w / 2 - 0.055), 0.024, z, 0.012, 0.002, d - 0.102)
      box('sand', x, 0.024, z + s * (d / 2 - 0.055), w - 0.104, 0.002, 0.012)
    }
  }
  function sofa(x, z, w, a, n) {
    at(x, 0, z, a, () => {
      bounds(0, 0, w, 0.91)
      for (let s of [-1, 1])
        for (let t of [-1, 1]) cyl('darkwood', s * (w / 2 - 0.12), 0.084, t * 0.343, 0.032, 0.165, 0.041)
      box('cloth', 0, 0.241, 0, w - 0.02, 0.252, 0.924, 0.052)
      box('cloth', 0, 0.553, -0.359, w - 0.058, 0.721, 0.21, 0.066)
      for (let s of [-1, 1]) box('cloth', s * (w / 2 - 0.103), 0.443, 0.018, 0.21, 0.658, 0.94, 0.056)
      const step = (w - 0.418) / n
      for (let i = 0; i < n; i++) {
        const x = step * (i - (n - 1) / 2)
        box('cloth', x, 0.421, 0.098, step - 0.009, 0.206, 0.789, 0.079, null, 0.015)
        // A narrow welt catches the light along the seat seam.
        box('cloth', x, 0.452, 0.489, step - 0.119, 0.009, 0.009, 0.004)
        box(
          'cloth',
          x,
          0.777,
          -0.212,
          step - 0.01,
          0.618,
          0.227,
          0.095,
          [-0.188, 0, (rand() - 0.5) * 0.055],
          0.036,
        )
      }
      const pillow = (m, x, y, z, k, b) => box(m, x, y, z, k, k, 0.164, 0.037, [-0.31, b, b * 1.19], 0.036)
      pillow('sand', -w * 0.5 + 0.474, 0.737, 0.015, 0.433, -0.24)
      pillow('olive', w * 0.5 - 0.45, 0.746, -0.006, 0.47, 0.28)
      if (n > 2) {
        pillow('linen', w * 0.5 - 0.84, 0.71, 0.063, 0.42, -0.16)
        pillow('bark', -w * 0.5 + 0.837, 0.703, 0.097, 0.388, 0.26)
      }
    })
  }
  carpet(-0.363, 8.57, 3.04, 3.83)
  sofa(-1.719, 8.436, 2.94, pi / 2, 3)
  art(-2.198, 1.745, 8.48, 1.68, 1.024, pi / 2)
  at(-1.856, 0, 10.31, pi / 2, () => {
    cabinet(0, 0)
    lamp(0, 0.574, 0.063)
  })
  plant(-1.803, 0, 6.47, 1.86, true)
  bounds(-1.8, 6.47, 0.44, 0.45)
  const cx = -0.238,
    cz = 8.48
  bounds(cx, cz, 0.879, 1.702)
  box('wood', cx, 0.422, cz, 0.89, 0.087, 1.72, 0.02)
  box('darkwood', cx, 0.116, cz, 0.81, 0.048, 1.61, 0.011)
  for (let s of [-1, 1])
    for (let t of [-1, 1]) box('wood', cx + s * 0.379, 0.212, cz + t * 0.77, 0.065, 0.39, 0.065, 0.007)
  books(-0.12, 0.466, 8.897, 1.07)
  box('darkwood', -0.319, 0.484, 8.135, 0.473, 0.04, 0.47, 0.018)
  plant(-0.355, 0.505, 8.102, 1.057)
  cyl('ceramic', -0.151, 0.557, 8.249, 0.045, 0.102, 0.047)
  cyl('bark', -0.151, 0.609, 8.249, 0.041, 0.002)
  // Media wall and low walnut credenza
  bounds(2.01, 8.46, 0.45, 2.82)
  box('darkwood', 2.018, 0.286, 8.46, 0.421, 0.333, 2.773, 0.012)
  for (let i = -2; i <= 2; i++) {
    box('wood', 1.795, 0.292, 8.46 + i * 0.549, 0.035, 0.31, 0.543, 0.003)
    if (Math.abs(i) === 2)
      for (let s of [-1, 1]) box('darkwood', 2.02 + s * 0.151, 0.068, 8.46 + i * 0.626, 0.043, 0.131, 0.043)
  }
  box('wood', 2, 0.477, 8.46, 0.464, 0.061, 2.836, 0.008)
  box('black', 2.182, 1.391, 8.46, 0.084, 1.085, 1.914, 0.018)
  box('screen', 2.135, 1.391, 8.46, 0.012, 1.054, 1.88, 0.004)
  box('ink', 1.951, 0.557, 8.46, 0.125, 0.093, 1.123, 0.018)
  plant(1.96, 0.508, 9.554, 0.94)
  books(1.975, 0.508, 7.414, 0.804)
  for (let i = 0; i < 14; i++) box('wood', 2.207, 1.313, 10.27 + i * 0.069, 0.043, 2.626, 0.055, 0.003)
  // Dining set, chairs also used on terrace and in office
  function chair(x, z, a) {
    at(x, 0, z, a, () => {
      bounds(0, 0, 0.494, 0.518)
      for (let s of [-1, 1]) {
        for (let t of [-1, 1]) rod('wood', s * 0.224, 0.013, t * 0.222, s * 0.191, 0.453, t * 0.187, 0.018, 0.026)
        rod('wood', s * 0.204, 0.4, -0.184, s * 0.209, 0.865, -0.264, 0.022)
        box('wood', s * 0.21, 0.616, -0.056, 0.04, 0.041, 0.351, 0.013)
        rod('wood', s * 0.21, 0.422, 0.086, s * 0.21, 0.6, 0.099, 0.013)
      }
      box('wood', 0, 0.406, 0, 0.463, 0.054, 0.444, 0.016)
      box('sand', 0, 0.462, 0, 0.457, 0.089, 0.451, 0.044, null, 0.009)
      box('sand', 0, 0.724, -0.228, 0.409, 0.264, 0.092, 0.044, [-0.169, 0, 0], 0.015)
      box('wood', 0, 0.865, -0.268, 0.467, 0.033, 0.073, 0.013)
    })
  }
  bounds(0, 4.547, 1.81, 0.917)
  box('wood', 0, 0.776, 4.547, 1.82, 0.072, 0.926, 0.017)
  for (let s of [-1, 1]) {
    for (let t of [-1, 1]) {
      box('darkwood', s * 0.756, 0.387, 4.547 + t * 0.37, 0.09, 0.761, 0.09, 0.009)
      chair(s * 0.405, 4.547 + t * 0.711, t === 1 ? pi : 0)
    }
    chair(s * 1.084, 4.547, (-s * pi) / 2)
  }
  plant(0, 0.813, 4.55, 1.032, true)
  for (let s of [-1, 1])
    for (let t of [-1, 1]) {
      cyl('ceramic', s * 0.425, 0.822, 4.547 + t * 0.276, 0.116, 0.022, 0.139)
      cyl('sand', s * 0.425, 0.835, 4.547 + t * 0.276, 0.076, 0.005, 0.078)
    }
  // Kitchen
  function tiles(x, z, w, d) {
    const nx = Math.round(w / 0.75),
      nz = Math.round(d / 0.75)
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < nz; j++)
        box(
          'tile',
          x - w / 2 + ((i + 0.5) * w) / nx,
          0.004,
          z - d / 2 + ((j + 0.5) * d) / nz,
          w / nx - 0.002,
          0.013,
          d / nz - 0.002,
        )
  }
  tiles(0, 1.57, 4.5, 3.17)
  bounds(0, 0.39, 4.45, 0.681)
  box('darkwood', 0, 0.438, 0.38, 4.44, 0.847, 0.512)
  for (let i = -2; i <= 2; i++) box('sand', i * 0.617, 0.488, 0.661, 0.613, 0.756, 0.043, 0.003)
  box('stone', 0, 0.913, 0.39, 4.44, 0.062, 0.658, 0.009)
  bounds(-1.902, 1.862, 0.67, 2.36)
  box('darkwood', -1.94, 0.438, 1.87, 0.529, 0.847, 2.371)
  box('stone', -1.909, 0.909, 1.893, 0.668, 0.068, 2.371, 0.007)
  for (let i = 0; i < 4; i++) {
    box('wood', -1.642, 0.487, 0.997 + i * 0.589, 0.049, 0.76, 0.584, 0.003)
    box('oak', -2.025, 2.141, 0.997 + i * 0.589, 0.39, 0.966, 0.585, 0.005)
  }
  box('led', -1.879, 1.65, 1.872, 0.033, 0.012, 2.323)
  light(-1.895, 1.61, 2.41, 0.295, 1)
  light(-1.895, 1.61, 1.19, 0.295, 1)
  box('steel', -1.937, 0.944, 2.414, 0.452, 0.019, 0.637, 0.008)
  box('ink', -1.937, 0.959, 2.414, 0.406, 0.017, 0.59, 0.008)
  function faucet(x, y, z) {
    cyl('steel', x, y + 0.161, z, 0.019, 0.322)
    rod('steel', x, y + 0.319, z, x + 0.198, y + 0.319, z, 0.017)
    cyl('steel', x + 0.198, y + 0.282, z, 0.017, 0.083)
  }
  faucet(-2.164, 0.949, 2.359)
  box('black', -1.879, 0.956, 1.352, 0.498, 0.022, 0.758, 0.009)
  for (let s of [-1, 1]) cyl('fridge', -1.876, 0.991, 1.352 + s * 0.178, 0.124, 0.055)
  cyl('ink', -1.853, 1.067, 1.183, 0.119, 0.098, 0.157)
  rod('ink', -1.853, 1.089, 1.183, -1.607, 1.125, 1.258, 0.02)
  box('steel', -1.939, 1.632, 1.346, 0.611, 0.077, 0.775, 0.01)
  box('ink', -1.604, 0.514, 1.342, 0.065, 0.623, 0.761, 0.007)
  for (let s of [-1, 1]) cyl('steel', -1.563, 0.746, 1.351 + s * 0.239, 0.043, 0.033, 0.043, [0, 0, pi / 2])
  rod('steel', -1.545, 0.654, 1.068, -1.545, 0.654, 1.637, 0.013)
  plant(-1.951, 0.947, 2.93, 0.795)
  bounds(1.915, 1.626, 0.703, 2.937)
  box('wood', 1.921, 1.313, 1.568, 0.61, 2.626, 2.944)
  for (let i = 0; i < 5; i++) box('oak', 1.596, 1.35, 0.406 + i * 0.583, 0.041, 2.549, 0.577, 0.003)
  box('ink', 1.9, 1.036, 1.962, 0.663, 2.028, 1.178)
  for (let s of [-1, 1]) {
    box('fridge', 1.543, 1.305, 1.962 + s * 0.293, 0.089, 1.474, 0.575, 0.016)
    box('ink', 1.475, 1.24, 1.962 + s * 0.059, 0.032, 0.644, 0.019, 0.008)
  }
  box('fridge', 1.543, 0.296, 1.962, 0.089, 0.526, 1.163, 0.014)
  function bedroom(side, z, guest = false) {
    at(5.96 * side, 0, z, (-side * pi) / 2, () => {
      carpet(0, 1.45, 2.29, 2.49)
      bounds(0, 1.139, 1.891, 2.246)
      box('darkwood', 0, 0.664, 0, 2.147, 1.202, 0.146, 0.045)
      box('bark', 0, 0.871, 0.086, 2.066, 0.723, 0.127, 0.046)
      box('wood', 0, 0.294, 1.141, 1.904, 0.226, 2.242, 0.025)
      box('linen', 0, 0.512, 1.17, 1.86, 0.286, 2.181, 0.117, null, 0.019)
      box('cloth', 0, 0.632, 1.355, 1.966, 0.299, 1.882, 0.144, null, 0.025)
      box('taupe', 0, 0.664, 1.736, 2.003, 0.306, 0.57, 0.088, null, 0.02)
      for (let s of [-1, 1]) {
        for (let t of [0.19, 2.137]) box('darkwood', 0.857 * s, 0.14, t, 0.09, 0.25, 0.086)
        box('linen', 0.456 * s, 0.962, 0.353, 0.874, 0.521, 0.212, 0.063, [-0.32, 0, s * 0.041], 0.033)
        box(
          s === 1 ? 'olive' : 'bark',
          0.337 * s,
          0.968,
          0.616,
          0.596,
          0.437,
          0.163,
          0.048,
          [-0.36, 0, s * 0.072],
          0.03,
        )
        cabinet(s * 1.302, 0.335, 0.539)
        lamp(s * 1.302, 0.573, 0.335)
      }
      box('sand', 0, 0.876, 0.817, 0.504, 0.274, 0.144, 0.062, [-0.27, 0, 0], 0.033)
      books(0.169, 0.83, 1.746, 0.935)
      art(0, 1.894, -0.051, 1.271, 0.9, 0)
    })
    if (!guest)
      at(side * 4.843, 0, 7.382, 0, () => {
        bounds(0, 0, 2.28, 0.582)
        box('darkwood', 0, 1.325, 0, 2.301, 2.65, 0.537)
        for (let j = 0; j < 4; j++) box('wood', (j - 1.5) * 0.574, 1.329, 0.283, 0.568, 2.589, 0.053, 0.004)
        for (let j of [-1, 1]) box('brass', j * 0.049, 1.214, 0.327, 0.013, 0.464, 0.025)
      })
    art(side * 2.412, 1.571, z + 0.217, 0.68, 0.894, (side * pi) / 2, 'print')
    const windowZ = guest ? 0.199 : 11.188
    for (let s of [-1, 1]) {
      for (let i = 0; i < 9; i++)
        cyl(
          'sand',
          side * 4.55 + s * (1.262 - i * 0.053),
          1.326,
          windowZ + Math.sin(i * 2.6) * 0.041,
          0.059,
          2.553,
          0.045,
          null,
          10,
        )
    }
  }
  bedroom(1, 9.594)
  bedroom(-1, 9.594)
  bedroom(-1, 1.845, true)
  // Office
  bounds(4.571, 1.51, 0.858, 1.792)
  box('wood', 4.571, 0.761, 1.51, 0.858, 0.067, 1.792, 0.013)
  for (let s of [-1, 1]) box('darkwood', 4.571, 0.376, 1.51 + s * 0.805, 0.788, 0.749, 0.064)
  chair(3.906, 1.56, pi / 2)
  box('fridge', 4.583, 0.812, 1.51, 0.304, 0.029, 0.481, 0.01)
  box('screen', 4.728, 0.964, 1.51, 0.027, 0.316, 0.491, 0.01, [0, 0, -0.138])
  books(4.501, 0.798, 2.133)
  plant(4.768, 0.798, 0.914, 1.2)
  box('darkwood', 5.847, 1.144, 1.62, 0.355, 2.283, 2.263)
  bounds(5.85, 1.62, 0.42, 2.26)
  for (let i = 0; i < 6; i++) {
    box('oak', 5.726, 0.235 + i * 0.382, 1.62, 0.388, 0.039, 2.267)
    for (let j = 0; j < 16; j++)
      box(
        ['sand', 'olive', 'cloth', 'wood', 'bark'][Math.floor(rand() * 5)],
        5.642,
        0.397 + i * 0.382,
        0.579 + j * 0.126,
        0.204,
        0.285 + rand() * 0.079,
        0.087,
      )
  }
  art(4.783, 1.641, 3.041, 1.145, 0.866, pi, 'print')
  // Both bathrooms face the inner corridor.
  for (let side of [-1, 1])
    at(4.809 * side, 0, 5.807, side === 1 ? 0 : pi, () => {
      const right = side === 1
      tiles(0, right ? 0 : 0.441, 2.559, right ? 2.434 : 3.311)
      const v = right ? -0.832 : 1.725
      bounds(-0.54, v, 1.22, 0.56)
      box('wood', -0.54, 0.552, v, 1.22, 0.539, 0.542, 0.009)
      box('stone', -0.54, 0.853, v, 1.25, 0.081, 0.583, 0.009)
      ball('ceramic', -0.54, 0.896, v, 0.33, 0.089, 0.211)
      faucet(-0.822, 0.896, v)
      box('mirror', -0.543, 1.655, v + (right ? -0.217 : 0.217), 1.05, 0.967, 0.053, 0.025)
      for (let s of [-1, 1])
        box('led', -0.543 + s * 0.548, 1.655, v + (right ? -0.221 : 0.221), 0.017, 0.961, 0.041)
      plant(-0.091, 0.896, v, 0.694)
      light(-0.434, 2.665, 0, 1.357, 1)
      cyl('led', -0.434, 2.831, 0, 0.067, 0.028)
      const t = right ? 0.805 : -0.815
      bounds(0.759, t, 0.827, 0.547)
      box('ceramic', 1.055, 0.421, t, 0.209, 0.799, 0.446, 0.043)
      ball('ceramic', 0.733, 0.279, t, 0.349, 0.24, 0.232)
      box('ceramic', 0.724, 0.493, t, 0.596, 0.066, 0.447, 0.032)
      const q = right ? -0.461 : 0.565
      box('glass', 0.317, 1.069, q, 0.017, 2.127, 1.115)
      box('steel', 0.317, 2.127, q, 0.024, 0.019, 1.119)
      bounds(0.317, q, 0.027, 1.116)
      rod('steel', 1.155, 0.86, q, 1.155, 2.227, q, 0.014)
      rod('steel', 1.155, 2.223, q, 0.753, 2.223, q, 0.014)
      cyl('steel', 0.753, 2.192, q, 0.131, 0.031)
    })
  // Terrace
  tiles(0, 12.242, 4.635, 1.705)
  for (let s of [-1, 1]) {
    wall(2.301 * s, 12.273, 0.161, 1.701)
    plant(1.934 * s, 0, 12.615, 2.079, true)
    bounds(1.934 * s, 12.615, 0.457, 0.457)
  }
  bounds(0, 13.041, 4.61, 0.067, true)
  box('stone', 0, 0.106, 13.058, 4.616, 0.241, 0.118)
  box('ink', 0, 1.081, 13.058, 4.616, 0.059, 0.068)
  for (let i = -16; i <= 16; i++) box('ink', i * 0.138, 0.621, 13.058, 0.021, 0.91, 0.021)
  chair(-1.014, 12.254, 1.817)
  chair(0.595, 12.586, -2.105)
  cyl('wood', -0.217, 0.56, 12.359, 0.352, 0.057)
  cyl('darkwood', -0.217, 0.298, 12.359, 0.148, 0.53, 0.087)
  bounds(-0.217, 12.359, 0.593, 0.593)
  plant(-0.217, 0.598, 12.359, 0.768)
  return { parts, colliders, walls, lights, windows }
}

// Pack face charts in shelves, and reserve one texel per curved-mesh vertex.
export function unwrap(parts, density = 51) {
  const charts = []
  let x = 0,
    y = 0,
    height = 0
  function uv(array, i, x, y) {
    array.setXY(i, (x + 0.5) / atlas, 1 - (y + 0.5) / atlas)
  }
  for (let { g, charts: c } of parts) {
    const n = g.attributes.position.count,
      attr = new T.BufferAttribute(new Float32Array(2 * n), 2)
    g.setAttribute('uv1', attr)
    if (!c) {
      for (let i = 0; i < n; i++) {
        uv(attr, i, x++, y)
        if (x === atlas) {
          x = 0
          y++
        }
      }
      continue
    }
    for (let f = 0; f < 6; f++) {
      const a = f >> 1,
        w = c.dims[a === 0 ? 2 : 0],
        h = c.dims[a === 1 ? 2 : 1]
      charts.push({ g, f, n: c.n, w: Math.ceil(w * density) + 1, h: Math.ceil(h * density) + 1 })
    }
  }
  y += 2
  x = 0
  for (let c of charts.sort((a, b) => b.h - a.h)) {
    const { w, h, n, f, g } = c
    if (x + w + 6 > atlas) {
      x = 0
      y += height
      height = 0
    }
    height = Math.max(height, h + 6)
    c.x = x + 3
    c.y = y + 3
    for (let j = 0; j <= n; j++)
      for (let i = 0; i <= n; i++)
        uv(g.attributes.uv1, f * (n + 1) ** 2 + j * (n + 1) + i, c.x + ((w - 1) * i) / n, c.y + ((h - 1) * j) / n)
    x += w + 6
  }
  if (y + height > atlas) throw Error('Atlas overflow ' + (y + height))
  return charts
}
