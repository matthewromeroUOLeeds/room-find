"""Vercel entry point for the API in the Backend directory."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent / "Backend"))

from api.buildings import app
