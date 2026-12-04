import json
from pathlib import Path
import math

def load_navigation(building_id):
    PROJECT_ROOT = Path(__file__).resolve().parents[2]
    buildings_dir = PROJECT_ROOT / "Data" / "Buildings"
    building_folder = next(
        folder for folder in buildings_dir.iterdir()
        if folder.is_dir()
        and (folder / "building.json").is_file()
        and json.loads((folder / "building.json").read_text(encoding="utf-8"))["id"] == building_id
    )
    BUILDING_JSON = building_folder / "navigation.json"

    with open(BUILDING_JSON) as json_file:
        json_data = json.load(json_file)

    nodes_by_id = {str(node["id"]): node for node in json_data["nodes"]}
    adjacency_list = {str(node["id"]): [] for node in json_data["nodes"]}

    for edge in json_data["edges"]:
        from_id = edge["from"]
        to_id = edge["to"]

        from_node = nodes_by_id[from_id]
        to_node = nodes_by_id[to_id]

        weight = edge.get("weight")
        if weight is None:
            if from_node["floor"] != to_node["floor"]:
                raise ValueError("Inter-floor edges require a specific weight")
            weight = math.hypot(
                from_node["x"] - to_node["x"],
                from_node["y"] - to_node["y"],
            )

        if not math.isfinite(weight) or weight < 0:
            raise ValueError("Edge weights must be finite and non-negative")

        kind = edge.get("kind")
        connector_id = edge.get("connector_id") or from_node.get("connector_id") or to_node.get("connector_id")
        if from_node["floor"] != to_node["floor"] and (kind not in ("stairs", "lift") or connector_id is None):
            raise ValueError("Inter-floor edges require connector metadata")

        metadata = {"to": to_id, "weight": weight}
        if kind is not None:
            metadata["kind"] = kind
        if connector_id is not None:
            metadata["connector_id"] = connector_id
        adjacency_list[from_id].append(metadata)

        reverse = {**metadata, "to": from_id}
        adjacency_list[to_id].append(reverse)

    return nodes_by_id, adjacency_list
