import './App.css'
import FloorPlan from './FloorPlan'
import RouteOverlay from './RouteOverlay'
// import type { FloorGeometry, NavigationGraph } from '../../Data/src/types';
import type { Building, FloorGeometry, Point } from '../../Data/src/types';
import {useState, useEffect} from 'react';



function App() {

  const [buildings, setBuidlings] = useState<Building[]>([]);
  const [currBuildingId, setCurrBuildingId] = useState("");
  const [chosenEntrance, setChosenEntrance] = useState("");
  const [chosenRoom, setChosenRoom] = useState("");
  const [pathPoints, setPathPoints] = useState<Point[]>([]);
  const [floorplanGeometry, setFloorplanGeometry] = useState<FloorGeometry | null>(null);
  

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
  setFloorplanGeometry(null);
  setPathPoints([]);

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
      setFloorplanGeometry(geometry);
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
const buildingRoomOptions = selectedBuildingRooms.map(room => {
  return <option key={room.id} value={room.id}>{room.name}</option>
})

const buildingEntranceOptions = selectedBuildingEntrances.map(entrance => {
  return <option key={entrance.id} value={entrance.id}>{entrance.name}</option>
})

async function postRouteData() {
  console.log([currBuildingId, chosenEntrance, chosenRoom])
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
  const data = await response.json()
  setPathPoints(data)
  console.log(data)

}

  return (
    <>
      <header>
        <h1>Room Find</h1>
      </header>

      <main>
        <label>Building</label>
        <select value={currBuildingId} onChange={(event) => setCurrBuildingId(event.target.value)}>
          <option value="">Choose A Building</option>
          {buildingNameOptions}
        </select>

        <label>Room</label>
        <select onChange={(event) => setChosenRoom(event.target.value)}>
          <option value="">rooms</option>
          {buildingRoomOptions}
        </select>

        <label>Entrance</label>
        <select onChange={(event) => setChosenEntrance(event.target.value)}>
          <option value="">entrances</option>
          {buildingEntranceOptions}
        </select>

        <button onClick={postRouteData}>Generate Path</button>

        <div className="floorplan">
          {floorplanGeometry && (
          <FloorPlan geometry={floorplanGeometry}>
            <RouteOverlay route={pathPoints} />
          </FloorPlan>
          )}
        </div>
      </main>
    </>
  )
}

export default App
