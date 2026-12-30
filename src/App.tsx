import { useEffect } from 'react'
import { Home } from './Home'
import { Play } from './Play'
import { syncWithMac, useStore } from './lib/store'

/** Which lesson is open is saved too, so the app starts on the question you left. */
export function App() {
  const { lessons, saved } = useStore()
  useEffect(() => void syncWithMac(), [])
  const lesson = lessons.find((l) => l.id === saved.open)
  return lesson === undefined ? <Home /> : <Play key={lesson.id} lesson={lesson} />
}
