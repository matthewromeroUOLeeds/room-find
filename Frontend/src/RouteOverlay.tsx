import type { Point } from '../../Data/src/types'

//Draws a route as one line through its nodes. Render it as a child of <FloorPlan>.
export default function RouteOverlay({route}: {route: Point[ ]}) {
    const points = route.map(({ x, y }) => `${x},${y}`).join(" ");
    const motionPath = route.map(({ x, y }, index) => `${index === 0 ? 'M' : 'L'} ${x} ${y}`).join(' ');
    return (
        <g aria-label="Walking route">
            <polyline points={points} fill="none" stroke="#d6336c" strokeWidth={0.25}
                strokeLinecap="round" strokeLinejoin="round" aria-label="Route" />
            {route.length > 0 && <g aria-label="Walking person">
                <animateMotion dur="8s" repeatCount="indefinite" rotate="auto" path={motionPath} />
                <g transform="translate(-1.7 -3.4) scale(0.14)" fill="#1e293b">
                    <circle cx="12" cy="4" r="2.5" />
                    <path d="M 12 7.5 C 11 7.5, 9.5 8, 9 9 L 8 11.5 C 7.8 12, 8.2 12.5, 8.7 12.5 C 9.2 12.5, 9.5 12, 9.7 11.5 L 10.5 9.5 L 10.5 14.5 L 8.5 18.5 C 8.3 19, 8.6 19.5, 9.1 19.5 C 9.5 19.5, 9.8 19.2, 10 18.8 L 11.7 15.3 L 12.7 15.3 L 14 18.8 C 14.2 19.2, 14.5 19.5, 14.9 19.5 C 15.4 19.5, 15.7 19, 15.5 18.5 L 13.5 14.5 L 13.5 9.5 L 14.3 11.5 C 14.5 12, 14.8 12.5, 15.3 12.5 C 15.8 12.5, 16.2 12, 16 11.5 L 15 9 C 14.5 8, 13 7.5, 12 7.5 Z" />
                </g>
            </g>}
        </g>
    )
}
