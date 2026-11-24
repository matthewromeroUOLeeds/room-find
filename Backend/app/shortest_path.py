import json
from app.dijkstra import dijkstra
from app.load_navigation import load_navigation
from app.routing import routing

def shortest_path(building_id, chosenEntrance, chosenRoom):

    nodes_by_id, adjacency_list = load_navigation(building_id)

    entrance = chosenEntrance
    room_id = chosenRoom

    distances, previous = dijkstra(adjacency_list,entrance,room_id)

    path = routing(entrance, room_id, previous)
    print(path)

    path_points = [{"x": nodes_by_id[id]["x"], "y": nodes_by_id[id]["y"]} for id in path]

    return path_points
