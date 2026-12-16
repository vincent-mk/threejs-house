import * as T from 'three'
import { createView } from './render.js'
import { rooms } from './model.js'
import { navigation } from './navigation.js'
import { controls, roomAt } from './ui.js'

const $ = (s) => document.querySelector(s)
const canvas = $('#house'),
  loading = $('#loading')
const keys = new Set(),
  stick = { x: 0, z: 0 }
const joystick = $('#joystick'),
  knob = $('#knob'),
  tour = $('#tour'),
  walk = $('#walk')
const ray = new T.Raycaster(),
  ground = new T.Plane(new T.Vector3(0, 1, 0), -0.03)
const waypoint = new T.Vector3(1.087, 0.044, 7.59)

async function start() {
  const status = loading.querySelector('p')
  if (!window.WebGL2RenderingContext) throw new Error('WebGL 2 unavailable')
  status.textContent = '正在初始化三维场景'
  const view = await createView(canvas, (value) => {
    loading.querySelector('progress').value = value * 0.93
    status.textContent = value === 1 ? '正在渲染首帧' : '正在载入材质'
  })
  const { camera, draw, visit } = view,
    rotation = camera.rotation,
    position = camera.position
  const nav = navigation(view.colliders)
  let path = [],
    drag = null,
    joyId = null,
    dirty = true,
    auto = false,
    startTime = 0,
    baseYaw = 0,
    timer = 0
  const updateUI = controls(view, choose, stop)
  function release() {
    keys.clear()
    stick.x = stick.z = 0
    knob.style.transform = ''
    joyId = null
  }
  function stop() {
    path = []
    if (timer) {
      clearTimeout(timer)
      timer = 0
      $('#cover').classList.remove('show')
    }
    if (auto) toggleTour(false)
  }
  function choose(i, byTour = false) {
    if (!byTour) stop()
    release()
    drag = null
    path = []
    $('#cover').classList.add('show')
    timer = setTimeout(() => {
      timer = 0
      visit(i)
      baseYaw = rotation.y
      startTime = performance.now()
      dirty = true
      requestAnimationFrame(() => $('#cover').classList.remove('show'))
    }, 185)
  }
  function toggleTour(on) {
    auto = on
    tour.setAttribute('aria-pressed', String(on))
    const text = on ? '停止漫游' : '自动漫游'
    tour.setAttribute('aria-label', text)
    tour.querySelector('span').textContent = text
    tour
      .querySelector('path')
      .setAttribute(
        'd',
        on ? 'M6 4h4v16H6zM14 4h4v16h-4z' : 'M6 4.9Q6 2.8 8 4L20 11Q21.8 12 20 13L8 20Q6 21.2 6 19Z',
      )
    if (on) {
      path = []
      baseYaw = rotation.y
      startTime = performance.now()
    }
    dirty = true
  }
  tour.onclick = () => {
    if (auto) stop()
    else toggleTour(true)
  }
  function setStick(e) {
    const r = joystick.getBoundingClientRect(),
      dx = e.clientX - r.x - r.width / 2,
      dz = e.clientY - r.y - r.height / 2
    const k = Math.max(r.width * 0.31, Math.hypot(dx, dz))
    stick.x = dx / k
    stick.z = dz / k
    knob.style.transform = 'translate(' + stick.x * 70 + '%,' + stick.z * 70 + '%)'
  }
  joystick.onpointerdown = (e) => {
    stop()
    joyId = e.pointerId
    joystick.setPointerCapture(joyId)
    setStick(e)
  }
  joystick.onpointermove = (e) => {
    if (e.pointerId === joyId) setStick(e)
  }
  joystick.onlostpointercapture = (e) => {
    if (e.pointerId === joyId) release()
  }
  function go(dest) {
    stop()
    path = nav.route(position, dest)
    dirty = true
  }
  walk.onclick = () => go(waypoint)
  canvas.onpointerdown = (e) => {
    if (drag || e.button !== 0) return
    stop()
    canvas.setPointerCapture(e.pointerId)
    drag = { x: e.clientX, y: e.clientY, yaw: rotation.y, pitch: rotation.x, id: e.pointerId, moved: false }
  }
  canvas.onpointermove = (e) => {
    if (drag?.id !== e.pointerId) return
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y
    if (Math.hypot(dx, dy) < 4 && !drag.moved) return
    drag.moved = true
    const scale = 2.4 / Math.max(520, innerHeight)
    rotation.y = drag.yaw - dx * scale
    rotation.x = T.MathUtils.clamp(drag.pitch - dy * scale, -1.32, 1.32)
    dirty = true
  }
  canvas.onpointerup = (e) => {
    if (drag?.id !== e.pointerId) return
    if (!drag.moved) {
      ray.setFromCamera({ x: (2 * e.clientX) / innerWidth - 1, y: 1 - (2 * e.clientY) / innerHeight }, camera)
      const hit = ray.ray.intersectPlane(ground, new T.Vector3())
      if (hit && hit.distanceTo(position) < 13) {
        // Reject clicks on walls or furniture that are in front of the floor.
        ray.far = hit.distanceTo(position) - 0.06
        const occupied = ray.intersectObjects(view.scene.children, false).some((h) => h.point.y > 0.11)
        if (!occupied) go(hit)
      }
    }
    drag = null
  }
  canvas.onlostpointercapture = (e) => {
    if (drag?.id === e.pointerId) drag = null
  }
  const allowed = [
    'KeyW',
    'KeyA',
    'KeyS',
    'KeyD',
    'KeyQ',
    'KeyE',
    'ArrowUp',
    'ArrowDown',
    'ArrowLeft',
    'ArrowRight',
  ]
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Escape') stop()
    if (e.metaKey || e.ctrlKey || e.altKey || !allowed.includes(e.code) || $('dialog[open]')) return
    e.preventDefault()
    stop()
    keys.add(e.code)
  })
  window.addEventListener('keyup', (e) => keys.delete(e.code))
  window.addEventListener('blur', () => {
    release()
    drag = null
  })
  window.addEventListener('resize', () => {
    view.resize()
    dirty = true
  })
  const down = (a, b) => +(keys.has(a) || keys.has(b))
  function motion(dt, now) {
    if (auto && !timer) {
      const t = (now - startTime) / 8200
      rotation.y = baseYaw + 0.255 * Math.sin(t * Math.PI * 2)
      if (t >= 1) choose((roomAt(position.x, position.z) + 1) % rooms.length, true)
      dirty = true
    }
    if (path.length) {
      const { x, z } = path[0],
        dx = x - position.x,
        dz = z - position.z,
        l = Math.hypot(dx, dz)
      const k = Math.min(1, (dt * 1.78) / Math.max(l, 0.0001))
      position.x += k * dx
      position.z += k * dz
      if (k === 1 || l < 0.001) path.shift()
      dirty = true
    }
    if (keys.size || stick.z || stick.x) {
      rotation.y += (+keys.has('KeyQ') - keys.has('KeyE')) * dt * 1.68
      const dx = stick.x + down('KeyD', 'ArrowRight') - down('KeyA', 'ArrowLeft')
      const dz = stick.z + down('KeyS', 'ArrowDown') - down('KeyW', 'ArrowUp')
      const c = Math.cos(rotation.y),
        s = Math.sin(rotation.y),
        k = (dt * 1.64) / Math.max(1, Math.hypot(dx, dz))
      nav.move(position, (dx * c + dz * s) * k, (dz * c - dx * s) * k)
      dirty = true
    }
  }
  function marker() {
    const projected = waypoint.clone().project(camera)
    const show =
      !path.length &&
      !auto &&
      position.z > 9 &&
      Math.abs(position.x) < 2.3 &&
      position.z < 11.4 &&
      projected.z < 1 &&
      Math.abs(projected.x) < 0.86 &&
      Math.abs(projected.y) < 0.51 &&
      nav.line(position, waypoint)
    walk.style.display = show ? 'flex' : 'none'
    if (show) {
      walk.style.left = (projected.x + 1) * 50 + '%'
      walk.style.top = (1 - projected.y) * 50 + '%'
    }
  }
  // Reduce pixel load while moving on slow devices. Restore full quality at rest.
  let last = performance.now(),
    lastDraw = -Infinity,
    slowFrames = 0,
    reduced = false
  function frame(now) {
    const dt = Math.min(0.25, (now - last) * 0.001)
    last = now
    motion(dt, now)
    if (dirty) {
      const moving = path.length || auto || drag || keys.size || stick.x || stick.z
      if (moving && now - lastDraw < 1200)
        slowFrames = dt > 0.04 ? Math.min(10, slowFrames + 1) : Math.max(0, slowFrames - 1)
      reduced = Boolean(moving && (slowFrames >= 3 || reduced))
      draw(reduced)
      updateUI()
      marker()
      dirty = false
      lastDraw = now
    } else if (reduced && now - lastDraw > 160) {
      reduced = false
      draw()
    }
    requestAnimationFrame(frame)
  }
  visit(0)
  frame(performance.now())
  loading.querySelector('progress').value = 1
  loading.classList.add('ready')
  setTimeout(() => loading.remove(), 650)
}
start().catch((err) => {
  console.error(err)
  loading.querySelector('p').textContent = /WebGL|context/i.test(err.message)
    ? '无法启动 WebGL 2，请在 Safari 或 Chrome 中打开'
    : '场景加载失败，请重试或换用其他浏览器'
  $('#reload').hidden = false
  loading.querySelector('progress').remove()
})
