from typing import Literal

ConnectorPreference = Literal["none", "lift", "stairs"]
CONNECTOR_KINDS = {"lift", "stairs"}
PREFERENCE_PENALTY = 100.0


def apply_connector_preference(adjacency_list, preference: ConnectorPreference):
    """Return a per-request graph with additive penalties for non-preferred connectors.

    The penalty is deliberately finite and non-negative, so a preferred connector
    is favoured without making the other connector type impossible.
    """
    if preference not in ("none", "lift", "stairs"):
        raise ValueError(f"Unknown connector preference: {preference}")

    adjusted = {}
    for node_id, edges in adjacency_list.items():
        adjusted[node_id] = []
        for edge in edges:
            kind = edge.get("kind")
            penalty = (
                PREFERENCE_PENALTY
                if preference != "none" and kind in CONNECTOR_KINDS and kind != preference
                else 0.0
            )
            adjusted[node_id].append({**edge, "weight": edge["weight"] + penalty})
    return adjusted


def preference_notice(preference: ConnectorPreference, transitions):
    if preference == "none" or not transitions:
        return None
    kinds = {transition["kind"] for transition in transitions}
    if preference in kinds:
        return None
    fallback = "stairs" if preference == "lift" else "lift"
    return f"Preferred {preference} unavailable; route uses {fallback} instead."
