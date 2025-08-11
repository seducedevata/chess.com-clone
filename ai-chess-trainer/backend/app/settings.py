"""
Settings management for AI Chess Trainer
"""
import json
import os
from typing import Dict, Any
from pydantic import BaseModel

class EngineSettings(BaseModel):
    depth: int = 10  # Reduced from 15 for faster analysis
    time_limit: float = 1.5  # Increased to 1.5 seconds
    threads: int = 2
    hash_size: int = 128

class GameSettings(BaseModel):
    default_difficulty: str = "medium"
    time_limit: int = 300
    auto_next_puzzle: bool = True

class AppSettings(BaseModel):
    engine: EngineSettings = EngineSettings()
    game: GameSettings = GameSettings()
    
class SettingsManager:
    def __init__(self, settings_file: str = "settings.json"):
        self.settings_file = settings_file
        self.settings = self._load_settings()
    
    def _load_settings(self) -> AppSettings:
        """Load settings from file or create defaults"""
        if os.path.exists(self.settings_file):
            try:
                with open(self.settings_file, 'r') as f:
                    data = json.load(f)
                return AppSettings(**data)
            except Exception as e:
                print(f"Error loading settings: {e}")
        
        # Return default settings
        return AppSettings()
    
    def save_settings(self):
        """Save current settings to file"""
        try:
            with open(self.settings_file, 'w') as f:
                json.dump(self.settings.dict(), f, indent=2)
        except Exception as e:
            print(f"Error saving settings: {e}")
    
    def get_engine_depth(self) -> int:
        return self.settings.engine.depth
    
    def set_engine_depth(self, depth: int):
        if 1 <= depth <= 30:  # Reasonable depth limits
            self.settings.engine.depth = depth
            self.save_settings()
    
    def get_engine_settings(self) -> Dict[str, Any]:
        return {
            "depth": self.settings.engine.depth,
            "time_limit": self.settings.engine.time_limit,
            "threads": self.settings.engine.threads,
            "hash_size": self.settings.engine.hash_size
        }
    
    def update_engine_settings(self, **kwargs):
        for key, value in kwargs.items():
            if hasattr(self.settings.engine, key):
                setattr(self.settings.engine, key, value)
        self.save_settings()

# Global settings instance
settings_manager = SettingsManager()