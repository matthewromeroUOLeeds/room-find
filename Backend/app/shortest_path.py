import json
from app.dijkstra import dijkstra
from app.load_navigation import load_navigation
from app.routing import routing

def shortest_path(building_id, chosenEntrance, chosenRoom):

    nodes_by_id, adjacency_list = load_navigation(building_id)

    entrance = chosenEntrance
    room_id = chosenRoom

    distances, previous = dijkstra(adjacency_list,entrance,room_id)

    #Exit if no route is found
    if distances.get(room_id, float("inf")) == float("inf"):
        return None

    path = routing(entrance, room_id, previous)

    segments = []
    transitions = []
    previous_node = None

    for node_id in path:
        node = nodes_by_id[node_id]

        if previous_node is None or node["floor"] != previous_node["floor"]:
            if previous_node is not None:
                connector_type = previous_node["type"]
                connector_id = previous_node.get("connector_id")

                if (
                    connector_type not in ("stair", "lift")
                    or node["type"] != connector_type
                    or connector_id is None
                    or node.get("connector_id") != connector_id
                ):
                    raise ValueError("Invalid connection between floors")

                transitions.append({
                    "kind": "stairs" if connector_type == "stair" else "lift",
                    "connector_id": connector_id,
                    "from_floor": previous_node["floor"],
                    "to_floor": node["floor"],
                })

            segments.append({
                "floor_id": node["floor"],
                "points": [],
            })

        segments[-1]["points"].append({
            "x": node["x"],
            "y": node["y"],
        })

        previous_node = node

    return {
        "segments": segments,
        "transitions": transitions,
    }
