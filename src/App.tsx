import NeonScene from './components/NeonScene'
import HoloHUD from './components/HoloHUD'
import useHoloControls from './hooks/useHoloControls'

function App() {
  const { videoRef, objectState, gestureState, permissionError, refreshTracking } =
    useHoloControls()

  return (
    <div className="app-shell">
      <div className="canvas-wrap">
        <NeonScene objectState={objectState} gestureState={gestureState} />
      </div>

      <HoloHUD
        gestureState={gestureState}
        permissionError={permissionError}
        videoRef={videoRef}
        onRetry={refreshTracking}
      />
    </div>
  )
}

export default App
