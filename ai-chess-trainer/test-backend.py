#!/usr/bin/env python3

import time
import asyncio
import httpx
import json

async def test_backend():
    print("Testing backend endpoints...")
    import time
    time.sleep(10)
    
    base_url = "http://localhost:8001"
    
    endpoints = [
        "/health",
        "/model_status", 
        "/models",
        "/settings",
        "/stockfish_game/health" # Add Stockfish health check
    ]
    
    async with httpx.AsyncClient(timeout=30.0) as client: # Increased timeout
        for endpoint in endpoints:
            try:
                url = f"{base_url}{endpoint}"
                print(f"\nTesting {url}")
                response = await client.get(url)
                
                if response.status_code == 200:
                    data = response.json()
                    print(f"Status: {response.status_code}")
                    if endpoint == "/model_status":
                        print(f"   Connected: {data.get('connected')}")
                        print(f"   Model: {data.get('current_model')}")
                        print(f"   Error: {data.get('error', 'None')}")
                    elif endpoint == "/models":
                        print(f"   Available models: {len(data.get('available_models', []))}")
                        print(f"   Current model: {data.get('current_model')}")
                    elif endpoint == "/stockfish_game/health":
                        print(f"   Engine Status: {data.get('engine_status')}")
                else:
                    print(f"Status: {response.status_code}")
                    print(f"   Response: {response.text[:200]}")
                    
            except Exception as e:
                print(f"Error: {e}")

        # Test /stockfish_game/start endpoint
        print("\nTesting /stockfish_game/start")
        start_game_url = f"{base_url}/stockfish_game/start"
        game_request_payload = {
            "player_color": "white",
            "engine_depth": 10,
            "time_control": "10+0"
        }
        try:
            response = await client.post(start_game_url, json=game_request_payload)
            if response.status_code == 200:
                game_data = response.json()
                print(f"Status: {response.status_code}")
                print(f"   Game ID: {game_data.get('game_id')}")
                print(f"   Initial FEN: {game_data.get('fen')}")
                print(f"   Player Color: {game_data.get('player_color')}")
                print(f"   Game Status: {game_data.get('status')}")
                print(f"   History: {game_data.get('history')}")
                
                # Optionally, test a move if the game started successfully
                if game_data.get('game_id'):
                    game_id = game_data['game_id']
                    print(f"\nTesting /stockfish_game/move for game {game_id}")
                    move_url = f"{base_url}/stockfish_game/move"
                    move_request_payload = {
                        "game_id": game_id,
                        "move": "e2e4" # Example move
                    }
                    move_response = await client.post(move_url, json=move_request_payload)
                    if move_response.status_code == 200:
                        move_data = move_response.json()
                        print(f"Move Status: {move_response.status_code}")
                        print(f"   New FEN: {move_data.get('fen')}")
                        print(f"   Engine Move: {move_data.get('engine_move')}")
                    else:
                        print(f"Move Status: {move_response.status_code}")
                        print(f"   Move Response: {move_response.text[:200]}")

            else:
                print(f"Status: {response.status_code}")
                print(f"   Response: {response.text[:200]}")
        except Exception as e:
            print(f"Error starting Stockfish game: {e}")

if __name__ == "__main__":
    asyncio.run(test_backend())