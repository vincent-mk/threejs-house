import { imageUrl } from './images.js'
import { Reflector } from 'three/addons/objects/Reflector.js'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { model, unwrap, paints, rooms, atlas } from './model.js'

export async function createView(canvas, progress) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
    alpha: false,
  })
  const camera = new T.PerspectiveCamera(60, 1, 0.027, 95)
  camera.rotation.order = 'YXZ'
  const scene = new T.Scene(),
    { parts, colliders, walls } = model()
  const charts = unwrap(parts)
  const vertexEnd = 1 - (charts[0].y - 4) / atlas
  const loader = new T.TextureLoader(),
    maps = {}
  const names = [
    ...new Set([
      'light',
      'garden',
      ...Object.values(paints)
        .map((p) => p[1])
        .filter(Boolean),
    ]),
  ]
  await Promise.all(
    names.map(async (name) => {
      const t = (maps[name] = await loader.loadAsync(imageUrl('maps/' + name + '.webp')))
      t.colorSpace = T.SRGBColorSpace
      if (name === 'light') {
        t.channel = 1
        t.generateMipmaps = false
        t.minFilter = T.LinearFilter
      } else {
        t.wrapS = t.wrapT = T.RepeatWrapping
        t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy())
      }
      progress(Object.keys(maps).length / names.length)
    }),
  )
  maps.garden.mapping = T.EquirectangularReflectionMapping
  scene.background = maps.garden
  scene.backgroundRotation.y = 1.83
  scene.backgroundIntensity = 2.45
  const batches = {}
  for (const { g, m } of parts) (batches[m] ??= []).push(g)
  const materials = []
  for (const [m, group] of Object.entries(batches)) {
    const [color, tex, roughness = 0.81, metalness = 0] = paints[m]
    // Fully matte walls and ceilings can use the baked diffuse term directly.
    const base = { color, map: maps[tex] || null, lightMap: maps.light, lightMapIntensity: Math.PI * 4.15 }
    const matte = ['wall', 'ceiling', 'trim', 'art', 'print'].includes(m)
    const mat = matte
      ? new T.MeshBasicMaterial({ ...base, lightMapIntensity: Math.PI * 4.31 })
      : new T.MeshStandardMaterial({ ...base, roughness, metalness })
    if (m === 'glass')
      Object.assign(mat, { transparent: true, opacity: 0.17, side: T.DoubleSide, depthWrite: false })
    if (m === 'led' || m === 'lamp') {
      mat.emissive.set(color)
      mat.emissiveIntensity = m === 'lamp' ? 1.15 : 2
    }
    if (['wood', 'floor', 'linen', 'rug', 'stone'].includes(tex)) {
      mat.bumpMap = mat.map
      mat.bumpScale = tex === 'rug' ? 0.004 : 0.0014
    }
    // Curved geometry has one light sample per vertex, so interpolate the
    // irradiance, not the atlas coordinates of unrelated texels.
    if (!matte)
      mat.onBeforeCompile = (shader) => {
        const varying = 'varying vec3 vertexIrradiance;\n'
        shader.vertexShader =
          varying +
          'uniform sampler2D lightMap;\n' +
          shader.vertexShader.replace(
            '#include <uv_vertex>',
            '#include <uv_vertex>\n vertexIrradiance=texture2D(lightMap,vLightMapUv).rgb;',
          )
        shader.fragmentShader =
          varying +
          shader.fragmentShader.replace(
            '#include <lights_fragment_maps>',
            T.ShaderChunk.lights_fragment_maps.replace(
              'texture2D( lightMap, vLightMapUv )',
              '(vLightMapUv.y>' + vertexEnd + '?vec4(vertexIrradiance,1.):texture2D(lightMap,vLightMapUv))',
            ),
          )
      }
    const geometry = mergeGeometries(group)
    const mesh = new T.Mesh(geometry, mat)
    mesh.name = m
    scene.add(mesh)
    mat.name = m
    if (!matte) materials.push(mat)
  }
  renderer.toneMapping = T.NeutralToneMapping
  renderer.toneMappingExposure = 1.02
  let fullRatio = 1
  function resize() {
    const ratio = innerWidth / innerHeight
    camera.aspect = ratio
    camera.fov = T.MathUtils.clamp((2 * Math.atan(1.355 / ratio) * 180) / Math.PI, 57, 82)
    camera.updateProjectionMatrix()
    fullRatio = Math.min(devicePixelRatio, 1.65, Math.sqrt(3100000 / innerWidth / innerHeight))
    renderer.setPixelRatio(fullRatio)
    renderer.setSize(innerWidth, innerHeight, false)
  }
  resize()
  // The packed PMREM is captured at (1.41, 1.51, 8.43) in the lounge.
  const env = await loader.loadAsync(imageUrl('maps/probe.png'))
  env.mapping = T.CubeUVReflectionMapping
  env.colorSpace = T.SRGBColorSpace
  env.flipY = false
  env.generateMipmaps = false
  env.minFilter = T.LinearFilter
  for (const mat of materials) {
    mat.envMap = env
    mat.envMapIntensity = mat.metalness > 0.1 ? 2.86 : 0.41
  }
  // Render the screen and bathroom mirrors with local planar reflections.
  // Only enable the nearest room's plane, and avoid recursive mirror passes.
  const planes = []
  function mirror(x, y, z, w, h, angle, tv = false) {
    const shader = { ...Reflector.ReflectorShader }
    if (tv)
      shader.fragmentShader = shader.fragmentShader.replace(
        'blendOverlay( base.rgb, color )',
        'vec3(.012,.012,.013)+base.rgb*.086',
      )
    const plane = new Reflector(new T.PlaneGeometry(w, h), {
      color: 0xafafaf,
      textureWidth: 640,
      textureHeight: 448,
      clipBias: 0.001,
      multisample: 0,
      shader,
    })
    plane.rotation.y = angle
    plane.position.set(x, y, z)
    scene.add(plane)
    planes.push(plane)
  }
  mirror(2.127, 1.391, 8.46, 1.874, 1.046, -Math.PI / 2, true)
  mirror(4.266, 1.655, 4.789, 1.035, 0.955, 0)
  mirror(-4.266, 1.655, 3.899, 1.035, 0.955, 0)
  const draw = (lowResolution = false) => {
    const target = lowResolution
      ? Math.min(fullRatio, 0.75, Math.sqrt(540000 / innerWidth / innerHeight))
      : fullRatio
    if (Math.abs(renderer.getPixelRatio() - target) > 0.001) renderer.setPixelRatio(target)
    const { x, z } = camera.position
    planes[0].visible = Math.abs(x) < 2.31 && z > 4.6
    planes[1].visible = x > 3.22 && z > 4.64 && z < 7
    planes[2].visible = x < -3.22 && z > 3.7 && z < 7
    renderer.render(scene, camera)
  }
  function visit(i) {
    const [, x, z, a, b, y, pitch] = rooms[i]
    camera.position.set(x, y, z)
    camera.rotation.set(pitch, Math.atan2(x - a, z - b), 0)
  }
  return { renderer, scene, camera, visit, draw, resize, colliders, walls }
}
