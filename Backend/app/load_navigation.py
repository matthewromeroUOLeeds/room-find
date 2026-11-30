import json
from pathlib import Path
import math

def load_navigation(building_id):
    PROJECT_ROOT = Path(__file__).resolve().parents[2]
    BUILDING_JSON = PROJECT_ROOT / "Data" / "Buildings" / f"{building_id}" / "navigation.json"

    with open(BUILDING_JSON) as json_file:
        json_data = json.load(json_file)

    print(json_data)
    nodes_by_id = {str(node["id"]): node for node in json_data["nodes"]}
    adjacency_list = {str(node["id"]): [] for node in json_data["nodes"]}

    for edge in json_data["edges"]:
        from_id = edge["from"]
        to_id = edge["to"]

        from_node = nodes_by_id[from_id]
        to_node = nodes_by_id[to_id]

        if "weight" in edge:
            weight = edge["weight"]
        else:
            if from_node["floor"] != to_node["floor"]:
                raise ValueError("Inter-floor edges require a specific weight")

        weight = math.hypot(
            from_node["x"] - to_node["x"],
            from_node["y"] - to_node["y"],
        )

        if not math.isfinite(weight) or weight < 0:
            raise ValueError("Edge weights must be finite and non-negative")

        adjacency_list[from_id].append({"to": to_id, "weight": weight})
        adjacency_list[to_id].append({"to": from_id, "weight": weight})

    return nodes_by_id, adjacency_list