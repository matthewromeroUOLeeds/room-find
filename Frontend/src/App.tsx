import './App.css'
import FloorPlan from './FloorPlan'
import RouteOverlay from './RouteOverlay'
import MapViewport, { type MapViewportHandle } from './MapViewport'
// import type { FloorGeometry, NavigationGraph } from '../../Data/src/types';
import { type RouteResponse, type Building, type FloorGeometry, type ConnectorPreference } from '../../Data/src/types';
import { buildRouteSummary } from './routeSummary';
import {useState, useEffect, useRef,} from 'react';

const API_BASE_URL = import.meta.env.PROD ? "https://room-find-api.vercel.app" : "";


function App() {

  const [buildings, setBuidlings] = useState<Building[]>([]);
  const [currBuildingId, setCurrBuildingId] = useState("");
  const [chosenEntrance, setChosenEntrance] = useState("");
  const [chosenRoom, setChosenRoom] = useState("");
  const [betweenFloors, setBetweenFloors] = useState<ConnectorPreference>("none");
  const [routeData, setRouteData] = useState<RouteResponse | null>(null);
  const mapViewportRef = useRef<MapViewportHandle>(null);
  const [floorplanGeometries, setFloorplanGeometries] = useState<FloorGeometry[]>([]);
  const [selectedFloorId, setSelectedFloorId] = useState("")

  const routeRequest = useRef<AbortController | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);

  useEffect(() => {
    async function getBuildingsInfo() {
      const response = await fetch(`${API_BASE_URL}/api/buildings`)

      if (!response.ok) {
        throw new Error("Failed To Load Buildings")
      }

      const buildingsInfo = await response.json()
      setBuidlings(buildingsInfo)
      if (buildingsInfo.length > 0) {
        setCurrBuildingId(buildingsInfo[0].id);
      }
    }

    getBuildingsInfo().catch(console.error)

  }, [])

useEffect(() => {
  setFloorplanGeometries([]);
  setSelectedFloorId("");
  setRouteData(null);

  if (!currBuildingId) return;

  const controller = new AbortController();

  async function loadFloorPlan() {
    const res = await fetch(
      `${API_BASE_URL}/api/buildings/${encodeURIComponent(currBuildingId)}/floorplan`,
      { signal: controller.signal }
    );

    if (!res.ok) {
      throw new Error("Could not load floor plan");
    }

    const geometry = await res.json();

    if (!controller.signal.aborted) {
      setFloorplanGeometries(geometry);
      setSelectedFloorId(geometry[0]?.floor_id ?? "");
    }
  }

  loadFloorPlan().catch((error) => {
    if (!controller.signal.aborted) {
      console.error(error);
    }
  });

  return () => controller.abort();
}, [currBuildingId]);

const selectedBuilding = buildings.find((building) => building.id === currBuildingId)
const selectedBuildingRooms = selectedBuilding?.rooms ?? []
const selectedBuildingEntrances = selectedBuilding?.entrances ?? []
const hasMultipleFloors = (selectedBuilding?.floors.length ?? 0) > 1

const floorNameForOption = (floorId: string) => selectedBuilding?.floors.find(({ id }) => id === floorId)?.name ?? floorId

useEffect(() => {
  if (!hasMultipleFloors) setBetweenFloors("none")
}, [hasMultipleFloors])

const buildingNameOptions = buildings.map(number => {
  return <option key={number.id} value={number.id}>{number.name}</option>
})

const buildingFloorOptions = floorplanGeometries.map(floor => {
  return <option key={floor.floor_id} value={floor.floor_id}>{floorNameForOption(floor.floor_id)}</option>
})

const buildingRoomOptions = selectedBuildingRooms.map(room => {
  const floor = floorNameForOption(room.floor)
  return <option key={room.id} value={room.id}>{room.name}{hasMultipleFloors ? ` · ${floor}` : ''}</option>
})

const buildingEntranceOptions = selectedBuildingEntrances.map(entrance => {
  const floor = floorNameForOption(entrance.floor)
  return <option key={entrance.id} value={entrance.id}>{entrance.name}{hasMultipleFloors ? ` · ${floor}` : ''}</option>
})



function resetRoute() {
  routeRequest.current?.abort();
  routeRequest.current = null;

  setRouteData(null);
  setRouteError(null);
  setRouteLoading(false);
}

useEffect(() => {
  return () => routeRequest.current?.abort();
}, [])

async function postRouteData() {
  if (!currBuildingId || !chosenEntrance || !chosenRoom || routeLoading) {
    return;
  }

  routeRequest.current?.abort();

  const controller = new AbortController();
  routeRequest.current = controller;

  setRouteLoading(true);
  setRouteError(null);
  setRouteData(null);

  try {
    const response = await fetch(`${API_BASE_URL}/api/route`, {
      method:"POST",
      headers:{
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        building_id: currBuildingId,
        chosenEntrance: chosenEntrance,
        chosenRoom: chosenRoom,
        betweenFloors,
      }), 
    })
    
    if (!response.ok) {
      const errorData = await response.json().catch(() => null)

      const message = typeof errorData?.detail === "string"
                      ? errorData.detail
                      : `Could not generate the route HTTP ${response.status}`
      throw new Error(message);
    }

    const data = await response.json()

    if (routeRequest.current === controller){
      setRouteData(data)
      setSelectedFloorId(data.segments[0]?.floor_id ?? selectedFloorId);
    }

  } catch(error) {
    if (!controller.signal.aborted && routeRequest.current === controller){
      setRouteError(
        error instanceof Error ? error.message : "Could not generate route"
      );      
    }


  }finally {
    if (routeRequest.current === controller){
      routeRequest.current = null;
      setRouteLoading(false)
    }
  }

}

const floorplanGeometry = floorplanGeometries.find(
  (floor) => floor.floor_id === selectedFloorId
);

const selectedFloorName = selectedBuilding?.floors.find(({ id }) => id === selectedFloorId)?.name
  ?? selectedFloorId;

const visibleSegments = routeData?.segments.filter(
  (segment) => segment.floor_id === selectedFloorId
) ?? [];

const floorName = (floorId: string) => selectedBuilding?.floors.find(({ id }) => id === floorId)?.name ?? floorId;
const routeStartFloor = routeData?.segments[0]?.floor_id;
const routeDestinationFloor = routeData?.segments.at(-1)?.floor_id;
const routeSummaryText = buildRouteSummary(routeData, selectedBuilding, chosenEntrance, chosenRoom);
const startPoint = routeData?.segments[0]?.floor_id === selectedFloorId ? routeData.segments[0].points[0] : undefined;
const destinationSegment = routeData?.segments.at(-1);
const destinationPoint = destinationSegment?.floor_id === selectedFloorId ? destinationSegment.points.at(-1) : undefined;
const segments = visibleSegments.map((segment, index) => (
    <RouteOverlay
      key={index}
      route={segment.points}
      startPoint={segment === routeData?.segments[0] ? startPoint : undefined}
      destinationPoint={segment === destinationSegment ? destinationPoint : undefined}
    />
))
const displayedTransition = routeData?.transitions.find(({ from_floor, to_floor }) =>
  from_floor === selectedFloorId || to_floor === selectedFloorId
);
const highlightedConnectorId = displayedTransition?.connector_id;


  return (
    <div className="app-shell">
      <main className="app-main">
        <section className="route-panel" aria-labelledby="route-heading">
          <div className="intro-copy">
            <h1 id="route-heading">Room Find</h1>
            <p className="supporting-copy">Find a room and follow the shortest route through campus buildings.</p>
          </div>

          <div className={`route-controls${hasMultipleFloors ? "" : " route-controls-single-floor"}`}>
            <div className="field field-building">
              <label htmlFor="building-select">1. Building</label>
              <select id="building-select" value={currBuildingId} onChange={(event) => {
                resetRoute();
                setChosenEntrance("");
                setChosenRoom("");
                setCurrBuildingId(event.target.value);
              }}>
                <option value="">Choose a building</option>
                {buildingNameOptions}
              </select>
            </div>

            <div className="field">
              <label htmlFor="entrance-select">2. Entrance</label>
              <select id="entrance-select" value={chosenEntrance} onChange={(event) =>{
                resetRoute();
                setChosenEntrance(event.target.value);
              }}>
                <option value="">Select entrance</option>
                {buildingEntranceOptions}
              </select>
            </div>

            <div className="field">
              <label htmlFor="room-select">3. Destination</label>
              <select id="room-select" value={chosenRoom} onChange={(event) => {
                resetRoute();
                setChosenRoom(event.target.value);
              }}>
                <option value="">Select room</option>
                {buildingRoomOptions}
              </select>
            </div>

            {hasMultipleFloors && <div className="field">
              <label htmlFor="between-floors-select">Lift/stair preference — optional</label>
              <select id="between-floors-select" value={betweenFloors} onChange={(event) => {
                resetRoute();
                setBetweenFloors(event.target.value as ConnectorPreference);
              }}>
                <option value="none">No preference</option>
                <option value="lift">Prefer lift</option>
                <option value="stairs">Prefer stairs</option>
              </select>
            </div>}

            <button
              className="generate-button"
              onClick={postRouteData}
              disabled={!currBuildingId || !chosenEntrance || !chosenRoom || routeLoading}
            >
              {routeLoading ? "Showing route…" : "Show route"}
            </button>
          </div>

          <div className="feedback">
            {!currBuildingId && <p className="selection-guidance">Choose a building to continue.</p>}
            {currBuildingId && !chosenEntrance && <p className="selection-guidance">Choose an entrance to continue.</p>}
            {currBuildingId && chosenEntrance && !chosenRoom && <p className="selection-guidance">Choose a destination room to continue.</p>}
            {routeLoading && <p className="status-message" role="status">Calculating your route…</p>}
            {routeError && <p className="error-message" role="alert">{routeError}</p>}
            {routeData?.notice && <p className="notice-message" role="status">{routeData.notice}</p>}
          </div>

        </section>

        <section className="map-section" aria-labelledby="map-heading">
          <div className="map-toolbar">
            <div className="map-title">
              <h2 id="map-heading">{selectedBuilding?.name ?? "Select a building"}</h2>
              {selectedFloorName && <p className="floor-context">{selectedFloorName}</p>}
            </div>
            <div className="route-floor-nav" aria-label="Route floor navigation">
              <button
                type="button"
                className="route-floor-button"
                disabled={!routeData || !routeStartFloor}
                aria-pressed={selectedFloorId === routeStartFloor}
                aria-label={`View start, ${routeStartFloor ? floorName(routeStartFloor) : 'unavailable'}`}
                onClick={() => routeStartFloor && setSelectedFloorId(routeStartFloor)}
              >
                <span>View start · {routeStartFloor ? floorName(routeStartFloor) : '—'}</span>
              </button>
              <button
                type="button"
                className="route-floor-button"
                disabled={!routeData || !routeDestinationFloor}
                aria-pressed={selectedFloorId === routeDestinationFloor}
                aria-label={`View destination, ${routeDestinationFloor ? floorName(routeDestinationFloor) : 'unavailable'}`}
                onClick={() => routeDestinationFloor && setSelectedFloorId(routeDestinationFloor)}
              >
                <span>View destination · {routeDestinationFloor ? floorName(routeDestinationFloor) : '—'}</span>
              </button>
            </div>
            <div className="field floor-field">
              <label htmlFor="floor-select">Displayed floor</label>
              <select
                id="floor-select"
                value={selectedFloorId}
                onChange={(event) => setSelectedFloorId(event.target.value)}
                disabled={floorplanGeometries.length === 0}
              >
                {buildingFloorOptions}
              </select>
            </div>
          </div>

          <div className="map-view-controls" aria-label="Map view controls">
            <div className="map-legend" aria-label="Map key">
              <span className="map-legend-item"><i className="map-legend-swatch map-legend-route" aria-hidden="true" />Route</span>
              <span className="map-legend-item"><i className="map-legend-swatch map-legend-start" aria-hidden="true" />Start</span>
              <span className="map-legend-item"><i className="map-legend-swatch map-legend-destination" aria-hidden="true" />Destination</span>
              <span className="map-legend-item"><i className="map-legend-swatch map-legend-stairs" aria-hidden="true" />Stairs</span>
              <span className="map-legend-item"><i className="map-legend-swatch map-legend-lift" aria-hidden="true" />Lift</span>
              <span className="map-legend-item"><i className="map-legend-swatch map-legend-door" aria-hidden="true" />Doors</span>
            </div>
            <button type="button" onClick={() => mapViewportRef.current?.zoomIn()} className="map-control" aria-label="Zoom in">+</button>
            <button type="button" onClick={() => mapViewportRef.current?.zoomOut()} className="map-control" aria-label="Zoom out">−</button>
            <button type="button" onClick={() => mapViewportRef.current?.resetView()} className="map-control" aria-label="Reset map view">Reset view</button>
          </div>

          <MapViewport
            ref={mapViewportRef}
            buildingId={currBuildingId}
            dimensionsKey={`${floorplanGeometry?.width ?? 0}x${floorplanGeometry?.height ?? 0}`}
          >
          <div className="floorplan" aria-busy={routeLoading}>
            {floorplanGeometry ? (
              <FloorPlan
                geometry={floorplanGeometry}
                highlightedConnectorId={highlightedConnectorId}
                floorLabel={selectedFloorName}
                roomNames={Object.fromEntries(selectedBuildingRooms.map(({ id, name }) => [id, name]))}
                entranceNames={Object.fromEntries(selectedBuildingEntrances.map(({ id, name }) => [id, name]))}
                onEntranceSelect={(entranceId) => { resetRoute(); setChosenEntrance(entranceId); }}
              >{segments}</FloorPlan>
            ) : (
              <p className="empty-map">Choose a building to view its floor plan.</p>
            )}
          </div>
          </MapViewport>
          <p className="route-summary" role="status" aria-live="polite">{routeSummaryText ?? '\u00a0'}</p>
        </section>
      </main>
      <details className="about-panel">
        <summary>About Room Find</summary>
        <div className="about-copy">
          <p>Choose a building, entrance and room to see a route across floors, with an optional lift or stair preference.</p>
          <p>The interface uses React, TypeScript, Vite and SVG. A Python FastAPI backend serves JSON building data and calculates shortest paths with Dijkstra’s algorithm.</p>
          <p>Worsley is a photo-derived schematic with approximate geometry, and some room and access details still need verification. A lift preference does not certify a fully accessible route. Room Find does not detect live indoor position, verify measurements or replace production building guidance.</p>
          <p><a href="https://github.com/matthewromeroUOLeeds/room-find" target="_blank" rel="noopener noreferrer">Github Repository</a></p>
        </div>
      </details>
    </div>
  )
}

export default App
