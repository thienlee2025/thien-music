// src/components/PlayerBar.jsx
// Zing MP3–style control bar: prev / play-pause / next, progress seek, time, repeat, shuffle,
// volume + mute, like (♥), queue button (placeholder), cover avatar rotates while playing.
// Pure React + Tailwind, no external UI libs.

import React, { useEffect, useMemo, useRef, useState } from 'react'

export default function PlayerBar({
  playlist = [],            // array of song objects { id, title, artist, audioFilename, coverFilename }
  current,                  // current song object
  setCurrent,               // setter to switch song
  apiBase = 'http://localhost:4000',
  onToggleFav,              // (songId) => void
  isFav = false,
}) {
  const audioRef = useRef(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [duration, setDuration] = useState(0)
  const [currentTime, setCurrentTime] = useState(0)
  const [seeking, setSeeking] = useState(false)
  const [seekValue, setSeekValue] = useState(0)
  const [volume, setVolume] = useState(0.9)
  const [muted, setMuted] = useState(false)
  const [shuffle, setShuffle] = useState(false)
  const [repeat, setRepeat] = useState('off') // 'off' | 'one' | 'all'

  const index = useMemo(() => playlist.findIndex(s => s?.id === current?.id), [playlist, current])

  // Load src on current change
  useEffect(() => {
    if (!audioRef.current) return
    if (!current) { audioRef.current.pause(); setIsPlaying(false); return }
    audioRef.current.src = `${apiBase}/media/${current.audioFilename}`
    audioRef.current.play().then(()=> setIsPlaying(true)).catch(()=> setIsPlaying(false))
  }, [current, apiBase])

  // Volume & mute
  useEffect(() => { if (audioRef.current) audioRef.current.volume = muted ? 0 : volume }, [volume, muted])

  // Time updates
  useEffect(() => {
    const a = audioRef.current
    if (!a) return
    const onLoaded = () => setDuration(a.duration || 0)
    const onTime = () => { if (!seeking) setCurrentTime(a.currentTime || 0) }
    const onPlay = () => setIsPlaying(true)
    const onPause = () => setIsPlaying(false)
    const onEnded = () => handleEnded()
    a.addEventListener('loadedmetadata', onLoaded)
    a.addEventListener('timeupdate', onTime)
    a.addEventListener('play', onPlay)
    a.addEventListener('pause', onPause)
    a.addEventListener('ended', onEnded)
    return () => {
      a.removeEventListener('loadedmetadata', onLoaded)
      a.removeEventListener('timeupdate', onTime)
      a.removeEventListener('play', onPlay)
      a.removeEventListener('pause', onPause)
      a.removeEventListener('ended', onEnded)
    }
  }, [seeking])

  function fmt(t) {
    if (!Number.isFinite(t)) return '0:00'
    const m = Math.floor(t / 60)
    const s = Math.floor(t % 60)
    return `${m}:${s.toString().padStart(2,'0')}`
  }

  function togglePlay() {
    const a = audioRef.current; if (!a) return
    if (a.paused) a.play(); else a.pause()
  }

  function prev() {
    if (!playlist.length) return
    if (repeat === 'one') { audioRef.current.currentTime = 0; audioRef.current.play(); return }
    let nextIdx
    if (shuffle) {
      const rand = Math.floor(Math.random() * playlist.length)
      nextIdx = rand === index ? (rand + 1) % playlist.length : rand
    } else {
      nextIdx = index > 0 ? index - 1 : (repeat === 'all' ? playlist.length - 1 : 0)
    }
    if (nextIdx !== index) setCurrent(playlist[nextIdx])
  }

  function next() {
    if (!playlist.length) return
    if (repeat === 'one') { audioRef.current.currentTime = 0; audioRef.current.play(); return }
    let nextIdx
    if (shuffle) {
      const rand = Math.floor(Math.random() * playlist.length)
      nextIdx = rand === index ? (rand + 1) % playlist.length : rand
    } else {
      nextIdx = index + 1
      if (nextIdx >= playlist.length) {
        if (repeat === 'all') nextIdx = 0; else { audioRef.current.pause(); return }
      }
    }
    setCurrent(playlist[nextIdx])
  }

  function handleEnded(){
    if (repeat === 'one') { audioRef.current.currentTime = 0; audioRef.current.play(); return }
    if (shuffle) return next()
    if (index < playlist.length - 1) return next()
    if (repeat === 'all') return setCurrent(playlist[0])
    // off
    setIsPlaying(false)
  }

  function onSeekStart(e) {
    setSeeking(true)
    setSeekValue(parseFloat(e.target.value))
  }
  function onSeekMove(e) { setSeekValue(parseFloat(e.target.value)) }
  function onSeekEnd() {
    const a = audioRef.current; if (!a) return
    const targetTime = (seekValue / 100) * (a.duration || 0)
    a.currentTime = targetTime
    setCurrentTime(targetTime)
    setSeeking(false)
  }

  return (
    <footer className="fixed left-4 right-4 bottom-4 bg-black/70 backdrop-blur-md rounded-2xl px-4 py-3 shadow-xl">
      <div className="flex items-center gap-4">
        {/* Cover avatar */}
        <div className={`w-14 h-14 rounded-full overflow-hidden ${isPlaying ? 'animate-spin-slow' : ''}`} style={{ animationPlayState: isPlaying ? 'running' : 'paused' }}>
          {current?.coverFilename ? (
            <img src={`${apiBase}/media/${current.coverFilename}`} className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full bg-gray-700" />
          )}
        </div>

        {/* Title / artist */}
        <div className="min-w-0 flex-1">
          <div className="font-semibold truncate">{current?.title || 'Chưa chọn bài hát'}</div>
          <div className="text-sm text-gray-300 truncate">{current?.artist || ''}</div>
        </div>

        {/* Core controls */}
        <div className="flex items-center gap-2">
          <IconButton title="Shuffle" active={shuffle} onClick={()=> setShuffle(v=>!v)} icon={ShuffleIcon} />
          <IconButton title="Prev" onClick={prev} icon={PrevIcon} />
          <PrimaryButton title={isPlaying ? 'Pause' : 'Play'} onClick={togglePlay} icon={isPlaying ? PauseIcon : PlayIcon} />
          <IconButton title="Next" onClick={next} icon={NextIcon} />
          <IconButton title={`Repeat: ${repeat}`} onClick={()=> setRepeat(r => r==='off'?'one': r==='one'?'all':'off')} icon={repeat==='one'? RepeatOneIcon : repeat==='all'? RepeatAllIcon : RepeatIcon} active={repeat!=='off'} />
        </div>

        {/* Volume */}
        <div className="hidden md:flex items-center gap-2 w-40">
          <button onClick={()=> setMuted(m=>!m)} className="p-2 hover:bg-white/10 rounded" title={muted? 'Unmute':'Mute'}>
            {muted? <MuteIcon/> : <VolumeIcon/>}
          </button>
          <input type="range" min="0" max="1" step="0.01" value={muted? 0 : volume} onChange={(e)=> setVolume(parseFloat(e.target.value))} className="w-full"/>
        </div>

        {/* Like & Queue placeholder */}
        <div className="flex items-center gap-1">
          <button onClick={()=> current && onToggleFav?.(current.id)} className={`px-3 py-2 rounded ${isFav? 'text-yellow-300':'text-gray-300'} hover:bg-white/10`} title="Yêu thích">{isFav? '♥':'♡'}</button>
          <button className="px-3 py-2 rounded hover:bg-white/10" title="Hàng chờ (đang cập nhật)">≡</button>
        </div>
      </div>

      {/* Progress bar */}
      <div className="flex items-center gap-3 mt-2">
        <span className="text-xs tabular-nums w-10 text-right">{fmt(seeking? (seekValue/100)*(duration||0) : currentTime)}</span>
        <input
          type="range"
          min="0"
          max="100"
          step="0.1"
          value={seeking? seekValue : (duration? (currentTime/duration)*100 : 0)}
          onChange={seeking? onSeekMove : onSeekStart}
          onMouseUp={onSeekEnd}
          onTouchEnd={onSeekEnd}
          className="flex-1"
        />
        <span className="text-xs tabular-nums w-10">{fmt(duration)}</span>
      </div>

      <audio ref={audioRef} />

      {/* styles */}
      <style>{`
        .animate-spin-slow { animation: spin 4s linear infinite; }
        @keyframes spin { from { transform: rotate(0deg) } to { transform: rotate(360deg) } }
      `}</style>
    </footer>
  )
}

function IconButton({ icon:Icon, onClick, title, active=false }){
  return (
    <button title={title} onClick={onClick} className={`p-2 rounded hover:bg-white/10 ${active? 'text-green-400':''}`}>
      <Icon/>
    </button>
  )
}

function PrimaryButton({ icon:Icon, onClick, title }){
  return (
    <button title={title} onClick={onClick} className="p-2 rounded-full bg-green-500 hover:bg-green-400 text-black shadow">
      <Icon/>
    </button>
  )
}

// --- Tiny SVG Icons ---
function PlayIcon(){ return (<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>) }
function PauseIcon(){ return (<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg>) }
function PrevIcon(){ return (<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M6 6h2v12H6zM9.5 12l8.5 6V6z"/></svg>) }
function NextIcon(){ return (<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M16 6h2v12h-2zM14.5 12L6 18V6z"/></svg>) }
function ShuffleIcon(){ return (<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M17 3h4v4h-2V6h-2a5 5 0 0 0-4.47 2.76l-.7 1.4A7 7 0 0 1 6 13H3v-2h3a5 5 0 0 0 4.47-2.76l.7-1.4A7 7 0 0 1 17 5h2V3zM3 17h2v-2h2a7 7 0 0 1 6.3 3.89l.7 1.4A5 5 0 0 0 17 23h2v-1h2v-4h-4v2h-2a3 3 0 0 1-2.7-1.67l-.7-1.4A9 9 0 0 0 7 15H5v2H3z"/></svg>) }
function RepeatIcon(){ return (<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M7 7h11v5l3-3-3-3V1l-3 3H7a5 5 0 0 0-5 5v3h2V9a3 3 0 0 1 3-3zm10 10H6v-5l-3 3 3 3v5l3-3h8a5 5 0 0 0 5-5v-3h-2v3a3 3 0 0 1-3 3z"/></svg>) }
function RepeatAllIcon(){ return (<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M7 7h7v3l4-4-4-4v3H7a5 5 0 0 0-5 5v3h2V10a3 3 0 0 1 3-3zm10 10H10v-3l-4 4 4 4v-3h7a5 5 0 0 0 5-5v-3h-2v3a3 3 0 0 1-3 3z"/></svg>) }
function RepeatOneIcon(){ return (<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M7 7h7v3l4-4-4-4v3H7a5 5 0 0 0-5 5v3h2V10a3 3 0 0 1 3-3zm10 10H10v-3l-4 4 4 4v-3h7a5 5 0 0 0 5-5v-3h-2v3a3 3 0 0 1-3 3zM12 8h2v6h-2z"/></svg>) }
function VolumeIcon(){ return (<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M4 9v6h4l5 4V5L8 9H4z"/></svg>) }
function MuteIcon(){ return (<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M16.5 12l3.5 3.5-1.5 1.5L15 13.5 11.5 17H8v-3H4V9h4l7-5v7.5l3 3z"/></svg>) }
