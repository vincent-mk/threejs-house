import { imageUrl } from './images.js'
import { rooms } from './model.js'

const $ = (s) => document.querySelector(s)
const labels = [
  [0, 8.58],
  [0, 4.54],
  [0, 1.63],
  [4.25, 9.27],
  [4.27, 1.59],
  [-4.25, 9.27],
  [-4.25, 1.79],
  [4.87, 5.8],
  [-4.87, 5.35],
  [0, 12.23],
  [4.32, 3.88],
]
export function roomAt(x, z) {
  if (z > 11.4) return 9
  if (z > 7) return Math.abs(x) < 2.31 ? 0 : x < 0 ? 5 : 3
  if (x < -2.31 && z < 3.7) return 6
  if (x > 2.31 && z < 3.14) return 4
  if (z < 3.41 && Math.abs(x) < 2.31) return 2
  if (x < -3.53) return 8
  if (x > 3.53) return z < 4.65 ? 10 : 7
  return z < 6.72 ? 1 : 0
}

export function controls(view, choose, stop) {
  const { camera, walls, colliders } = view
  const map = $('#map'),
    guide = $('#guide'),
    strip = $('#strip')
  const small = $('#planButton'),
    large = $('#mapArea')
  // Use the same footprint as collision detection to keep both plans in sync.
  const rect = ([a, b, c, d], wall) =>
    '<rect x="' +
    a +
    '" y="' +
    b +
    '" width="' +
    (c - a) +
    '" height="' +
    (d - b) +
    '" rx=".04" ' +
    (wall ? 'stroke="currentColor" stroke-width=".074"' : 'opacity=".23"') +
    '/>'
  for (const [container, id] of [
    [small, 'mini'],
    [large, 'floor'],
  ]) {
    container.insertAdjacentHTML(
      'beforeend',
      '<svg class="plan" viewBox="-6.35 -.24 12.7 13.6"><defs><linearGradient id="' +
        id +
        '" x2="0" y2="1"><stop stop-color="#ffde97" stop-opacity=".04"/><stop offset="1" stop-color="#ffde97"/></linearGradient></defs>' +
        '<path fill="#fff" opacity=".1" d="M-6.12 0H6.12V11.4H2.31V13.06H-2.31V11.4H-6.12Z"/>' +
        colliders
          .filter((r) => !walls.includes(r))
          .map((r) => rect(r, false))
          .join('') +
        walls.map((r) => rect(r, true)).join('') +
        '<g class="location"><path d="M0 0 -1.65 -2.72Q0 -3.48 1.65 -2.72Z" fill="url(#' +
        id +
        ')"/><circle r=".55" fill="#f2c583" opacity=".45"/><circle fill="#eda747" stroke="white" stroke-width=".135" r=".34"/></g></svg>',
    )
  }
  const points = document.querySelectorAll('.location')
  const buttons = rooms.map(([name], i) => {
    const b = document.createElement('button')
    b.innerHTML = '<img draggable="false" alt=""><span>' + name + '</span>'
    b.querySelector('img').src = imageUrl('rooms/' + i + '.webp')
    b.onclick = () => choose(i)
    strip.append(b)
    const label = document.createElement('button')
    label.textContent = name
    label.style.left = ((labels[i][0] + 6.35) / 12.7) * 100 + '%'
    label.style.top = ((labels[i][1] + 0.24) / 13.6) * 100 + '%'
    label.onclick = () => {
      map.close()
      choose(i)
    }
    large.append(label)
    return [b, label]
  })
  function scroll(sign) {
    const limit = strip.scrollWidth - strip.clientWidth,
      pos = strip.scrollLeft
    const left = sign > 0 && pos >= limit - 2 ? 0 : sign < 0 && pos < 2 ? limit : pos + sign * strip.clientWidth
    strip.scrollTo({ left, behavior: 'smooth' })
  }
  $('#prev').onclick = () => scroll(-1)
  $('#next').onclick = () => scroll(1)
  for (let [dialog, button] of [
    [map, small],
    [guide, $('#help')],
  ]) {
    button.onclick = () => {
      stop()
      dialog.showModal()
    }
    const close = dialog.querySelector('.close')
    close.innerHTML = '<svg viewBox="0 0 24 24"><path d="m6 6 12 12M6 18 18 6"/></svg>'
    close.onclick = () => dialog.close()
    dialog.onclick = (e) => {
      if (e.target === dialog) dialog.close()
    }
  }
  const full = $('#full')
  if (!document.fullscreenEnabled) full.hidden = true
  full.onclick = async () => {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  }
  document.onfullscreenchange = () => {
    const active = document.fullscreenElement
    full.title = active ? '退出全屏' : '全屏查看'
    full.setAttribute('aria-label', full.title)
    full
      .querySelector('path')
      .setAttribute('d', active ? 'M4 9h5V4m6 0v5h5m0 6h-5v5m-6 0v-5H4' : 'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5')
  }
  let current = -1
  return () => {
    const { x, z } = camera.position
    for (const p of points)
      p.setAttribute(
        'transform',
        'translate(' + x + ' ' + z + ') rotate(' + (-camera.rotation.y * 180) / Math.PI + ')',
      )
    const i = roomAt(x, z)
    if (current === i) return
    current = i
    buttons.forEach((pair, j) => pair.forEach((b) => b.setAttribute('aria-current', String(i === j))))
    const b = buttons[i][0]
    if (b.offsetLeft < strip.scrollLeft || b.offsetLeft + b.clientWidth > strip.scrollLeft + strip.clientWidth)
      strip.scrollTo({ left: b.offsetLeft - (strip.clientWidth - b.clientWidth) / 2, behavior: 'smooth' })
  }
}
