# Room Find

Room Find helps students get to where they need to be without worrying about getting lost. University buildings can be unfamiliar, room numbers can be difficult to decode, and a route may cross several floors. Room Find lets a student choose a building, an entrance and a destination room, then inspect the resulting route on the relevant floor plans.

## From a small experiment to a building navigator

The project began with one fictional building on one floor. Its rooms, corridor, doors and entrances were defined by hand as JSON and TypeScript data. A weighted graph described the permitted walking connections, and the frontend drew the geometry and route as SVG. Starting with one simple floor made it possible to establish the shared coordinate system and navigation model before adding real building variation.

The implementation then grew in several deliberate steps:

- Building metadata was separated from floor-plan geometry and navigation data. A building describes its name, floors, rooms and entrances; `floorplan.json` describes what is drawn; `navigation.json` describes graph nodes and edges.
- React, TypeScript, Vite and SVG became the floor-plan renderer. Geometry and graph coordinates use the same top-left-origin coordinate system, so route points can be drawn directly on the map.
- Early browser-side graph and Dijkstra code established shortest-path routing and route overlays. The history also includes an intermediate Python step that exported route coordinates to `Backend/output/route.json`.
- Pathfinding moved to Python and then behind FastAPI. The frontend now requests building metadata, floor plans and routes instead of calculating paths in the browser.
- The API discovers buildings by scanning `Data/Buildings` for folders containing `building.json`, rather than maintaining a separate hard-coded building list.
- The graph was extended for multiple floors, stairs and lifts. Current route responses preserve separate floor segments and report connector transitions between them.
- Route requests now validate their IDs and accept an optional `betweenFloors` preference of `none`, `lift` or `stairs`. Preferences add finite penalties to non-preferred inter-floor edges; they do not make a connector impossible.

## The interface today

The current interface keeps the route sequence visible: select a building, choose an entrance, choose a room, optionally choose a lift or stair preference, and select **Show route**. Entrance and room choices depend on the selected building, and multi-floor options include readable floor names.

After a route is returned, the map shows its floor-specific segments and overlays start and destination markers on the corresponding floors. The displayed-floor selector remains independent from the route inputs, and the start/destination floor buttons change only which floor is shown. Connector labels, highlighted transitions, and the route summary describe the response that was actually calculated. A backend preference fallback notice remains visible when the preferred connector is unavailable.

The frontend also includes loading, error and disabled-selection feedback. It cancels in-flight requests when inputs change and ignores stale responses. Room and connector labels wrap within their map areas. The map supports manual dragging, touch pinch zoom, keyboard panning, zoom controls and reset. These are viewing controls; Room Find does not automatically follow a person or infer their position.

## How it works

```mermaid
flowchart LR
    A[React selections] -->|GET building data\nPOST /api/route| B[FastAPI]
    B --> C[Building navigation graph]
    C --> D[Python Dijkstra]
    D --> E[Floor-specific route segments\nand connector transitions]
    E --> F[SVG floor-plan overlays]
```

The main contracts are defined in [`Data/src/types.ts`](Data/src/types.ts):

- Building metadata contains floors, rooms and entrances, including each place's floor membership.
- Floor-plan geometry contains the outline, corridors, rooms, doors, entrances, stairs and lifts.
- Navigation nodes and edges describe permitted connections. Same-floor edge weights can be derived from coordinates; inter-floor edges carry explicit non-negative weights and stairs/lift connector metadata.
- A route response contains `segments`, each with a `floor_id` and ordered `points`, plus `transitions` with `kind`, `connector_id`, `from_floor` and `to_floor`. A preference fallback may add `notice`.

The frontend calls these endpoints from [`Frontend/src/App.tsx`](Frontend/src/App.tsx):

- `GET /api/buildings` returns the available building metadata.
- `GET /api/buildings/{building_id}/floorplan` returns the building's floor geometry.
- `POST /api/route` accepts `building_id`, `chosenEntrance`, `chosenRoom` and optional `betweenFloors`, then returns the route response.

The API implementation is in [`Backend/api/buildings.py`](Backend/api/buildings.py). It loads a building's `navigation.json`, applies per-request connector penalties in [`Backend/app/route_preferences.py`](Backend/app/route_preferences.py), runs Dijkstra's algorithm in [`Backend/app/dijkstra.py`](Backend/app/dijkstra.py), and assembles floor segments in [`Backend/app/shortest_path.py`](Backend/app/shortest_path.py). The backend calculates the route; the frontend renders it.

## Development with OpenAI tools

AI assistance has supported explanations, debugging, test additions, refactoring and iterative interface work during the project's development. The runtime navigation algorithm remains the Python Dijkstra implementation. No language model performs pathfinding, recognizes floors at runtime, or verifies building measurements and access information.

## Real-building exploration and limits

The project moved beyond the fictional examples to a Worsley Building dataset in `Data/Buildings/worsely_building`. It is a photo-derived schematic with approximate geometry, and some room and access details still require verification. A lift preference is a routing preference, not a certification that a route is fully accessible: doors, widths, thresholds and other access conditions are not all modeled. Room Find does not track live indoor location, verify measurements or replace official building guidance.

## Running the project

The repository has separate Node and Python parts. Use one terminal for the backend and another for the frontend.

### Backend

The backend requires Python 3.14 or newer, as specified by [`Backend/pyproject.toml`](Backend/pyproject.toml).

```sh
cd Backend
python3.14 -m venv .venv
source .venv/bin/activate
python -m pip install -e .
python -m uvicorn api.buildings:app --reload --port 8000
```

The API will be available at `http://127.0.0.1:8000`. The FastAPI app reads the repository's `Data/Buildings` directory, so run it from the repository checkout with the backend installed in `Backend/.venv`.

### Frontend

Requires Node.js 20 or newer for the project tooling.

```sh
cd Frontend
npm install
npm run dev
```

Vite serves the app at `http://localhost:5173` and proxies `/api` requests to the local backend. For a production build and local checks:

```sh
npm run build
npm run lint
npm test
```

### Building the generated data

The checked-in building data includes `building.json`, `floorplan.json` and `navigation.json` for each building. The TypeScript generator in [`Data/src/produce_data.ts`](Data/src/produce_data.ts) documents the original fictional-building generation flow:

```sh
cd Data
npm install
npm run generate
```

The generator currently writes the generated Example Building files. Existing building data remains available to the backend and frontend.

## Repository layout

| Folder | Purpose |
| --- | --- |
| [`Data/`](Data/) | Shared TypeScript types and building metadata, geometry and navigation JSON. |
| [`Frontend/`](Frontend/) | React, TypeScript, Vite UI, SVG renderer, viewport controls and route overlays. |
| [`Backend/`](Backend/) | FastAPI endpoints, navigation loading, connector preference handling and Python routing. |
