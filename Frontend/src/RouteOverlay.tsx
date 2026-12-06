import type { Point } from '../../Data/src/types'

//Draws a route as one line through its nodes. Render it as a child of <FloorPlan>.
export default function RouteOverlay({route, startPoint, destinationPoint}: {route: Point[]; startPoint?: Point; destinationPoint?: Point}) {
    const points = route.map(({ x, y }) => `${x},${y}`).join(" ");
    return (
        <g className="route-overlay">
            <polyline points={points} fill="none" stroke="#d6336c" strokeWidth={0.25}
                strokeLinecap="round" strokeLinejoin="round" aria-label="Route" />
            {startPoint && <g className="route-marker route-marker-start">
                <circle cx={startPoint.x} cy={startPoint.y} r={0.62} />
                <text x={startPoint.x + 0.8} y={startPoint.y} dominantBaseline="middle">Start</text>
            </g>}
            {destinationPoint && <g className="route-marker route-marker-destination">
                <circle cx={destinationPoint.x} cy={destinationPoint.y} r={0.62} />
                <text x={destinationPoint.x + 0.8} y={destinationPoint.y} dominantBaseline="middle">Destination</text>
            </g>}
        </g>
    )
}
