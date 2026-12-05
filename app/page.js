'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import './styles.css'

const LONG_PRESS_MS = 500
const DETECTION_RADIUS_SQ = 40 * 40
const TOP_ANGLE_MIN = -(2 * Math.PI) / 3 // -120deg
const TOP_ANGLE_MAX = -Math.PI / 3 // -60deg
const LEFT_ANGLE_ABS_MIN = (5 * Math.PI) / 6 // ±150deg
const RIGHT_ANGLE_ABS_MAX = Math.PI / 6 // ±30deg

// Exact Phosphor Icons `weight="bold"` SVG paths, inlined to avoid bundling
// all 6 icon weights and IconContext runtime from @phosphor-icons/react.
const MENU_OPTIONS = [
  {
    id: 'rewrite',
    label: 'Rewrite',
    position: 'left',
    icon: (
      <svg width="24" height="24" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">
        <path d="M252,152a12,12,0,0,1-12,12H228v12a12,12,0,0,1-24,0V164H192a12,12,0,0,1,0-24h12V128a12,12,0,0,1,24,0v12h12A12,12,0,0,1,252,152ZM56,76H68V88a12,12,0,0,0,24,0V76h12a12,12,0,1,0,0-24H92V40a12,12,0,0,0-24,0V52H56a12,12,0,0,0,0,24ZM184,188h-4v-4a12,12,0,0,0-24,0v4h-4a12,12,0,0,0,0,24h4v4a12,12,0,0,0,24,0v-4h4a12,12,0,0,0,0-24ZM222.14,82.83,82.82,222.14a20,20,0,0,1-28.28,0L33.85,201.46a20,20,0,0,1,0-28.29L173.17,33.86a20,20,0,0,1,28.28,0l20.69,20.68A20,20,0,0,1,222.14,82.83ZM159,112,144,97,53.65,187.31l15,15Zm43.31-43.31-15-15L161,80l15,15Z" />
      </svg>
    ),
  },
  {
    id: 'new-card',
    label: 'New Card',
    position: 'right',
    icon: (
      <svg width="24" height="24" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">
        <path d="M230.15,70.54,185.46,25.86a20,20,0,0,0-28.28,0L33.86,149.17A19.86,19.86,0,0,0,28,163.31V208a20,20,0,0,0,20,20H216a12,12,0,0,0,0-24H125L230.15,98.83A20,20,0,0,0,230.15,70.54ZM91,204H52V165l84-84,39,39ZM192,103,153,64l18.34-18.34,39,39Z" />
      </svg>
    ),
  },
  {
    id: 'style',
    label: 'Style',
    position: 'top',
    icon: (
      <svg width="24" height="24" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">
        <path d="M252,92.68a19.86,19.86,0,0,0-5.86-14.14L177.46,9.85a20,20,0,0,0-28.29,0L121.35,37.67,64.11,59.14A20,20,0,0,0,51.4,74.58L28.16,214A12,12,0,0,0,40,228a11.9,11.9,0,0,0,2-.16l139.45-23.25a20.07,20.07,0,0,0,15.44-12.7l21.46-57.25,27.82-27.82A19.85,19.85,0,0,0,252,92.68ZM175.2,181.3,75,198l33-33a34,34,0,1,0-17-17L58,181,74.7,80.8,125,61.94,194.05,131ZM112,134a10,10,0,1,1,10,10A10,10,0,0,1,112,134Zm96-23L145,48l18.34-18.34,63,63Z" />
      </svg>
    ),
  },
]

const MENU_RING_SVG = (
  <svg className="menu-bg" width="200" height="200" viewBox="-100 -100 200 200" aria-hidden="true">
    <circle cx="0" cy="0" r="80" fill="none" stroke="var(--lexi-border-subtle)" strokeWidth="1" opacity="0.2" />
  </svg>
)

function triggerHaptic() {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(10)
    } catch {
      // Ignore Vibration API restrictions in sandboxed iframe contexts
    }
  }
}

function preventContextMenu(e) {
  e.preventDefault()
}

export default function HapticRadialMenu() {
  const [menuVisible, setMenuVisible] = useState(false)
  const [menuPosition, setMenuPosition] = useState({ x: 0, y: 0 })
  const [selectedOption, setSelectedOption] = useState(null)

  const longPressTimerRef = useRef(null)
  const activePointerIdRef = useRef(null)
  const menuVisibleRef = useRef(false)
  const menuPositionRef = useRef({ x: 0, y: 0 })
  const selectedOptionRef = useRef(null)

  const resetInteraction = useCallback((shouldConfirm) => {
    if (longPressTimerRef.current !== null) {
      clearTimeout(longPressTimerRef.current)
      longPressTimerRef.current = null
    }

    if (shouldConfirm && menuVisibleRef.current && selectedOptionRef.current !== null) {
      triggerHaptic()
    }

    activePointerIdRef.current = null

    if (menuVisibleRef.current) {
      menuVisibleRef.current = false
      setMenuVisible(false)
    }

    if (selectedOptionRef.current !== null) {
      selectedOptionRef.current = null
      setSelectedOption(null)
    }
  }, [])

  const handlePointerDown = useCallback((e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    if (activePointerIdRef.current !== null) return

    const pointerId = e.pointerId
    activePointerIdRef.current = pointerId

    try {
      e.currentTarget.setPointerCapture(pointerId)
    } catch {
      // Ignore if pointer capture is unavailable
    }

    if (longPressTimerRef.current !== null) {
      clearTimeout(longPressTimerRef.current)
    }

    const pos = { x: e.clientX, y: e.clientY }

    longPressTimerRef.current = setTimeout(() => {
      longPressTimerRef.current = null
      if (activePointerIdRef.current !== pointerId) return

      menuPositionRef.current = pos
      menuVisibleRef.current = true
      setMenuPosition(pos)
      setMenuVisible(true)
      triggerHaptic()
    }, LONG_PRESS_MS)
  }, [])

  const handlePointerMove = useCallback((e) => {
    if (!menuVisibleRef.current || e.pointerId !== activePointerIdRef.current) return

    const dx = e.clientX - menuPositionRef.current.x
    const dy = e.clientY - menuPositionRef.current.y

    let newSelection = null
    if (dx * dx + dy * dy > DETECTION_RADIUS_SQ) {
      const angle = Math.atan2(dy, dx)

      if (angle >= TOP_ANGLE_MIN && angle <= TOP_ANGLE_MAX) {
        newSelection = 'style'
      } else if (angle >= LEFT_ANGLE_ABS_MIN || angle <= -LEFT_ANGLE_ABS_MIN) {
        newSelection = 'rewrite'
      } else if (angle >= -RIGHT_ANGLE_ABS_MAX && angle <= RIGHT_ANGLE_ABS_MAX) {
        newSelection = 'new-card'
      }
    }

    if (newSelection !== selectedOptionRef.current) {
      selectedOptionRef.current = newSelection
      setSelectedOption(newSelection)
      if (newSelection !== null) {
        triggerHaptic()
      }
    }
  }, [])

  const handlePointerUp = useCallback((e) => {
    if (e.pointerId !== activePointerIdRef.current) return

    try {
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId)
      }
    } catch {
      // Ignore if capture was already released
    }

    resetInteraction(true)
  }, [resetInteraction])

  const handlePointerCancel = useCallback((e) => {
    if (e.pointerId !== activePointerIdRef.current) return
    resetInteraction(false)
  }, [resetInteraction])

  useEffect(() => {
    const handleAbort = () => resetInteraction(false)
    const handleVisibilityChange = () => {
      if (document.hidden) resetInteraction(false)
    }

    window.addEventListener('blur', handleAbort)
    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      window.removeEventListener('blur', handleAbort)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      if (longPressTimerRef.current !== null) {
        clearTimeout(longPressTimerRef.current)
        longPressTimerRef.current = null
      }
    }
  }, [resetInteraction])

  return (
    <div className="experiment-content">
      <div
        className="touch-area"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onLostPointerCapture={handlePointerCancel}
        onContextMenu={preventContextMenu}
      >
        {menuVisible && (
          <div
            className="radial-menu"
            style={{
              '--menu-x': `${menuPosition.x}px`,
              '--menu-y': `${menuPosition.y}px`,
            }}
          >
            <div className="menu-center" />

            {MENU_OPTIONS.map((option) => (
              <div
                key={option.id}
                className={`menu-option ${option.position}${selectedOption === option.id ? ' selected' : ''}`}
              >
                <div className="option-icon">
                  {option.icon}
                </div>
                <span className="option-label">{option.label}</span>
              </div>
            ))}

            {MENU_RING_SVG}
          </div>
        )}
      </div>

      <div className="bottom-instructions">
        <p>Long press anywhere to activate the radial menu and then drag to select.</p>
      </div>
    </div>
  )
}
