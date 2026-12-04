from app.dijkstra import dijkstra
from app.load_navigation import load_navigation
from app.route_preferences import apply_connector_preference, preference_notice
from app.routing import routing

def shortest_path(building_id, chosenEntrance, chosenRoom, between_floors="none"):

    nodes_by_id, base_adjacency = load_navigation(building_id)
    adjacency_list = apply_connector_preference(base_adjacency, between_floors)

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
    previous_node_id = None

    for node_id in path:
        node = nodes_by_id[node_id]

        if previous_node is None or node["floor"] != previous_node["floor"]:
            if previous_node is not None:
                edge = next(
                    (candidate for candidate in adjacency_list[previous_node_id] if candidate["to"] == node_id),
                    None,
                )
                connector_type = edge.get("kind") if edge else None
                connector_id = edge.get("connector_id") if edge else None

                if (
                    connector_type not in ("stairs", "lift")
                    or connector_id is None
                    or node.get("connector_id") != connector_id
                    or previous_node.get("connector_id") != connector_id
                ):
                    raise ValueError("Invalid connection between floors")

                transitions.append({
                    "kind": connector_type,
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
        previous_node_id = node_id

    response = {
        "segments": segments,
        "transitions": transitions,
    }
    notice = preference_notice(between_floors, transitions)
    if notice:
        response["notice"] = notice
    return response
