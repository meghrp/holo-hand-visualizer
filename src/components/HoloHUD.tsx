import type { RefObject } from 'react'
import type { GestureState } from '../hooks/useHoloControls'

interface HoloHUDProps {
  gestureState: GestureState
  permissionError: string | null
  videoRef: RefObject<HTMLVideoElement | null>
  onRetry: () => void
}

const HoloHUD = ({ gestureState, permissionError, videoRef, onRetry }: HoloHUDProps) => (
  <div className="hud">
    <div className={`hud-panel ${permissionError ? 'error-panel' : ''}`}>
      <h2>Live Capture</h2>
      {permissionError ? (
        <>
          <p>{permissionError}</p>
          <button onClick={onRetry}>Retry Camera</button>
        </>
      ) : (
        <video ref={videoRef} className="hud-video" autoPlay playsInline muted />
      )}
    </div>

    <div className="hud-panel">
      <h2>Gesture Status</h2>
      <div className="gesture-badges">
        <span className={`gesture-badge ${gestureState.grabbing ? 'active' : ''}`}>Grab</span>
        <span className={`gesture-badge ${gestureState.rotating ? 'active' : ''}`}>Rotate</span>
        <span className={`gesture-badge ${gestureState.scaling ? 'active' : ''}`}>Scale</span>
      </div>
      <p className="pinch-readout">
        Pinch strength <strong>{gestureState.pinchStrength.toFixed(2)}</strong> · baseline{' '}
        <strong>{gestureState.pinchDistance.toFixed(2)}</strong>
      </p>
    </div>

    <div className="hud-panel">
      <h2>Interaction Tips</h2>
      <ul className="hud-instructions">
        <li>Close a fist to grab and drag the hologram through space.</li>
        <li>Pinch with one hand, move left/right to rotate, up/down to tilt.</li>
        <li>Pinch both hands and change the gap to resize the object.</li>
      </ul>
      <p className="tagline">Cybernetic Hand-grid Online</p>
    </div>
  </div>
)

export default HoloHUD

