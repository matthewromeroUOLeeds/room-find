from app.dijkstra import dijkstra
from app.shortest_path import shortest_path
from api.buildings import RouteRequest
import pytest


def test_chooses_lower_total_weight():
    graph = {
        "A": [{"to": "B", "weight": 2}, {"to": "C", "weight": 10}],
        "B": [{"to": "A", "weight": 2}, {"to": "C", "weight": 3}],
        "C": [{"to": "A", "weight": 10}, {"to": "B", "weight": 3}],
    }

    distances, previous = dijkstra(graph, "A", "C")

    assert distances["A"] == 0
    assert distances["C"] == 5
    assert previous["C"] == "B"
    assert previous["B"] == "A"


def test_unreachable_destination():
    graph = {
        "A": [{"to": "B", "weight": 2}],
        "B": [{"to": "A", "weight": 2}],
        "C": [],
    }

    distances, previous = dijkstra(graph, "A", "C")

    assert distances["C"] == float("inf")
    assert previous["C"] is None


def test_start_equals_destination():
    graph = {"A": []}

    distances, previous = dijkstra(graph, "A", "A")

    assert distances["A"] == 0
    assert previous["A"] is None


def test_shortest_path():
    result = shortest_path("bend_hall", "entrance_01", "room_06")
    assert result["transitions"] == []
    assert result["segments"] == [{
        "floor_id": "ground",
        "points": [
            {"x": 0, "y": 7.5},
            {"x": 3, "y": 7.5},
            {"x": 9, "y": 7.5},
            {"x": 13.5, "y": 7.5},
            {"x": 13.5, "y": 10.5},
            {"x": 15, "y": 10.5},
        ],
    }]


def _synthetic_graph():
    nodes = {
        "start": {"floor": "ground", "x": 0, "y": 0},
        "stairs_ground": {"floor": "ground", "x": 1, "y": 0, "connector_id": "stairs-a"},
        "stairs_first": {"floor": "first", "x": 1, "y": 0, "connector_id": "stairs-a"},
        "lift_ground": {"floor": "ground", "x": 1, "y": 1, "connector_id": "lift-a"},
        "lift_first": {"floor": "first", "x": 1, "y": 1, "connector_id": "lift-a"},
        "destination": {"floor": "first", "x": 2, "y": 0},
    }
    adjacency = {node_id: [] for node_id in nodes}

    def connect(left, right, weight, **metadata):
        adjacency[left].append({"to": right, "weight": weight, **metadata})
        adjacency[right].append({"to": left, "weight": weight, **metadata})

    connect("start", "stairs_ground", 1)
    connect("stairs_ground", "stairs_first", 1, kind="stairs", connector_id="stairs-a")
    connect("stairs_first", "destination", 1)
    connect("start", "lift_ground", 1)
    connect("lift_ground", "lift_first", 1, kind="lift", connector_id="lift-a")
    connect("lift_first", "destination", 5)
    return nodes, adjacency


def test_preferences_choose_expected_connector(monkeypatch):
    graph = _synthetic_graph()
    monkeypatch.setattr("app.shortest_path.load_navigation", lambda _: graph)

    assert shortest_path("synthetic", "start", "destination")["transitions"][0]["kind"] == "stairs"
    assert shortest_path("synthetic", "start", "destination", "lift")["transitions"][0]["kind"] == "lift"
    assert shortest_path("synthetic", "start", "destination", "stairs")["transitions"][0]["kind"] == "stairs"


def test_preference_fallback_produces_notice(monkeypatch):
    nodes, adjacency = _synthetic_graph()
    adjacency = {key: [edge for edge in edges if edge.get("kind") != "lift"] for key, edges in adjacency.items()}
    monkeypatch.setattr("app.shortest_path.load_navigation", lambda _: (nodes, adjacency))

    result = shortest_path("synthetic", "start", "destination", "lift")

    assert result["transitions"][0]["kind"] == "stairs"
    assert result["notice"] == "Preferred lift unavailable; route uses stairs instead."


def test_preferences_do_not_mutate_graph_between_requests(monkeypatch):
    graph = _synthetic_graph()
    monkeypatch.setattr("app.shortest_path.load_navigation", lambda _: graph)
    original_weights = [edge["weight"] for edge in graph[1]["start"]]

    shortest_path("synthetic", "start", "destination", "lift")
    stairs_result = shortest_path("synthetic", "start", "destination", "stairs")

    assert stairs_result["transitions"][0]["kind"] == "stairs"
    assert [edge["weight"] for edge in graph[1]["start"]] == original_weights


def test_route_request_defaults_and_validates_preference():
    request = RouteRequest(building_id="bend_hall", chosenEntrance="entrance_01", chosenRoom="room_06")
    assert request.betweenFloors == "none"
    with pytest.raises(ValueError):
        RouteRequest(building_id="bend_hall", chosenEntrance="entrance_01", chosenRoom="room_06", betweenFloors="ramp")
