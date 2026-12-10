import { Engine } from '@babylonjs/core/Engines/engine'
import { Scene } from '@babylonjs/core/scene'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { HavokPlugin } from '@babylonjs/core/Physics/v2/Plugins/havokPlugin'
import '@babylonjs/core/Physics/joinedPhysicsEngineComponent'
import Havok from '@babylonjs/havok'
import { G } from '../science/statics'
import wasm from '@babylonjs/havok/lib/esm/HavokPhysics.wasm?url'

export const STEP = 1 / 60
export const GRAVITY = G
export const MAX_STEPS = 4

export async function createRuntime(canvas: HTMLCanvasElement) {
  const engine = new Engine(canvas, true, {
    deterministicLockstep: true,
    lockstepMaxSteps: MAX_STEPS,
    timeStep: STEP,
  })
  if (engine.webGLVersion < 2) {
    engine.dispose()
    throw new Error('Il gioco richiede un browser con WebGL 2 e accelerazione grafica.')
  }

  const scene = new Scene(engine)
  try {
    const havok = await Havok({ locateFile: () => wasm })
    if (!scene.enablePhysics(new Vector3(0, -GRAVITY, 0), new HavokPlugin(true, havok))) {
      throw new Error('Havok non disponibile')
    }
    scene.getPhysicsEngine()?.setTimeStep(STEP)
    scene.getPhysicsEngine()?.setSubTimeStep(0)
  } catch (cause) {
    scene.dispose()
    engine.dispose()
    throw new Error('Impossibile inizializzare Havok. Ricarica la pagina per riprovare.', { cause })
  }

  Scene.MinDeltaTime = 0
  Scene.MaxDeltaTime = MAX_STEPS * STEP * 1000
  scene.physicsEnabled = false
  let resumed = false
  const onVisibility = () => { resumed = true }
  const resize = () => {
    const ratio = window.devicePixelRatio || 1
    engine.setHardwareScalingLevel(Math.max(1, ratio / (matchMedia('(pointer: coarse)').matches ? 1 : 1.5)))
    engine.resize()
  }
  document.addEventListener('visibilitychange', onVisibility)
  window.addEventListener('resize', resize)
  resize()

  return {
    engine,
    scene,
    run(beforeRender?: () => void) {
      engine.runRenderLoop(() => {
        if (document.hidden) return
        beforeRender?.()
        scene.render(true, resumed)
        resumed = false
      })
    },
    dispose() {
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('resize', resize)
      engine.stopRenderLoop()
      scene.dispose()
      engine.dispose()
    },
  }
}

export type Runtime = Awaited<ReturnType<typeof createRuntime>>
