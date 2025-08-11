import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
  LogBox,
} from 'react-native';

import PlayVsStockfishScreen from './src/components/PlayVsStockfishScreen.tsx';
import ChessBoard from './src/components/ChessBoard';
import Settings from './src/components/Settings';
import GameStats from './src/components/GameStats';
import Timer from './src/components/Timer';
import { SettingsProvider } from './src/context/SettingsContext';
import { GameProvider, useGame } from './src/context/GameContext';

// Disable the LogBox popup and route all logs to terminal
LogBox.ignoreAllLogs(true);

// Override console methods to ensure they go to terminal
const originalConsoleError = console.error;
const originalConsoleWarn = console.warn;
const originalConsoleLog = console.log;

console.error = (...args) => {
  originalConsoleError('[ERROR]', ...args);
};

console.warn = (...args) => {
  originalConsoleWarn('[WARN]', ...args);
};

console.log = (...args) => {
  originalConsoleLog('[LOG]', ...args);
};

const MainApp = (): React.JSX.Element => {
  const [currentView, setCurrentView] = useState('menu');
  const [gameSettings, setGameSettings] = useState({
    difficulty: 'medium',
    timeLimit: 300, // 5 minutes
    userId: 'player1'
  });

  const startGame = () => {
    setCurrentView('game');
  };

  const showStats = () => {
    setCurrentView('stats');
  };

  const showSettings = () => {
    setCurrentView('settings');
  };

  const backToMenu = () => {
    setCurrentView('menu');
  };

  const MenuScreen = () => (
    <View style={styles.menuContainer}>
      <Text style={styles.title}>AI Chess Trainer</Text>
      <Text style={styles.subtitle}>Master chess tactics with AI guidance</Text>
      
      <TouchableOpacity style={styles.primaryButton} onPress={startGame}>
        <Text style={styles.buttonText}>Start Puzzle Rush</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.primaryButton} onPress={() => setCurrentView('playVsStockfish')}>
        <Text style={styles.buttonText}>Play vs Stockfish</Text>
      </TouchableOpacity>
      
      <TouchableOpacity style={styles.secondaryButton} onPress={showStats}>
        <Text style={styles.secondaryButtonText}>View Statistics</Text>
      </TouchableOpacity>
      
      <TouchableOpacity style={styles.secondaryButton} onPress={showSettings}>
        <Text style={styles.secondaryButtonText}>⚙️ Settings</Text>
      </TouchableOpacity>
      
      <View style={styles.settingsContainer}>
        <Text style={styles.settingsTitle}>Choose Your Challenge</Text>
        <View style={styles.difficultyButtons}>
          {[
            { key: 'easy', label: 'Easy', desc: '1-2 move checkmates' },
            { key: 'medium', label: 'Medium', desc: '2-4 move combinations' },
            { key: 'hard', label: 'Hard', desc: 'GM-level tactics' }
          ].map((diff) => (
            <TouchableOpacity
              key={diff.key}
              style={[
                styles.difficultyButton,
                gameSettings.difficulty === diff.key && styles.activeDifficulty
              ]}
              onPress={() => setGameSettings({...gameSettings, difficulty: diff.key})}
            >
              <Text style={[
                styles.difficultyText,
                gameSettings.difficulty === diff.key && styles.activeDifficultyText
              ]}>
                {diff.label}
              </Text>
              <Text style={[
                styles.difficultyDesc,
                gameSettings.difficulty === diff.key && styles.activeDifficultyDesc
              ]}>
                {diff.desc}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </View>
  );

  const GameScreen = () => {
    const { actions } = useGame();
    
    React.useEffect(() => {
      actions.startGame(gameSettings.difficulty);
    }, [gameSettings.difficulty]);

    const handleBackToMenu = () => {
      actions.resetGame(); // Reset game state when going back
      backToMenu();
    };

    return (
      <View style={styles.gameContainer}>
        <View style={styles.gameHeader}>
          <TouchableOpacity style={styles.backButton} onPress={handleBackToMenu}>
            <Text style={styles.backButtonText}>← Back</Text>
          </TouchableOpacity>
          <Text style={styles.title}>Puzzle Rush - {gameSettings.difficulty.toUpperCase()}</Text>
          <GameStats />
        </View>
        
        <ChessBoard />
      </View>
    );
  };

  const StatsScreen = () => (
    <View style={styles.statsContainer}>
      <TouchableOpacity style={styles.backButton} onPress={backToMenu}>
        <Text style={styles.backButtonText}>← Back to Menu</Text>
      </TouchableOpacity>
      <Text style={styles.title}>Statistics</Text>
      <GameStats detailed={true} />
    </View>
  );

  const SettingsScreen = () => (
    <Settings onBack={backToMenu} />
  );

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#1a1a2e" />
      {currentView === 'menu' && <MenuScreen />}
      {currentView === 'game' && <GameScreen />}
      {currentView === 'stats' && <StatsScreen />}
      {currentView === 'settings' && <SettingsScreen />}
      {currentView === 'playVsStockfish' && <PlayVsStockfishScreen onBack={backToMenu} />}
    </View>
  );
};

function App(): React.JSX.Element {
  return (
    <SettingsProvider>
      <GameProvider>
        <MainApp />
      </GameProvider>
    </SettingsProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1a1a2e',
  },
  menuContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  title: {
    fontSize: 48,
    fontWeight: 'bold',
    color: '#ffffff',
    marginBottom: 10,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 18,
    color: '#a0a0a0',
    marginBottom: 40,
    textAlign: 'center',
  },
  primaryButton: {
    backgroundColor: '#6c5ce7',
    paddingHorizontal: 40,
    paddingVertical: 15,
    borderRadius: 25,
    marginBottom: 20,
    minWidth: 200,
  },
  secondaryButton: {
    borderColor: '#6c5ce7',
    borderWidth: 2,
    paddingHorizontal: 40,
    paddingVertical: 15,
    borderRadius: 25,
    marginBottom: 40,
    minWidth: 200,
  },
  buttonText: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  secondaryButtonText: {
    color: '#6c5ce7',
    fontSize: 18,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  settingsContainer: {
    alignItems: 'center',
  },
  settingsTitle: {
    color: '#ffffff',
    fontSize: 20,
    marginBottom: 15,
  },
  difficultyButtons: {
    flexDirection: 'row',
    gap: 10,
  },
  difficultyButton: {
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderRadius: 15,
    borderColor: '#6c5ce7',
    borderWidth: 2,
    minWidth: 120,
    alignItems: 'center',
    marginBottom: 10,
  },
  activeDifficulty: {
    backgroundColor: '#6c5ce7',
  },
  difficultyText: {
    color: '#6c5ce7',
    fontSize: 16,
  },
  activeDifficultyText: {
    color: '#ffffff',
  },
  difficultyDesc: {
    color: '#6c5ce7',
    fontSize: 12,
    textAlign: 'center',
    marginTop: 4,
    opacity: 0.8,
  },
  activeDifficultyDesc: {
    color: '#ffffff',
    opacity: 1,
  },
  gameContainer: {
    flex: 1,
    padding: 20,
  },
  gameHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  backButton: {
    padding: 10,
  },
  backButtonText: {
    color: '#6c5ce7',
    fontSize: 16,
    fontWeight: 'bold',
  },
  gameControls: {
    alignItems: 'center',
    marginTop: 20,
  },
  statsContainer: {
    flex: 1,
    padding: 20,
  },
  gameContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  statsContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  infoText: {
    color: '#a0a0a0',
    fontSize: 16,
    textAlign: 'center',
  },
});

export default App;
