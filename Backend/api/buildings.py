import json
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from app.shortest_path import shortest_path
from fastapi import HTTPException

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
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
    building_id: str
    chosenEntrance: str
    chosenRoom: str

@app.post("/api/route")
def send_route(request: RouteRequest):
    points = shortest_path(request.building_id, request.chosenEntrance, request.chosenRoom)
    return points


@app.get("/api/buildings/{building_id}/floorplan")
def get_floorplan(building_id: str):
    folder = building_folders.get(building_id)
    if folder is None:
        raise HTTPException(status_code=404, detail="Building not found")

    path = BUILDINGS_DIR / folder / "floorplan.json"

    try:
        with path.open(encoding="utf-8") as file:
            return json.load(file)
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail="Floor plan not found")
    except json.JSONDecodeError:
        raise HTTPException(status_code=500, detail="Invalid floor-plan data")
