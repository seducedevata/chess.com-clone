# Product Overview

AI Chess Trainer is an interactive chess puzzle trainer inspired by Chess.com's Puzzle Rush mode. The application combines chess puzzle solving with AI-powered coaching hints from local language models.

## Core Features

- **Puzzle Rush Mode**: Time-pressured puzzle solving with adaptive difficulty
- **AI-Powered Hints**: Human-like coaching guidance from local LLMs (Phi, Mistral, etc.)
- **Real-time Scoring**: Performance tracking with streaks and leaderboards
- **Interactive Chessboard**: React-based interface with smooth animations
- **Stockfish Integration**: Accurate position evaluation and move validation

## Target Users

Chess players looking to improve their tactical skills through guided practice with AI assistance.

## Game Modes

- **Puzzle Rush**: 3-5 minute sessions with scoring system (+10 correct, -2 incorrect)
- **Future modes**: Puzzle Battle, Endgame training, Opening tactics

## AI Integration Philosophy

The system uses local LLMs to provide educational hints that guide learning without giving away solutions. Hints are tailored to difficulty level and use encouraging, coach-like language focused on chess concepts rather than specific moves.

## Deployment Model

The application runs as a true native desktop app using React Native for Windows/macOS. The React Native frontend communicates with a local FastAPI backend server, providing a native desktop experience with platform-specific UI components and performance.