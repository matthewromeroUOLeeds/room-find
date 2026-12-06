import type { Building, RouteResponse } from '../../Data/src/types'

function floorName(building: Building, floorId: string) {
  return building.floors.find((floor) => floor.id === floorId)?.name ?? floorId
}
function connectorDescription(route: RouteResponse) {
  const kinds = [...new Set(route.transitions.map((transition) => transition.kind))]
  if (kinds.length === 0) return 'on the same floor'
  if (kinds.length === 1) return `via ${kinds[0]}`
  return `via ${kinds.join(' and ')}`
}

export function buildRouteSummary(
  route: RouteResponse | null,
  building: Building | undefined,
  entranceId: string,
  roomId: string,
) {
  if (!route || !building) return null
  const entrance = building.entrances.find((item) => item.id === entranceId)?.name ?? entranceId
  const room = building.rooms.find((item) => item.id === roomId)?.name ?? roomId
  const destinationFloorId = route.segments.at(-1)?.floor_id
  if (!destinationFloorId) return null
  return `Route ready: ${entrance} → ${room}, ${floorName(building, destinationFloorId)} · ${connectorDescription(route)}`
}
