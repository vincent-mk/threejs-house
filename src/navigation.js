// Shared by keyboard motion, the virtual joystick, and click-to-walk.
export function navigation(rectangles, radius = 0.176) {
  function clear(x, z) {
    if (x < -6.12 || x > 6.12 || z < 0 || z > 13.06 || (z > 11.4 && Math.abs(x) > 2.3)) return false
    return !rectangles.some(([a, b, c, d]) => {
      const u = Math.max(a - x, 0, x - c),
        v = Math.max(b - z, 0, z - d)
      return u * u + v * v < radius * radius
    })
  }
  function move(p, dx, dz) {
    const steps = Math.ceil(Math.hypot(dx, dz) / 0.06)
    for (let j = 0; j < steps; j++) {
      if (clear(p.x + dx / steps, p.z)) p.x += dx / steps
      if (clear(p.x, p.z + dz / steps)) p.z += dz / steps
    }
  }
  function line(a, b) {
    const n = Math.ceil(Math.hypot(a.x - b.x, a.z - b.z) / 0.045)
    for (let i = 1; i <= n; i++) if (!clear(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n)) return false
    return true
  }
  const width = 125,
    height = 132,
    grid = new Uint8Array(width * height)
  const pos = (i) => ({ x: ((i % width) - 62) * 0.1, z: Math.floor(i / width) * 0.1 })
  for (let i = 0; i < grid.length; i++) {
    const { x, z } = pos(i)
    grid[i] = +clear(x, z)
  }
  function route(start, end) {
    if (line(start, end)) return [end]
    const prev = new Int32Array(grid.length).fill(-1),
      queue = []
    const root = Math.round(start.z * 10) * width + Math.round(start.x * 10) + 62
    for (let i of [0, 1, -1, width, -width, width + 1, width - 1, -width + 1, -width - 1]) {
      if (grid[root + i] && line(start, pos(root + i))) {
        queue.push(root + i)
        prev[root + i] = -2
        break
      }
    }
    let best = -1,
      nearest = 0.66
    for (let i = 0; i < queue.length; i++) {
      const cur = queue[i],
        p = pos(cur),
        d = Math.hypot(p.x - end.x, p.z - end.z)
      if (d < nearest) {
        nearest = d
        best = cur
        if (d < 0.075) break
      }
      for (let j of [cur + 1, cur - 1, cur + width, cur - width]) {
        if (grid[j] && prev[j] === -1) {
          prev[j] = cur
          queue.push(j)
        }
      }
    }
    if (best === -1) return []
    const path = []
    if (line(pos(best), end)) path.push(end)
    for (let i = best; i >= 0; i = prev[i]) path.push(pos(i))
    const waypoints = []
    let from = start
    while (path.length) {
      let i = 0
      while (i < path.length && !line(from, path[i])) i++
      if (i === path.length) return []
      from = path[i]
      waypoints.push(from)
      path.length = i
    }
    return waypoints
  }
  return { clear, move, route, line }
}
