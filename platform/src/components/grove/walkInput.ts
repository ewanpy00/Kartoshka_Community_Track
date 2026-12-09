// Count a tap in physics time so a press and release between frames still moves the visitor.
export const walkControls = [
  { direction: 'left', label: 'Turn left', glyph: '←' },
  { direction: 'forward', label: 'Walk forward', glyph: '↑' },
  { direction: 'back', label: 'Walk backward', glyph: '↓' },
  { direction: 'right', label: 'Turn right', glyph: '→' },
] as const

export type WalkDirection = (typeof walkControls)[number]['direction']

export class WalkInput {
  private presses = new Map<string, { direction: WalkDirection; held: boolean; remaining: number }>()

  press(source: string, direction: WalkDirection) {
    if (!this.presses.get(source)?.held) this.presses.set(source, { direction, held: true, remaining: 0.18 })
  }
  release(source: string) {
    const press = this.presses.get(source)
    if (press) press.held = false
  }
  cancel(source: string) {
    this.presses.delete(source)
  }
  clear() {
    this.presses.clear()
  }

  step(dt: number) {
    const active = new Set<WalkDirection>()
    for (const [source, press] of this.presses) {
      if (!press.held && press.remaining <= 0) {
        this.presses.delete(source)
        continue
      }
      active.add(press.direction)
      press.remaining -= dt
    }
    return {
      travel: Number(active.has('forward')) - Number(active.has('back')),
      turn: Number(active.has('left')) - Number(active.has('right')),
    }
  }
}

export function keyDirection(event: KeyboardEvent): WalkDirection | undefined {
  switch (event.key.toLowerCase()) {
    case 'arrowup':
    case 'w':
      return 'forward'
    case 'arrowdown':
    case 's':
      return 'back'
    case 'arrowleft':
    case 'a':
      return 'left'
    case 'arrowright':
    case 'd':
      return 'right'
  }
}
