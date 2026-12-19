import { unlockSound } from './sound'
import { navigate } from '../site/router'
let requested = false
export function startFilm() {
  unlockSound() // Resume audio in the original click, before routing mounts the film.
  requested = true
  navigate('/film')
}
export const shouldAutoPlay = () => requested
export const clearAutoPlay = () => {
  requested = false
}
