import pytest
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

def test_start_stockfish_game():
    response = client.post("/stockfish_game/start", json={"player_color": "white", "engine_depth": 10})
    assert response.status_code == 200
    assert "game_id" in response.json()

def test_make_stockfish_move():
    # First, start a game to get a valid game_id
    start_response = client.post("/stockfish_game/start", json={"player_color": "white", "engine_depth": 10})
    game_id = start_response.json()["game_id"]

    response = client.post("/stockfish_game/move", json={"game_id": game_id, "move": "e2e4"})
    assert response.status_code == 200
    assert "status" in response.json()

def test_get_stockfish_evaluation():
    response = client.get("/stockfish_game/evaluation?fen=rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1")
    assert response.status_code == 200
    assert "evaluation" in response.json()

def test_analyze_move():
    response = client.post("/stockfish_game/analyze_move", json={"fen": "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", "move": "e2e4"})
    assert response.status_code == 200
    assert "quality" in response.json()

def test_get_good_moves():
    response = client.post("/stockfish_game/good_moves", json={"fen": "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"})
    assert response.status_code == 200
    assert "good_moves" in response.json()
