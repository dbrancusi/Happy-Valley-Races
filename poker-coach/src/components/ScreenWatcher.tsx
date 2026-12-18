import { useEffect, useRef, useState } from 'react'
import { useCoachStore } from '../store'

export function ScreenWatcher() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [live, setLive] = useState(false)
  const setScreenActive = useCoachStore((s) => s.setScreenActive)

  useEffect(() => {
    return () => {
      stop()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function start() {
    setError(null)
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: 15 },
        audio: false,
      })
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play()
      }
      setLive(true)
      setScreenActive(true)
      stream.getVideoTracks()[0]?.addEventListener('ended', () => {
        stop()
      })
    } catch (e) {
      const msg =
        e instanceof Error ? e.message : 'Screen share was blocked or cancelled'
      setError(msg)
      setLive(false)
      setScreenActive(false)
    }
  }

  function stop() {
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
    if (videoRef.current) videoRef.current.srcObject = null
    setLive(false)
    setScreenActive(false)
  }

  return (
    <section className="panel screen-panel">
      <div className="panel-head">
        <h2>Live table watch</h2>
        <div className="actions">
          {!live ? (
            <button type="button" className="btn primary" onClick={start}>
              Share screen
            </button>
          ) : (
            <button type="button" className="btn danger" onClick={stop}>
              Stop share
            </button>
          )}
        </div>
      </div>
      <p className="hint">
        Share your poker client or a practice video. Tap cards in the picker as
        they appear — the coach updates live. For learning only; many real-money
        sites ban live assistance.
      </p>
      <div className={`screen-frame ${live ? 'live' : ''}`}>
        <video ref={videoRef} muted playsInline />
        {!live && (
          <div className="screen-placeholder">
            <strong>No feed yet</strong>
            <span>Click Share screen, then select the window or tab with your game.</span>
          </div>
        )}
      </div>
      {error && <p className="error">{error}</p>}
    </section>
  )
}
