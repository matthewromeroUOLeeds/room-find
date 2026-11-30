import './App.css'
import FloorPlan from './FloorPlan'
import RouteOverlay from './RouteOverlay'
// import type { FloorGeometry, NavigationGraph } from '../../Data/src/types';
import { type RouteResponse, type Building, type FloorGeometry, } from '../../Data/src/types';
import {useState, useEffect, useRef,} from 'react';



function App() {

  const [buildings, setBuidlings] = useState<Building[]>([]);
  const [currBuildingId, setCurrBuildingId] = useState("");
  const [chosenEntrance, setChosenEntrance] = useState("");
  const [chosenRoom, setChosenRoom] = useState("");
  const [routeData, setRouteData] = useState<RouteResponse | null>(null);
  const [floorplanGeometries, setFloorplanGeometries] = useState<FloorGeometry[]>([]);
  const [selectedFloorId, setSelectedFloorId] = useState("")

  const routeRequest = useRef<AbortController | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);

  useEffect(() => {
    async function getBuildingsInfo() {
      const response = await fetch("http://127.0.0.1:8000/api/buildings")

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
      `http://127.0.0.1:8000/api/buildings/${encodeURIComponent(currBuildingId)}/floorplan`,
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

const buildingNameOptions = buildings.map(number => {
  return <option key={number.id} value={number.id}>{number.name}</option>
})

const buildingFloorOptions = floorplanGeometries.map(floor => {
  return <option key={floor.floor_id} value={floor.floor_id}>{floor.floor_id}</option>
})

const buildingRoomOptions = selectedBuildingRooms.map(room => {
  return <option key={room.id} value={room.id}>{room.name}</option>
})

const buildingEntranceOptions = selectedBuildingEntrances.map(entrance => {
  return <option key={entrance.id} value={entrance.id}>{entrance.name}</option>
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
    const response = await fetch("http://127.0.0.1:8000/api/route", {
      method:"POST",
      headers:{
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        building_id: currBuildingId,
        chosenEntrance: chosenEntrance,
        chosenRoom: chosenRoom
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

const visibleSegments = routeData?.segments.filter(
  (segment) => segment.floor_id === selectedFloorId
) ?? [];

const segments = visibleSegments.map((segment, index) => (
    <RouteOverlay key={index} route={segment.points} />
))


  return (
    <>
      <header>
        <h1>Room Find</h1>
      </header>

      <main>
        <label>Building</label>
        <select value={currBuildingId} onChange={(event) => {
          resetRoute();
          setChosenEntrance("");
          setChosenRoom("");
          setCurrBuildingId(event.target.value);
        }}>
          <option value="">Choose A Building</option>
          {buildingNameOptions}
        </select>

        <label>Floor</label>
        <select
          id = "floor-select"
          value = {selectedFloorId}
          onChange={(event) => setSelectedFloorId(event.target.value)}
          disabled = {floorplanGeometries.length === 0}
        >
          {buildingFloorOptions}
        </select>

        <label>Room</label>
        <select onChange={(event) => {
          resetRoute();
          setChosenRoom(event.target.value);
        }}>
          <option value={chosenRoom}>rooms</option>
          {buildingRoomOptions}
        </select>

        <label>Entrance</label>
        <select onChange={(event) =>{
          resetRoute();
          setChosenEntrance(event.target.value);
        }}>
          <option value={chosenEntrance}>entrances</option>
          {buildingEntranceOptions}
        </select>

        <button
          onClick={postRouteData}
          disabled={
            !currBuildingId ||
            !chosenEntrance ||
            !chosenRoom ||
            routeLoading
          }
        >
          {routeLoading ? "Generating route..." : "Generate Path"}
        </button>

        {routeLoading && <p role="status">Calculating your route…</p>}
        {routeError && <p color ="red" role="alert">{routeError}</p>}

        <div className="floorplan">
          {floorplanGeometry && (
          <FloorPlan geometry={floorplanGeometry}>
            {segments}
          </FloorPlan>
          )}
        </div>
      </main>
    </>
  )
}

export default App
