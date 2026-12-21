import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

export function createStudio(canvas: HTMLCanvasElement) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
  })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5))
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.25
  const scene = new THREE.Scene()
  const camera = new THREE.OrthographicCamera(-3, 3, 2.5, -2.5, 0.1, 100)
  camera.position.set(0, 1.2, 10)
  camera.lookAt(0, 0, 0)
  const pmrem = new THREE.PMREMGenerator(renderer)
  const room = new RoomEnvironment()
  const environment = pmrem.fromScene(room, 0.04)
  scene.environment = environment.texture
  room.dispose()
  pmrem.dispose()
  const key = new THREE.DirectionalLight(0xfff5e8, 3)
  key.position.set(-3, 5, 5)
  scene.add(key)
  const fill = new THREE.DirectionalLight(0xc1d1ff, 2)
  fill.position.set(4, 1, 3)
  scene.add(fill)
  const group = new THREE.Group()
  scene.add(group)
  const chrome = new THREE.MeshPhysicalMaterial({
    color: 0xc7d0df,
    metalness: 1,
    roughness: 0.19,
    envMapIntensity: 1.5,
  })
  const edge = new THREE.MeshPhysicalMaterial({ color: 0x798698, metalness: 1, roughness: 0.25 })
  const dark = new THREE.MeshPhysicalMaterial({
    color: 0x171b27,
    metalness: 0.35,
    roughness: 0.32,
    clearcoat: 0.6,
  })
  const mesh = (geo: THREE.BufferGeometry, mat: THREE.Material, parent: THREE.Object3D) => {
    const item = new THREE.Mesh(geo, mat)
    parent.add(item)
    return item
  }
  function plate(points: number[][], material: THREE.Material, parent: THREE.Object3D, depth = 0.06) {
    const shape = new THREE.Shape()
    shape.moveTo(points[0][0], points[0][1])
    for (const [x, y] of points.slice(1)) shape.lineTo(x, y)
    shape.closePath()
    return mesh(
      new THREE.ExtrudeGeometry(shape, {
        depth,
        bevelEnabled: true,
        bevelSegments: 3,
        steps: 1,
        bevelSize: 0.025,
        bevelThickness: 0.025,
      }),
      material,
      parent,
    )
  }
  // Machined shears with open finger rings, beveled blades and a central pivot.
  const shears = new THREE.Group()
  group.add(shears)
  shears.position.set(0, 0, 0)
  shears.rotation.set(-0.12, -0.27, -0.72)
  shears.scale.setScalar(1.15)
  for (const angle of [-0.22, 0.22]) {
    const arm = new THREE.Group()
    arm.rotation.z = angle
    shears.add(arm)
    plate(
      [
        [-0.075, -0.12],
        [-0.07, 0.22],
        [-0.035, 1.64],
        [0.045, 1.35],
        [0.11, 0.32],
        [0.08, -0.12],
      ],
      chrome,
      arm,
    )
    plate(
      [
        [-0.08, 0.02],
        [0.08, 0.02],
        [0.09, -0.39],
        [0.01, -0.62],
        [-0.09, -0.59],
        [-0.13, -0.34],
      ],
      chrome,
      arm,
    )
    const ring = mesh(new THREE.TorusGeometry(0.25, 0.062, 16, 64), chrome, arm)
    ring.position.set(0, -0.81, 0.025)
    ring.scale.y = 1.25
    const lip = mesh(new THREE.TorusGeometry(0.245, 0.014, 8, 64), edge, arm)
    lip.position.set(0, -0.81, 0.085)
    lip.scale.y = 1.25
  }
  const pivot = mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.1, 32), edge, shears)
  pivot.rotation.x = Math.PI / 2
  pivot.position.z = 0.08
  const screw = mesh(new THREE.CylinderGeometry(0.077, 0.077, 0.025, 32), chrome, shears)
  screw.rotation.x = Math.PI / 2
  screw.position.z = 0.145
  const slot = mesh(new THREE.BoxGeometry(0.085, 0.014, 0.01), dark, shears)
  slot.position.z = 0.162
  slot.rotation.z = 0.5

  const render = (width: number, height: number, x = 0, y = 0) => {
    if (!width || !height) return
    const aspect = width / height
    const view = 4.1
    camera.left = (-view * aspect) / 2
    camera.right = (view * aspect) / 2
    camera.top = view / 2
    camera.bottom = -view / 2
    camera.updateProjectionMatrix()
    group.rotation.y = -0.12 + x * 0.25
    group.rotation.x = y * 0.16
    renderer.setSize(width, height, false)
    renderer.render(scene, camera)
  }
  return {
    render,
    dispose() {
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose()
          const mats = Array.isArray(object.material) ? object.material : [object.material]
          mats.forEach((material: THREE.Material) => material.dispose())
        }
      })
      environment.dispose()
      renderer.dispose()
    },
  }
}
