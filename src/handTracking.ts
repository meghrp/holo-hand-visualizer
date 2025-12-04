import { Hands, type NormalizedLandmarkList } from '@mediapipe/hands'
import { Camera } from '@mediapipe/camera_utils'

export type HandednessLabel = 'left' | 'right'

export interface HandSnapshot {
  handedness: HandednessLabel
  landmarks: NormalizedLandmarkList
}

export interface HandTrackerHandle {
  start: () => Promise<void>
  stop: () => void
}

const labelToHandedness = (label?: string): HandednessLabel =>
  label?.toLowerCase() === 'right' ? 'right' : 'left'

export const createHandTracking = (
  videoEl: HTMLVideoElement,
  onHands: (hands: HandSnapshot[]) => void,
): HandTrackerHandle => {
  const hands = new Hands({
    locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`,
  })

  hands.setOptions({
    maxNumHands: 2,
    modelComplexity: 1,
    minDetectionConfidence: 0.7,
    minTrackingConfidence: 0.7,
    selfieMode: false,
  })

  let isActive = true

  hands.onResults((results) => {
    if (!isActive) return

    const { multiHandLandmarks, multiHandedness } = results
    if (!multiHandLandmarks || !multiHandedness) {
      onHands([])
      return
    }

    const snapshots: HandSnapshot[] = multiHandLandmarks.map((landmarks, index) => ({
      landmarks,
      handedness: labelToHandedness(multiHandedness[index]?.label),
    }))

    onHands(snapshots)
  })

  const camera = new Camera(videoEl, {
    onFrame: async () => {
      await hands.send({ image: videoEl })
    },
    width: 640,
    height: 480,
  })

  videoEl.muted = true
  videoEl.playsInline = true
  videoEl.autoplay = true

  return {
    start: async () => {
      isActive = true
      await camera.start()
    },
    stop: () => {
      isActive = false
      camera.stop()
      hands.close()
      const stream = videoEl.srcObject as MediaStream | null
      stream?.getTracks().forEach((track) => track.stop())
      videoEl.srcObject = null
    },
  }
}

