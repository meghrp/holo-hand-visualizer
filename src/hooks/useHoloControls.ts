import { useCallback, useEffect, useRef, useState } from 'react'
import type { NormalizedLandmark } from '@mediapipe/hands'
import {
  createHandTracking,
  type HandSnapshot,
  type HandTrackerHandle,
  type HandednessLabel,
} from '../handTracking'

export type Vec3 = [number, number, number]

export interface ObjectState {
  position: Vec3
  rotation: Vec3
  scale: number
}

export interface GestureState {
  grabbing: boolean
  scaling: boolean
  rotating: boolean
  pinchStrength: number
  pinchDistance: number
}

const PINCH_THRESHOLD = 0.055
const FIST_THRESHOLD = 0.11
const SCALE_GAIN = 5.4
const ROT_GAIN = 5.6
const SCALE_DELTA_LIMIT = 0.03
const POSITION_GRAB_ALPHA = 0.38
const POSITION_IDLE_ALPHA = 0.12
const ROTATION_ALPHA = 0.55
const ROTATION_DELTA_LIMIT = 1.2
const SCALE_ALPHA = 0.6
const RECENTER_ALPHA = 0.04

const fingerTips = [8, 12, 16, 20]
const palmIndices = [0, 1, 5, 9, 13, 17]

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max)
const clampDelta = (value: number, limit: number) => clamp(value, -limit, limit)
const lerp = (from: number, to: number, alpha: number) => from + (to - from) * alpha
const lerpVec = (from: Vec3, to: Vec3, alpha: number): Vec3 => [
  lerp(from[0], to[0], alpha),
  lerp(from[1], to[1], alpha),
  lerp(from[2], to[2], alpha),
]

const pointDistance = (a: NormalizedLandmark, b: NormalizedLandmark) =>
  Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)

const averagePoint = (points: NormalizedLandmark[]): NormalizedLandmark => {
  const count = points.length || 1
  return {
    x: points.reduce((acc, p) => acc + p.x, 0) / count,
    y: points.reduce((acc, p) => acc + p.y, 0) / count,
    z: points.reduce((acc, p) => acc + p.z, 0) / count,
  }
}

interface HandMetrics {
  handedness: HandednessLabel
  pinchDistance: number
  pinchStrength: number
  isPinching: boolean
  isClosed: boolean
  pinchPoint: NormalizedLandmark
  palm: NormalizedLandmark
}

const toWorldSpace = (palm: NormalizedLandmark): Vec3 => {
  const x = (palm.x - 0.5) * 2.4
  const y = (0.5 - palm.y) * 2.2
  const z = -0.6 + palm.z * 2.2
  return [clamp(x, -1.6, 1.6), clamp(y, -1.2, 1.5), clamp(z, -2, 1)]
}

const buildMetrics = (hand: HandSnapshot): HandMetrics => {
  const thumbTip = hand.landmarks[4]
  const indexTip = hand.landmarks[8]
  const pinchDistance = pointDistance(thumbTip, indexTip)
  const pinchStrength = clamp(1 - pinchDistance / 0.12, 0, 1)
  const pinchPoint = averagePoint([thumbTip, indexTip])

  const fingerCurlAvg =
    fingerTips.reduce((acc, tipIndex) => acc + pointDistance(hand.landmarks[tipIndex], hand.landmarks[0]), 0) /
    fingerTips.length

  const isClosed = fingerCurlAvg < FIST_THRESHOLD
  const isPinching = pinchDistance < PINCH_THRESHOLD
  const palm = averagePoint(palmIndices.map((i) => hand.landmarks[i]))

  return {
    handedness: hand.handedness,
    pinchDistance,
    pinchStrength,
    isPinching,
    isClosed,
    pinchPoint,
    palm,
  }
}

interface RuntimeState {
  grabHand: HandednessLabel | null
  grabOffset: Vec3
  lastTwoHandDistance: number | null
  lastSinglePinchPoint: NormalizedLandmark | null
  pinchDistanceAvg: number | null
  pinchStrengthAvg: number | null
}

const createObjectState = (): ObjectState => ({
  position: [0, 0, 0],
  rotation: [0, 0, 0],
  scale: 1,
})

const createGestureState = (): GestureState => ({
  grabbing: false,
  scaling: false,
  rotating: false,
  pinchStrength: 0,
  pinchDistance: 0,
})

const runtimeDefault: RuntimeState = {
  grabHand: null,
  grabOffset: [0, 0, 0],
  lastTwoHandDistance: null,
  lastSinglePinchPoint: null,
  pinchDistanceAvg: null,
  pinchStrengthAvg: null,
}

const palmDistance = (a: NormalizedLandmark, b: NormalizedLandmark) => pointDistance(a, b)

const useHoloControls = () => {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const trackerRef = useRef<HandTrackerHandle | null>(null)
  const runtimeRef = useRef<RuntimeState>({ ...runtimeDefault })

  const [objectState, setObjectState] = useState<ObjectState>(() => createObjectState())
  const [gestureState, setGestureState] = useState<GestureState>(() => createGestureState())
  const [permissionError, setPermissionError] = useState<string | null>(null)

  const resetRuntime = useCallback(() => {
    runtimeRef.current = { ...runtimeDefault }
  }, [])

  const processHands = useCallback(
    (hands: HandSnapshot[]) => {
      if (!hands.length) {
        resetRuntime()
        setGestureState(createGestureState())
        setObjectState((prev) => ({
          position: lerpVec(prev.position, [0, 0, 0], RECENTER_ALPHA),
          rotation: lerpVec(prev.rotation, [0, 0, 0], RECENTER_ALPHA),
          scale: lerp(prev.scale, 1, RECENTER_ALPHA),
        }))
        return
      }

      const metrics = hands.map(buildMetrics)
      const grabbingHand = metrics.find((hand) => hand.isClosed)
      const pinchers = metrics.filter((hand) => hand.isPinching)

      const runtime = runtimeRef.current
      let rotationDelta: { x: number; y: number } | null = null
      let scaleDelta = 0

      if (pinchers.length === 1) {
        const pinchPoint = pinchers[0].pinchPoint
        const previousPoint = runtime.lastSinglePinchPoint
        if (previousPoint) {
          const deltaX = pinchPoint.x - previousPoint.x
          const deltaY = previousPoint.y - pinchPoint.y
          rotationDelta = {
            x: deltaY,
            y: deltaX,
          }
        }
        runtime.lastSinglePinchPoint = {
          x: lerp(previousPoint?.x ?? pinchPoint.x, pinchPoint.x, 0.4),
          y: lerp(previousPoint?.y ?? pinchPoint.y, pinchPoint.y, 0.4),
          z: lerp(previousPoint?.z ?? pinchPoint.z, pinchPoint.z, 0.4),
        }
      } else {
        runtime.lastSinglePinchPoint = null
      }

      if (pinchers.length === 2) {
        const dist = palmDistance(pinchers[0].pinchPoint, pinchers[1].pinchPoint)
        const previousDistance = runtime.lastTwoHandDistance
        if (previousDistance != null) {
          scaleDelta = dist - previousDistance
        }
        runtime.lastTwoHandDistance =
          previousDistance == null ? dist : lerp(previousDistance, dist, 0.4)
      } else {
        runtime.lastTwoHandDistance = null
      }

      const pinchStrengthRaw = pinchers.reduce((acc, hand) => Math.max(acc, hand.pinchStrength), 0)
      const pinchDistanceRaw =
        pinchers.length === 2
          ? palmDistance(pinchers[0].pinchPoint, pinchers[1].pinchPoint)
          : pinchers[0]?.pinchDistance ?? 0

      const pinchStrength =
        runtime.pinchStrengthAvg == null
          ? pinchStrengthRaw
          : lerp(runtime.pinchStrengthAvg, pinchStrengthRaw, 0.35)
      const pinchDistance =
        runtime.pinchDistanceAvg == null
          ? pinchDistanceRaw
          : lerp(runtime.pinchDistanceAvg, pinchDistanceRaw, 0.25)

      runtime.pinchStrengthAvg = pinchStrength
      runtime.pinchDistanceAvg = pinchDistance

      setGestureState({
        grabbing: Boolean(grabbingHand),
        scaling: pinchers.length === 2,
        rotating: pinchers.length === 1,
        pinchStrength,
        pinchDistance,
      })

      setObjectState((prev) => {
        let nextPosition: Vec3 = [...prev.position]
        let nextRotation: Vec3 = [...prev.rotation]
        let nextScale = prev.scale

        if (grabbingHand) {
          const target = toWorldSpace(grabbingHand.palm)
          if (runtime.grabHand !== grabbingHand.handedness) {
            runtime.grabHand = grabbingHand.handedness
            runtime.grabOffset = [
              prev.position[0] - target[0],
              prev.position[1] - target[1],
              prev.position[2] - target[2],
            ]
          }
          const desired: Vec3 = [
            target[0] + runtime.grabOffset[0],
            target[1] + runtime.grabOffset[1],
            target[2] + runtime.grabOffset[2],
          ]
          nextPosition = lerpVec(prev.position, desired, POSITION_GRAB_ALPHA)
        } else {
          if (runtime.grabHand) {
            runtime.grabHand = null
            runtime.grabOffset = [0, 0, 0]
          }
          if (!pinchers.length) {
            nextPosition = lerpVec(prev.position, [0, 0, 0], POSITION_IDLE_ALPHA)
          }
        }

        if (rotationDelta) {
          const rotationBoost = 1 + pinchStrength * 0.6
          const targetRotation: Vec3 = [
            prev.rotation[0] + clampDelta(rotationDelta.x * ROT_GAIN * rotationBoost, ROTATION_DELTA_LIMIT),
            prev.rotation[1] + clampDelta(rotationDelta.y * ROT_GAIN * rotationBoost, ROTATION_DELTA_LIMIT),
            prev.rotation[2],
          ]
          nextRotation = lerpVec(prev.rotation, targetRotation, ROTATION_ALPHA)
        } else if (!pinchers.length) {
          nextRotation = lerpVec(prev.rotation, [0, 0, 0], POSITION_IDLE_ALPHA * 0.6)
        }

        if (pinchers.length === 2) {
          const desiredScale = clamp(
            prev.scale + clampDelta(scaleDelta, SCALE_DELTA_LIMIT) * SCALE_GAIN,
            0.45,
            3.2,
          )
          nextScale = lerp(prev.scale, desiredScale, SCALE_ALPHA)
        } else if (!grabbingHand) {
          nextScale = lerp(prev.scale, 1, POSITION_IDLE_ALPHA * 1.3)
        }

        return {
          position: nextPosition,
          rotation: nextRotation,
          scale: nextScale,
        }
      })
    },
    [resetRuntime],
  )

  const bootTracker = useCallback(() => {
    const video = videoRef.current
    if (!video) return

    trackerRef.current?.stop()
    const tracker = createHandTracking(video, processHands)
    trackerRef.current = tracker
    tracker
      .start()
      .then(() => setPermissionError(null))
      .catch((err) => {
        resetRuntime()
        setPermissionError(err?.message ?? 'Unable to access webcam')
      })
  }, [processHands, resetRuntime])

  useEffect(() => {
    let isCancelled = false
    const kickoff = () => {
      if (isCancelled) return
      if (!videoRef.current) {
        requestAnimationFrame(kickoff)
        return
      }
      bootTracker()
    }

    const raf = requestAnimationFrame(kickoff)

    return () => {
      isCancelled = true
      cancelAnimationFrame(raf)
      trackerRef.current?.stop()
    }
  }, [bootTracker])

  return {
    videoRef,
    objectState,
    gestureState,
    permissionError,
    refreshTracking: bootTracker,
  }
}

export default useHoloControls

