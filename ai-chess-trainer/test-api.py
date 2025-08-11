#!/usr/bin/env python3
"""
Quick test script to verify the API is working
"""
import requests
import json

def test_api():
    base_url = "http://localhost:8081"
    
    print("🧪 Testing AI Chess Trainer API...")
    print("=" * 50)
    
    # Test health endpoint
    try:
        response = requests.get(f"{base_url}/health")
        if response.status_code == 200:
            print("✅ Health check: PASSED")
        else:
            print(f"❌ Health check: FAILED ({response.status_code})")
    except Exception as e:
        print(f"❌ Health check: ERROR - {e}")
        return
    
    # Test puzzle endpoint
    try:
        response = requests.get(f"{base_url}/get_puzzle?difficulty=easy")
        if response.status_code == 200:
            puzzle = response.json()
            print("✅ Get puzzle: PASSED")
            print(f"   Puzzle ID: {puzzle['id']}")
            print(f"   Difficulty: {puzzle['difficulty']}")
            print(f"   FEN: {puzzle['fen'][:50]}...")
        else:
            print(f"❌ Get puzzle: FAILED ({response.status_code})")
            print(f"   Response: {response.text}")
    except Exception as e:
        print(f"❌ Get puzzle: ERROR - {e}")
    
    # Test hint endpoint
    try:
        hint_data = {
            "fen": "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1",
            "difficulty": "easy"
        }
        response = requests.post(f"{base_url}/get_hint", json=hint_data)
        if response.status_code == 200:
            hint = response.json()
            print("✅ Get hint: PASSED")
            print(f"   Hint: {hint['hint'][:100]}...")
        else:
            print(f"❌ Get hint: FAILED ({response.status_code})")
    except Exception as e:
        print(f"❌ Get hint: ERROR - {e}")
    
    print("=" * 50)
    print("🎯 API test complete!")

if __name__ == "__main__":
    test_api()
