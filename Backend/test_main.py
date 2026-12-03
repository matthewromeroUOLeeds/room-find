from app.dijkstra import dijkstra
from app.shortest_path import shortest_path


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
    assert shortest_path("bend_hall", "entrance_01", "room_06") == [
    {"x": 0, "y": 7.5},
    {"x": 3, "y": 7.5},
    {"x": 9, "y": 7.5},
    {"x": 13.5, "y": 7.5},
    {"x": 13.5, "y": 10.5},
    {"x": 15, "y": 10.5},
]