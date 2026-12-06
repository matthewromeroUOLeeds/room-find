import { describe, expect, it } from 'vitest'
import type { Building, RouteResponse } from '../../Data/src/types'
import { buildRouteSummary } from './routeSummary'

const building: Building = {
  id: 'sample', name: 'Sample', floors: [{ id: 'one', name: 'Level 1' }, { id: 'two', name: 'Level 2' }],
  entrances: [{ id: 'front', name: 'Front Entrance', floor: 'one' }],
  rooms: [{ id: 'room', name: 'Room 204', floor: 'two' }],
}

const route = (transitions: RouteResponse['transitions']): RouteResponse => ({
  segments: [{ floor_id: 'one', points: [{ x: 0, y: 0 }] }, { floor_id: 'two', points: [{ x: 1, y: 1 }] }],
  transitions,
})
describe('buildRouteSummary', () => {
  it('uses readable destination floor and the connector actually used', () => {
    expect(buildRouteSummary(route([{ kind: 'lift', connector_id: 'lift-1', from_floor: 'one', to_floor: 'two' }]), building, 'front', 'room'))
      .toBe('Route ready: Front Entrance → Room 204, Level 2 · via lift')
  })

  it('describes mixed connectors and same-floor routes accurately', () => {
    expect(buildRouteSummary(route([
      { kind: 'stairs', connector_id: 'stairs-1', from_floor: 'one', to_floor: 'two' },
      { kind: 'lift', connector_id: 'lift-1', from_floor: 'two', to_floor: 'one' },
    ]), building, 'front', 'room')).toContain('via stairs and lift')
    expect(buildRouteSummary({ segments: [{ floor_id: 'one', points: [] }], transitions: [] }, building, 'front', 'room'))
      .toContain('on the same floor')
  })
})
