import { describe, expect, it } from 'vitest'
import { isConfirmKey, navDirection, nextNavId, type NavRect } from './key-nav.ts'

function box(id: string, x: number, y: number, width: number, height: number): NavRect {
  return { id, left: x, top: y, right: x + width, bottom: y + height }
}

const row = [box('a', 0, 0, 80, 40), box('b', 100, 0, 80, 40), box('c', 200, 0, 80, 40)]
const grid = [box('a', 0, 0, 80, 40), box('b', 100, 0, 80, 40), box('c', 0, 60, 80, 40), box('d', 100, 60, 80, 40)]

describe('keyboard menu movement', () => {
  it('maps arrows and WASD, and treats enter and space as confirm', () => {
    expect(navDirection('ArrowUp')).toBe('up')
    expect(navDirection('KeyW')).toBe('up')
    expect(navDirection('KeyA')).toBe('left')
    expect(navDirection('KeyS')).toBe('down')
    expect(navDirection('KeyD')).toBe('right')
    expect(navDirection('Enter')).toBeNull()
    expect(isConfirmKey('Space')).toBe(true)
    expect(isConfirmKey('NumpadEnter')).toBe(true)
    expect(isConfirmKey('KeyW')).toBe(false)
  })

  it('moves along a row and stops at the edge', () => {
    expect(nextNavId(row, 'b', 'left')).toBe('a')
    expect(nextNavId(row, 'b', 'right')).toBe('c')
    expect(nextNavId(row, 'a', 'left')).toBeNull()
    expect(nextNavId(row, 'c', 'up')).toBeNull()
  })

  it('prefers the control directly above or below', () => {
    expect(nextNavId(grid, 'a', 'right')).toBe('b')
    expect(nextNavId(grid, 'a', 'down')).toBe('c')
    expect(nextNavId(grid, 'b', 'down')).toBe('d')
    expect(nextNavId(grid, 'd', 'up')).toBe('b')
  })

  it('steps from a side button onto the wide button underneath', () => {
    const items = [box('prev', 0, 0, 100, 40), box('next', 120, 0, 100, 40), box('play', 0, 60, 220, 48)]
    expect(nextNavId(items, 'prev', 'down')).toBe('play')
    expect(nextNavId(items, 'next', 'down')).toBe('play')
    expect(nextNavId(items, 'play', 'up')).toBe('prev')
    expect(nextNavId(items, 'prev', 'right')).toBe('next')
  })
})
