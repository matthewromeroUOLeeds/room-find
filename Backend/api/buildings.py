import json
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from typing import Literal
from app.shortest_path import shortest_path
from fastapi import HTTPException

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://localhost:4173",
        "https://room-find-frontend.vercel.app",
    ],
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
def read_root():
    return {"Hello": "World"}

from pathlib import Path
PROJECT_ROOT = Path(__file__).resolve().parents[2]
buildings_data = []
building_folders = {}
BUILDINGS_DIR = Path(__file__).resolve().parents[2] / "Data" / "Buildings"
for folder in sorted(BUILDINGS_DIR.iterdir()):
    if not folder.is_dir():
        continue

    building_file = folder / "building.json"
    if not building_file.is_file():
        continue

    with building_file.open(encoding="utf-8") as file:
        building = json.load(file)

    building_id = building["id"]

    if building_id in building_folders:
        raise ValueError(f"Duplicate building ID: {building_id}")

    buildings_data.append(building)
    print(buildings_data)
    building_folders[building_id] = folder

@app.get("/api/buildings")
def send_buildings():
    return buildings_data

class RouteRequest(BaseModel):
    building_id: str = Field(min_length = 1)
    chosenEntrance: str = Field(min_length = 1)
    chosenRoom: str = Field(min_length = 1)
    betweenFloors: Literal["none", "lift", "stairs"] = "none"

@app.post("/api/route")
def send_route(request: RouteRequest):

    building = next(
        (b for b in buildings_data if b["id"] == request.building_id),
        None
    )
    if building is None:
        raise HTTPException(status_code=404, detail="Building Not Found")

    if not any(
        entrance["id"] == request.chosenEntrance for entrance in building["entrances"] 
    ):
        raise HTTPException(status_code=404, detail="Entrance Not Found")
    if not any(
        room["id"] == request.chosenRoom for room in building["rooms"]
    ):
        raise HTTPException(status_code=404, detail="Room not found in building")

    points = shortest_path(
        request.building_id,
        request.chosenEntrance,
        request.chosenRoom,
        request.betweenFloors,
    )

    if points is None:
        raise HTTPException(
            status_code = 404,
            detail = "No route available between the selected locations"
        )
    
    return points


@app.get("/api/buildings/{building_id}/floorplan")
def get_floorplan(building_id: str):
    folder = building_folders.get(building_id)
    if folder is None:
        raise HTTPException(status_code=404, detail="Building not found")

    path = folder / "floorplan.json"

    try:
        with path.open(encoding="utf-8") as file:
            data = json.load(file)

            floors = data if isinstance(data,list) else [data]

            for floor in floors:
                floor.setdefault("stairs", [])
                floor.setdefault("lifts", [])

            return floors
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail="Floor plan not found")
    except json.JSONDecodeError:
        raise HTTPException(status_code=500, detail="Invalid floor-plan data")
