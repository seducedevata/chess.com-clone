#!/usr/bin/env python3
import chess
import chess.engine
import os

stockfish_path = r"C:\Users\ADMIN\Desktop\BanksiaGui-0.58-win64\BanksiaGui-0.58-win64\bsg-engines\stockfish_15.1_x64_bmi2.exe"

print(f"Testing Stockfish at: {stockfish_path}")
print(f"File exists: {os.path.exists(stockfish_path)}")

try:
    print("Attempting to initialize Stockfish engine...")
    engine = chess.engine.SimpleEngine.popen_uci(stockfish_path)
    print("✅ Engine initialized successfully!")
    
    print("Configuring engine...")
    engine.configure({"Hash": 128, "Threads": 2, "Skill Level": 20})
    print("✅ Engine configured successfully!")
    
    print("Testing engine with a simple position...")
    board = chess.Board()
    result = engine.play(board, chess.engine.Limit(time=1.0))
    print(f"✅ Engine move: {result.move}")
    
    engine.quit()
    print("✅ Engine test completed successfully!")
    
except Exception as e:
    print(f"❌ Error: {e}")
    import traceback
    traceback.print_exc()