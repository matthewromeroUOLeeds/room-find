import './App.css'
import FloorPlan from './FloorPlan'
import RouteOverlay from './RouteOverlay'
import MapViewport, { type MapViewportHandle } from './MapViewport'
// import type { FloorGeometry, NavigationGraph } from '../../Data/src/types';
import { type RouteResponse, type Building, type FloorGeometry, type ConnectorPreference } from '../../Data/src/types';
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

useEffect(() => {
  if (!hasMultipleFloors) setBetweenFloors("none")
}, [hasMultipleFloors])

const buildingNameOptions = buildings.map(number => {
  return <option key={number.id} value={number.id}>{number.name}</option>
})

const buildingFloorOptions = floorplanGeometries.map(floor => {
  const floorName = selectedBuilding?.floors.find(({ id }) => id === floor.floor_id)?.name ?? floor.floor_id;
  return <option key={floor.floor_id} value={floor.floor_id}>{floorName}</option>
})

const buildingRoomOptions = selectedBuildingRooms.map(room => {
  return <option key={room.id} value={room.id}>{room.name}</option>
})

const buildingEntranceOptions = selectedBuildingEntrances.map(entrance => {
  return <option key={entrance.id} value={entrance.id}>{entrance.name}</option>
})
const selectedEntranceName = selectedBuildingEntrances.find(({ id }) => id === chosenEntrance)?.name ?? ""
const selectedRoomName = selectedBuildingRooms.find(({ id }) => id === chosenRoom)?.name ?? ""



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

const segments = visibleSegments.map((segment, index) => (
    <RouteOverlay key={index} route={segment.points} />
))

const floorName = (floorId: string) => selectedBuilding?.floors.find(({ id }) => id === floorId)?.name ?? floorId;
const routeStartFloor = routeData?.segments[0]?.floor_id;
const routeDestinationFloor = routeData?.segments.at(-1)?.floor_id;
const displayedTransition = routeData?.transitions.find(({ from_floor, to_floor }) =>
  from_floor === selectedFloorId || to_floor === selectedFloorId
);
const highlightedConnectorId = displayedTransition?.connector_id;
const selectedConnectorGeometry = displayedTransition
  ? (displayedTransition.kind === 'stairs' ? floorplanGeometry?.stairs : floorplanGeometry?.lifts)
      ?.find(({ connector_id }) => connector_id === displayedTransition.connector_id)
  : undefined;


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
              <label htmlFor="building-select">Building</label>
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
              <label htmlFor="entrance-select">Starting point</label>
              <input id="entrance-select" list="entrance-options" value={selectedEntranceName} placeholder="Select entrance" onChange={(event) =>{
                resetRoute();
                setChosenEntrance(selectedBuildingEntrances.find(({ name }) => name === event.target.value)?.id ?? "");
              }} />
              <datalist id="entrance-options">{buildingEntranceOptions}</datalist>
            </div>

            <div className="field">
              <label htmlFor="room-select">Destination</label>
              <input id="room-select" list="room-options" value={selectedRoomName} placeholder="Select room" onChange={(event) => {
                resetRoute();
                setChosenRoom(selectedBuildingRooms.find(({ name }) => name === event.target.value)?.id ?? "");
              }} />
              <datalist id="room-options">{buildingRoomOptions}</datalist>
            </div>

            {hasMultipleFloors && <div className="field">
              <label htmlFor="between-floors-select">Between floors</label>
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
              {routeLoading ? "Generating route…" : "Generate path"}
            </button>
          </div>

          <div className="feedback" aria-live="polite">
            {routeLoading && <p className="status-message" role="status">Calculating your route…</p>}
            {routeError && <p className="error-message" role="alert">{routeError}</p>}
            {routeData?.notice && <p className="notice-message" role="status">{routeData.notice}</p>}
          </div>

        </section>

        <section className="map-section" aria-labelledby="map-heading">
          <div className={`map-toolbar${routeData ? " has-route" : ""}`}>
            <div className="map-title">
              <p className="section-kicker">Floor plan</p>
              <h2 id="map-heading">{selectedBuilding?.name ?? "Select a building"}</h2>
              {selectedFloorName && <p className="floor-context">{selectedFloorName}</p>}
            </div>
            {routeData && <div className="route-floor-nav" aria-label="Route floor navigation">
              <button
                type="button"
                className="route-floor-button"
                disabled={!routeData || !routeStartFloor}
                aria-label={`View departure floor${routeStartFloor ? `, ${floorName(routeStartFloor)}` : ''}`}
                onClick={() => routeStartFloor && setSelectedFloorId(routeStartFloor)}
              >
                <span>Departure floor</span>
                <strong>{routeStartFloor ? floorName(routeStartFloor) : '—'}</strong>
              </button>
              <button
                type="button"
                className="route-floor-button"
                disabled={!routeData || !routeDestinationFloor}
                aria-label={`View arrival floor${routeDestinationFloor ? `, ${floorName(routeDestinationFloor)}` : ''}`}
                onClick={() => routeDestinationFloor && setSelectedFloorId(routeDestinationFloor)}
              >
                <span>Arrival floor</span>
                <strong>{routeDestinationFloor ? floorName(routeDestinationFloor) : '—'}</strong>
              </button>
            </div>}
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
              <span className="map-legend-item"><i className="map-legend-swatch map-legend-entrance" aria-hidden="true" />Entrances</span>
              <span className="map-legend-item"><i className="map-legend-swatch map-legend-door" aria-hidden="true" />Doors</span>
            </div>
            {hasMultipleFloors && routeData && <button type="button" onClick={() => selectedConnectorGeometry && mapViewportRef.current?.focusPoint(selectedConnectorGeometry.access_position)} className="map-control map-control-focus" disabled={!selectedConnectorGeometry}>
              Focus floor transition
            </button>}
            <button type="button" onClick={() => mapViewportRef.current?.zoomIn()} className="map-control" aria-label="Zoom in">+</button>
            <button type="button" onClick={() => mapViewportRef.current?.zoomOut()} className="map-control" aria-label="Zoom out">−</button>
            <button type="button" onClick={() => mapViewportRef.current?.resetView()} className="map-control" aria-label="Reset map view">Reset view</button>
            <button type="button" onClick={() => mapViewportRef.current?.focus()} className="map-control" aria-label="Focus route on map" disabled={!routeData}>Focus route</button>
            <span className="map-control-hint">Ctrl/⌘ + wheel to zoom</span>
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
                onRoomSelect={(roomId) => { resetRoute(); setChosenRoom(roomId); }}
                onEntranceSelect={(entranceId) => { resetRoute(); setChosenEntrance(entranceId); }}
              >{segments}</FloorPlan>
            ) : (
              <p className="empty-map">Choose a building to view its floor plan.</p>
            )}
          </div>
          </MapViewport>
        </section>
      </main>
    </div>
  )
}

export default App
