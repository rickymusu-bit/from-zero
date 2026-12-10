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
  const coarsePointer = matchMedia('(pointer: coarse)').matches
  const unsupported = 'Il gioco richiede WebGL 2. Usa un browser compatibile con l’accelerazione grafica attiva.'
  let engine: Engine
  try {
    engine = new Engine(canvas, !coarsePointer, {
      deterministicLockstep: true,
      lockstepMaxSteps: MAX_STEPS,
      timeStep: STEP,
    })
  } catch (cause) {
    throw new Error(unsupported, { cause })
  }
  if (engine.webGLVersion < 2) {
    engine.dispose()
    throw new Error(unsupported)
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
  let quality: 'auto' | 'low' = 'auto'
  let scaling = 1
  let frameCount = 0
  let sampleTime = 0
  const resize = () => {
    const cap = quality === 'low' ? 850 : coarsePointer ? 1100 : 1600
    engine.setHardwareScalingLevel(Math.max(quality === 'low' ? 1.45 : scaling, canvas.clientWidth / cap))
    engine.resize()
  }
  const sampleFrames = () => {
    if (quality !== 'auto' || scaling >= 1.72) return
    const elapsed = engine.getDeltaTime()
    if (elapsed <= 0 || elapsed > 150) return
    frameCount++
    sampleTime += elapsed
    if (sampleTime < 1300) return
    const minimum = coarsePointer ? 30 : 45
    if (frameCount * 1000 / sampleTime < minimum) {
      scaling = Math.min(1.72, scaling * 1.25)
      resize()
    }
    frameCount = 0
    sampleTime = 0
  }
  document.addEventListener('visibilitychange', onVisibility)
  window.addEventListener('resize', resize)
  resize()

  return {
    engine,
    scene,
    setQuality(value: 'auto' | 'low') {
      quality = value
      scaling = 1
      frameCount = 0
      sampleTime = 0
      resize()
    },
    run(beforeRender?: () => void) {
      engine.runRenderLoop(() => {
        if (document.hidden) return
        if (!resumed) sampleFrames()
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
