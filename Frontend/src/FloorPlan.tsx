import type { ReactNode } from 'react';
import type { FloorGeometry, Orientation, Point } from '../../Data/src/types';
import { ENTRANCE_COLOUR, ROOM_HIGHLIGHT } from './colours';

//End points of an opening (door or entrance) of the given length, centred on its position.
function openingEnds(point: Point, orientation: Orientation, length = 1) {
    const half = length / 2
    return orientation === 'horizontal'
        ? {x1: point.x - half, y1: point.y, x2: point.x + half, y2: point.y}
        : {x1: point.x, y1: point.y - half, x2: point.x, y2: point.y + half}
}

function clamp(value: number, minimum: number, maximum: number) {
    return Math.min(Math.max(value, minimum), maximum)
}

function footprint(points: Point[]) {
    const xs = points.map(({ x }) => x)
    const ys = points.map(({ y }) => y)
    return {
        width: Math.max(...xs) - Math.min(...xs),
        height: Math.max(...ys) - Math.min(...ys),
    }
}

function shortLabel(label: string) {
    const cleanLabel = label.replace(/\s+/g, ' ').trim()
    if (cleanLabel.length <= 28) return cleanLabel

    const words = cleanLabel.split(' ')
    let result = ''
    for (const word of words) {
        const next = result ? `${result} ${word}` : word
        if (next.length > 25) break
        result = next
    }
    return `${result || cleanLabel.slice(0, 22)}…`
}

function wrapLabel(label: string, maximumCharacters: number) {
    const words = shortLabel(label).split(' ')
    const lines: string[] = []
    let current = ''

    for (const word of words) {
        const next = current ? `${current} ${word}` : word
        if (current && next.length > maximumCharacters) {
            lines.push(current)
            current = word
        } else {
            current = next
        }
    }

    if (current) lines.push(current)
    return lines.slice(0, 3)
}

function labelLayout(points: Point[], label: string) {
    const { width, height } = footprint(points)
    const fontSize = clamp(Math.min(width * 0.2, height * 0.24), 0.3, 0.86)
    const maximumCharacters = Math.max(6, Math.floor(width / (fontSize * 0.58)))
    const lines = wrapLabel(label, maximumCharacters)
    return { fontSize, lineHeight: fontSize * 1.12, lines }
}

function centre(points: Point[]) {
    return points.reduce(
        (total, point) => ({ x: total.x + point.x / points.length, y: total.y + point.y / points.length }),
        { x: 0, y: 0 },
    )
}

//children are drawn on top of the floorplan, in floorplan coordinates (e.g. a navigation overlay)
//highlightRoomId shades one room, e.g. the destination of the current route
export default function FloorPlan({geometry, highlightRoomId, highlightedConnectorId, roomNames = {}, entranceNames = {}, floorLabel, onEntranceSelect, children}: {geometry: FloorGeometry, highlightRoomId?: string | undefined, highlightedConnectorId?: string, roomNames?: Record<string, string>, entranceNames?: Record<string, string>, floorLabel?: string, onEntranceSelect?: (entranceId: string) => void, children?: ReactNode}) {
    const { width, height, outline, rooms, corridors, doors, entrances, stairs, lifts } = geometry


    const [out_p1, out_p2, out_p3, out_p4] = outline
    const outline_points = `${out_p1.x},${out_p1.y} ${out_p2.x},${out_p2.y} ${out_p3.x},${out_p3.y} ${out_p4.x},${out_p4.y}`
    const outline_polygon = <polygon points={outline_points} fill="none" stroke="black" strokeWidth={0.1}></polygon>

    const corridor_polygons = corridors.map((corridor) => {
        const points_arr = corridor.points
        let points = ``
        points_arr.forEach(point => points += `${point.x},${point.y} `)
        return <polygon key={corridor.id} points={points} fill="none" stroke="black" strokeWidth={0.1}></polygon>
    })

    const room_polygons = rooms.map((room) => {
        const [p1, p2, p3, p4] = room.room_points
        const points = `${p1.x},${p1.y} ${p2.x},${p2.y} ${p3.x},${p3.y} ${p4.x},${p4.y}`
        const fill = room.room_id === highlightRoomId ? ROOM_HIGHLIGHT : "none"
        return <polygon key={room.room_id} points={points} fill={fill} stroke="black" strokeWidth={0.1}></polygon>
    })

    const room_labels = rooms.map((room) => {
        const label = roomNames[room.room_id] ?? room.room_id;
        const label_point = room.room_label;
        const { fontSize, lineHeight, lines } = labelLayout(room.room_points, label)
        const firstLineY = label_point.y - ((lines.length - 1) * lineHeight) / 2

        return (
            <text
                key={room.room_id}
                x={label_point.x}
                y={firstLineY}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize={fontSize}
                fill="#18324a"
                stroke="#fbfcfa"
                strokeWidth={fontSize * 0.12}
                paintOrder="stroke"
                pointerEvents="none"
            >
                {lines.map((line, index) => (
                    <tspan key={`${room.room_id}-${index}`} x={label_point.x} dy={index === 0 ? 0 : lineHeight}>{line}</tspan>
                ))}
            </text>
        )
    })

    const door_geometry = doors.map((door) => {
        return <line key={door.room_id} {...openingEnds(door.position, door.orientation)}
                stroke="blue" strokeWidth={0.2} strokeLinecap='butt'></line>
    })

    const entrance_geometry = entrances.map((entrance) => {
        return <line key={entrance.entrance_id} {...openingEnds(entrance.position, entrance.orientation)}
                stroke={ENTRANCE_COLOUR} strokeWidth={0.3} strokeLinecap='butt' className="map-entrance-hitarea" tabIndex={0} role="button" aria-label={`Select ${entranceNames[entrance.entrance_id] ?? entrance.entrance_id} as starting point`} onClick={() => onEntranceSelect?.(entrance.entrance_id)} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onEntranceSelect?.(entrance.entrance_id); } }}></line>
    })

    const entrance_labels = entrances.map((entrance) => {
        const entrance_point = entrance.position
        const entrance_label = entranceNames[entrance.entrance_id] ?? `Entrance ${entrance.entrance_id.slice(-2)}`
        const fontSize = clamp(Math.min(width, height) * 0.05, 0.42, 0.8)
        const lines = wrapLabel(entrance_label, 18)
        const lineHeight = fontSize * 1.12
        const firstLineY = entrance_point.y - ((lines.length - 1) * lineHeight) / 2
        const label = (x: number, y: number, textAnchor: 'start' | 'middle' | 'end') => (
            <text key={entrance.entrance_id} x={x} y={y} textAnchor={textAnchor} dominantBaseline="middle" fontSize={fontSize} fill="#18324a" stroke="#fbfcfa" strokeWidth={fontSize * 0.1} paintOrder="stroke">
                {lines.map((line, index) => <tspan key={`${entrance.entrance_id}-${index}`} x={x} dy={index === 0 ? 0 : lineHeight}>{line}</tspan>)}
            </text>
        )

        if (Math.abs(entrance_point.y) < 0.001) {
            return label(entrance_point.x, entrance_point.y - 0.65, 'middle')
        }

        if (Math.abs(entrance_point.y - height) < 0.001) {
            return label(entrance_point.x, entrance_point.y + 0.8, 'middle')
        }

        if (entrance_point.x === 0) {
                return label(entrance_point.x - 0.5, firstLineY, 'end')
        }else {
            return label(entrance_point.x + 0.5, firstLineY, 'start')
        }
    })

    const stairs_geometry = stairs.map((stair) => {
        return ( 
        <polygon
            key={stair.connector_id}
            points={stair.connector_points.map(({ x, y }) => `${x},${y}`).join(" ")}
            fill="#fef3c7"
            stroke={stair.connector_id === highlightedConnectorId ? "#0f766e" : "#92400e"}
            strokeWidth={stair.connector_id === highlightedConnectorId ? 0.28 : 0.1}
            strokeDasharray={stair.connector_id === highlightedConnectorId ? "0.7 0.35" : undefined}
        >
            <title>{stair.name}</title>
        </polygon>)
    })

    const lifts_geometry = lifts.map((lift) => {
        return(
        <polygon
            key={lift.connector_id}
            points={lift.connector_points.map(({ x, y }) => `${x},${y}`).join(" ")}
            fill="#DBEAFE"
            stroke={lift.connector_id === highlightedConnectorId ? "#0f766e" : "#1D4ED8"}
            strokeWidth={lift.connector_id === highlightedConnectorId ? 0.28 : 0.1}
            strokeDasharray={lift.connector_id === highlightedConnectorId ? "0.7 0.35" : undefined}
        >
        <title>{lift.name}</title>
        </polygon>
        )
    })

    const connector_labels = [...stairs, ...lifts].map((connector) => {
        const point = centre(connector.connector_points)
        const { width, height } = footprint(connector.connector_points)
        const fontSize = clamp(Math.min(width * 0.18, height * 0.22), 0.28, 0.68)
        const label = connector.name.replace(/\b(stairs?|lifts?)\b/i, (match) => match[0].toUpperCase() + match.slice(1).toLowerCase())
        const lines = wrapLabel(label, Math.max(6, Math.floor(width / (fontSize * 0.58))))
        const lineHeight = fontSize * 1.1

        return (
            <text
                key={`label-${connector.connector_id}`}
                x={point.x}
                y={point.y - ((lines.length - 1) * lineHeight) / 2}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize={fontSize}
                fill="#18324a"
                stroke="#fbfcfa"
                strokeWidth={fontSize * 0.12}
                paintOrder="stroke"
            >
                {lines.map((line, index) => <tspan key={`${connector.connector_id}-${index}`} x={point.x} dy={index === 0 ? 0 : lineHeight}>{line}</tspan>)}
            </text>
        )
    })

const connector_openings = [...stairs, ...lifts].map((connector) => {
  const isHighlighted = connector.connector_id === highlightedConnectorId;
  return (
    <g key={`opening-${connector.connector_id}`}>
      <line
        {...openingEnds(connector.access_position, "horizontal")}
        stroke="blue"
        strokeWidth={0.2}
        strokeLinecap="butt"
      />
      {isHighlighted && <circle cx={connector.access_position.x} cy={connector.access_position.y} r={0.65} fill="none" stroke="#0f766e" strokeWidth={0.18} strokeDasharray="0.35 0.2">
        <title>Selected connector access point</title>
      </circle>}
    </g>
  );
});
    

    return (
        <svg viewBox={`-8 -1 ${width + 14} ${height + 2}`} role="img" aria-label={`Floor plan for ${floorLabel ?? geometry.floor_id}`}>
            {outline_polygon}
            <g className="map-corridors">{corridor_polygons}</g>
            {room_polygons}
            {room_labels}
            {door_geometry}
            {entrance_geometry}
            {entrance_labels}
            {stairs_geometry}
            {lifts_geometry}
            {connector_labels}
            {connector_openings}
            {children}
        </svg>
    )
}
