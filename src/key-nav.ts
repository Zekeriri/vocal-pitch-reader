export type NavDirection = 'up' | 'down' | 'left' | 'right'

export type NavRect = {
  id: string
  left: number
  top: number
  right: number
  bottom: number
}

const AHEAD = 4

export function navDirection(code: string): NavDirection | null {
  switch (code) {
    case 'ArrowUp':
    case 'KeyW':
      return 'up'
    case 'ArrowDown':
    case 'KeyS':
      return 'down'
    case 'ArrowLeft':
    case 'KeyA':
      return 'left'
    case 'ArrowRight':
    case 'KeyD':
      return 'right'
    default:
      return null
  }
}

export function isConfirmKey(code: string): boolean {
  return code === 'Enter' || code === 'NumpadEnter' || code === 'Space'
}

/** The control most directly ahead. Straight neighbours beat a nearer diagonal. */
export function nextNavId(items: readonly NavRect[], currentId: string, direction: NavDirection): string | null {
  const current = items.find((item) => item.id === currentId)
  if (!current) return null
  let best: { item: NavRect; main: number; cross: number } | null = null
  for (const item of items) {
    if (item.id === currentId) continue
    const placed = placement(current, item, direction)
    if (placed == null) continue
    if (best == null || better(placed, item, best)) best = { item, ...placed }
  }
  return best?.item.id ?? null
}

function better(
  placed: { main: number; cross: number },
  item: NavRect,
  best: { item: NavRect; main: number; cross: number },
): boolean {
  if (placed.main < best.main - 0.5) return true
  if (placed.main > best.main + 0.5) return false
  if (placed.cross < best.cross - 0.5) return true
  if (placed.cross > best.cross + 0.5) return false
  if (item.top !== best.item.top) return item.top < best.item.top
  return item.left < best.item.left
}

function placement(from: NavRect, to: NavRect, direction: NavDirection): { main: number; cross: number } | null {
  const start = center(from)
  const end = center(to)
  const dx = end.x - start.x
  const dy = end.y - start.y
  let main = 0
  let cross = 0
  if (direction === 'right') {
    main = dx
    cross = Math.abs(dy)
  } else if (direction === 'left') {
    main = -dx
    cross = Math.abs(dy)
  } else if (direction === 'down') {
    main = dy
    cross = Math.abs(dx)
  } else {
    main = -dy
    cross = Math.abs(dx)
  }
  if (main <= AHEAD) return null
  const aligned = crossOverlap(from, to, direction)
  if (!aligned && cross > main * 1.15 + 48) return null
  return { main: aligned ? main : main + 10000, cross }
}

function crossOverlap(from: NavRect, to: NavRect, direction: NavDirection): boolean {
  if (direction === 'left' || direction === 'right') {
    return Math.min(from.bottom, to.bottom) - Math.max(from.top, to.top) > AHEAD
  }
  return Math.min(from.right, to.right) - Math.max(from.left, to.left) > AHEAD
}

function center(item: NavRect): { x: number; y: number } {
  return { x: (item.left + item.right) / 2, y: (item.top + item.bottom) / 2 }
}

const TARGET = 'is-key-target'

let current: HTMLElement | null = null
let navSeq = 0

export function installKeyNav(): void {
  window.addEventListener('keydown', onKey)
  document.addEventListener('pointerdown', onPointerDown, true)
  setCurrent(defaultControl(visibleControls()))
}

function onPointerDown(event: Event): void {
  if (!(event.target instanceof Element)) return
  const control = controlFrom(event.target)
  if (!control || !isOnScreen(control)) return
  setCurrent(control)
}

function controlFrom(target: Element): HTMLElement | null {
  const direct = target.closest('button, select, input[type="range"], input[type="checkbox"]')
  if (direct instanceof HTMLElement) return direct
  const label = target.closest('label')
  if (label instanceof HTMLLabelElement && label.control instanceof HTMLElement) return label.control
  return null
}

function onKey(event: KeyboardEvent): void {
  if (event.altKey || event.ctrlKey || event.metaKey || isTyping(event.target)) return
  const direction = navDirection(event.code)
  if (direction) {
    event.preventDefault()
    move(direction)
    return
  }
  if (!isConfirmKey(event.code) || event.repeat) return
  event.preventDefault()
  const visible = visibleControls()
  if (!current || !visible.includes(current)) setCurrent(defaultControl(visible))
  if (!current || isDisabled(current)) return
  if (current instanceof HTMLButtonElement || current instanceof HTMLInputElement) current.click()
}

function move(direction: NavDirection): void {
  const visible = visibleControls()
  if (!current || !visible.includes(current)) setCurrent(defaultControl(visible))
  if (!current) return
  const landable = visible.filter((item) => !isDisabled(item))
  const pool = landable.includes(current) ? landable : [current, ...landable]
  const nextId = nextNavId(pool.map(toRect), navId(current), direction)
  const next = landable.find((item) => navId(item) === nextId)
  if (next) {
    setCurrent(next)
    next.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    return
  }
  if (canNudge(current, direction)) nudge(current, direction)
}

function defaultControl(visible: HTMLElement[]): HTMLElement | null {
  return (
    visible.find((item) => item.classList.contains('primary') && !isDisabled(item)) ??
    visible.find((item) => !isDisabled(item)) ??
    null
  )
}

function visibleControls(): HTMLElement[] {
  const nodes = document.querySelectorAll<HTMLElement>('button, select, input[type="range"], input[type="checkbox"]')
  return [...nodes].filter(isOnScreen)
}

function isOnScreen(element: HTMLElement): boolean {
  if (!element.isConnected) return false
  for (let node: HTMLElement | null = element; node; node = node.parentElement) {
    if (node.hidden) return false
  }
  const style = getComputedStyle(element)
  if (style.display === 'none' || style.visibility === 'hidden') return false
  const rect = element.getBoundingClientRect()
  return rect.width >= 2 && rect.height >= 2
}

function isDisabled(element: HTMLElement): boolean {
  return (
    (element instanceof HTMLButtonElement ||
      element instanceof HTMLSelectElement ||
      element instanceof HTMLInputElement) &&
    element.disabled
  )
}

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (target instanceof HTMLTextAreaElement || target.isContentEditable) return true
  if (!(target instanceof HTMLInputElement)) return false
  return target.type !== 'range' && target.type !== 'checkbox' && target.type !== 'button'
}

function canNudge(element: HTMLElement, direction: NavDirection): boolean {
  if (direction !== 'left' && direction !== 'right') return false
  if (isDisabled(element)) return false
  if (element instanceof HTMLSelectElement) return true
  return element instanceof HTMLInputElement && element.type === 'range'
}

function nudge(element: HTMLElement, direction: NavDirection): void {
  const sign = direction === 'right' ? 1 : -1
  if (element instanceof HTMLSelectElement) {
    if (element.options.length === 0) return
    const next = Math.min(element.options.length - 1, Math.max(0, element.selectedIndex + sign))
    if (next === element.selectedIndex) return
    element.selectedIndex = next
    element.dispatchEvent(new Event('change', { bubbles: true }))
    return
  }
  if (!(element instanceof HTMLInputElement) || element.type !== 'range') return
  const step = Number(element.step) || 1
  const min = Number(element.min)
  const max = Number(element.max)
  const steps = Math.round((Number(element.value) - min) / step)
  const value = Math.min(max, Math.max(min, min + (steps + sign) * step))
  const places = (element.step.split('.')[1] ?? '').length
  element.value = value.toFixed(places)
  element.dispatchEvent(new Event('input', { bubbles: true }))
}

function toRect(element: HTMLElement): NavRect {
  const rect = element.getBoundingClientRect()
  return { id: navId(element), left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom }
}

function navId(element: HTMLElement): string {
  if (!element.dataset.navId) {
    navSeq += 1
    element.dataset.navId = String(navSeq)
  }
  return element.dataset.navId
}

function setCurrent(element: HTMLElement | null): void {
  current?.classList.remove(TARGET)
  current = element
  current?.classList.add(TARGET)
}
