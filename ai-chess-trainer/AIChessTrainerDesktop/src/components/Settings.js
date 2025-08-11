import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { apiService } from '../services/api';
import { useSettings } from '../context/SettingsContext';

const Settings = ({ onBack }) => {
  const { state: userSettings, actions: settingsActions } = useSettings();
  const [models, setModels] = useState([]);
  const [currentModel, setCurrentModel] = useState('');
  const [modelStatus, setModelStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [changing, setChanging] = useState(false);
  const [backendSettings, setBackendSettings] = useState(null);

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      setLoading(true);
      
      // Try to load backend settings first
      try {
        const settingsResponse = await apiService.getSettings();
        setBackendSettings(settingsResponse);
        console.log('✅ Backend settings loaded successfully');
      } catch (error) {
        console.warn('⚠️ Backend settings failed, using defaults:', error.message);
        setBackendSettings({
          engine: { depth: 10, time_limit: 1.5, threads: 2, hash_size: 128 },
          game: { default_difficulty: 'medium', time_limit: 300 }
        });
      }
      
      // Try to load available models
      try {
        const modelsResponse = await apiService.getAvailableModels();
        console.log('🔍 Raw API response:', modelsResponse);
        
        const availableModels = modelsResponse.available_models || modelsResponse.default_models || ['phi:latest', 'llama3.1:8b', 'deepseek-r1:14b'];
        console.log('📋 Setting models to:', availableModels);
        
        setModels(availableModels);
        setCurrentModel(modelsResponse.current_model || 'llama3.1:8b');
        console.log('✅ Models loaded successfully');
      } catch (error) {
        console.warn('⚠️ Models loading failed, using defaults:', error.message);
        const fallbackModels = ['phi:latest', 'deepseek-r1:14b', 'deepseek-coder:33b', 'llama3.1:latest', 'llama3.1:8b', 'codellama:13b-instruct', 'wizardcoder:latest', 'mathstral:latest', 'llava:13b', 'llava:latest'];
        console.log('📋 Using fallback models:', fallbackModels);
        setModels(fallbackModels);
        setCurrentModel('llama3.1:8b');
      }
      
      // Try to check model status
      try {
        const statusResponse = await apiService.getModelStatus();
        setModelStatus(statusResponse);
        console.log('✅ Model status loaded successfully');
      } catch (error) {
        console.warn('⚠️ Model status failed, assuming disconnected:', error.message);
        setModelStatus({ connected: false, error: 'Backend not available' });
      }
      
      // Sync with user settings if possible
      try {
        await settingsActions.syncWithBackend();
        console.log('✅ Settings synced with backend');
      } catch (error) {
        console.warn('⚠️ Settings sync failed, using local settings:', error.message);
      }
      
    } catch (error) {
      console.error('❌ Critical error loading settings:', error);
      // Don't show alert for connection errors, just log them
      if (!error.message.includes('ECONNREFUSED') && !error.message.includes('Network Error')) {
        Alert.alert('Error', 'Failed to load some settings. Check if the backend is running.');
      }
    } finally {
      setLoading(false);
    }
  };

  const changeModel = async (modelName) => {
    try {
      setChanging(true);
      
      const response = await apiService.setModel(modelName);
      setCurrentModel(modelName);
      
      // Refresh status
      const statusResponse = await apiService.getModelStatus();
      setModelStatus(statusResponse);
      
      Alert.alert('Success', `Model changed to ${modelName}`);
      
    } catch (error) {
      console.error('Error changing model:', error);
      Alert.alert('Error', 'Failed to change model. Make sure the model is available in Ollama.');
    } finally {
      setChanging(false);
    }
  };

  const testConnection = async () => {
    try {
      setChanging(true);
      const statusResponse = await apiService.getModelStatus();
      setModelStatus(statusResponse);
      
      if (statusResponse.connected) {
        Alert.alert('Success', 'Connection to LLM is working!');
      } else {
        Alert.alert('Error', 'Cannot connect to LLM. Check if Ollama is running.');
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to test connection');
    } finally {
      setChanging(false);
    }
  };

  const changeEngineDepth = async (newDepth) => {
    try {
      setChanging(true);
      await settingsActions.setEngineDepth(newDepth);
      Alert.alert('Success', `Stockfish depth set to ${newDepth}`);
    } catch (error) {
      console.error('Error changing engine depth:', error);
      Alert.alert('Error', 'Failed to change engine depth');
    } finally {
      setChanging(false);
    }
  };

  if (loading || userSettings.loading) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.backButton} onPress={onBack}>
            <Text style={styles.backButtonText}>← Back</Text>
          </TouchableOpacity>
          <Text style={styles.title}>Settings</Text>
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6c5ce7" />
          <Text style={styles.loadingText}>Loading settings...</Text>
        </View>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={onBack}>
          <Text style={styles.backButtonText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Settings</Text>
      </View>

      {/* Backend Connection Status */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>🔌 Backend Connection</Text>
        
        <View style={styles.statusContainer}>
          <View style={styles.statusRow}>
            <View style={[
              styles.statusIndicator, 
              { backgroundColor: backendSettings ? '#4CAF50' : '#F44336' }
            ]} />
            <Text style={styles.statusValue}>
              {backendSettings ? 'Backend Connected' : 'Backend Disconnected'}
            </Text>
          </View>
          
          {!backendSettings && (
            <View>
              <Text style={styles.helpText}>
                The backend server is not running. Start it with: npm run start-backend
              </Text>
              <TouchableOpacity 
                style={styles.testButton} 
                onPress={loadSettings}
                disabled={loading}
              >
                <Text style={styles.testButtonText}>
                  {loading ? 'Retrying...' : 'Retry Connection'}
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>

      {/* Stockfish Engine Settings */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>🏰 Stockfish Engine Settings</Text>
        
        <View style={styles.statusContainer}>
          <Text style={styles.statusLabel}>Analysis Depth:</Text>
          <Text style={styles.statusValue}>{userSettings.engineDepth} plies</Text>
          
          <Text style={styles.helpText}>
            Higher depth = stronger analysis but slower hints. For intermediate players, depth 8-12 is perfect!
          </Text>
          
          <View style={styles.depthButtons}>
            {[6, 8, 10, 12, 15, 18].map((depth) => (
              <TouchableOpacity
                key={depth}
                style={[
                  styles.depthButton,
                  userSettings.engineDepth === depth && styles.activeDepthButton,
                  changing && styles.disabledButton
                ]}
                onPress={() => changeEngineDepth(depth)}
                disabled={changing || userSettings.engineDepth === depth}
              >
                <Text style={[
                  styles.depthButtonText,
                  userSettings.engineDepth === depth && styles.activeDepthButtonText
                ]}>
                  {depth}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          
          <View style={styles.depthInfo}>
            <Text style={styles.depthInfoText}>
              {userSettings.engineDepth <= 8 && "⚡ Beginner - Fast hints (~1500 rating strength)"}
              {userSettings.engineDepth > 8 && userSettings.engineDepth <= 12 && "⚖️ Intermediate - Perfect for most players (~1800 rating)"}
              {userSettings.engineDepth > 12 && userSettings.engineDepth <= 16 && "🎯 Advanced - Strong analysis (~2200 rating)"}
              {userSettings.engineDepth > 16 && "🧠 Master - Grandmaster level (very slow!)"}
            </Text>
          </View>
        </View>
      </View>

      {/* Play vs. Stockfish Settings */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>🐟 Play vs. Stockfish Settings</Text>
        <View style={styles.preferenceContainer}>
          <Text style={styles.preferenceLabel}>Show Good Moves</Text>
          <TouchableOpacity onPress={() => settingsActions.setShowGoodMoves(!userSettings.showGoodMoves)}>
            <Text>{userSettings.showGoodMoves ? '✅' : '❌'}</Text>
          </TouchableOpacity>
        </View>
        <View style={styles.preferenceContainer}>
          <Text style={styles.preferenceLabel}>Stockfish Time Control:</Text>
          <View style={styles.timeControlButtons}>
            {[ 'unlimited', '3+0', '5+0', '10+0', '15+10', '30+0', '30+20' ].map((tc) => (
              <TouchableOpacity
                key={tc}
                style={[
                  styles.timeControlButton,
                  userSettings.timeControl === tc && styles.activeTimeControlButton,
                  changing && styles.disabledButton
                ]}
                onPress={() => settingsActions.setTimeControl(tc)}
                disabled={changing || userSettings.timeControl === tc}
              >
                <Text style={[
                  styles.timeControlButtonText,
                  userSettings.timeControl === tc && styles.activeTimeControlButtonText
                ]}>
                  {tc}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
        <View style={styles.preferenceContainer}>
          <Text style={styles.preferenceLabel}>Enable AI Analysis (DecodeChess-style)</Text>
          <TouchableOpacity onPress={() => settingsActions.setEnableAIAnalysis(!userSettings.enableAIAnalysis)}>
            <Text>{userSettings.enableAIAnalysis ? '✅' : '❌'}</Text>
          </TouchableOpacity>
        </View>
        {userSettings.enableAIAnalysis && (
          <View style={styles.preferenceContainer}>
            <Text style={styles.preferenceLabel}>AI Analysis Model:</Text>
            <View style={styles.modelGrid}>
              {models.map((model, index) => (
                <TouchableOpacity
                  key={`${model}-${index}`}
                  style={[
                    styles.modelButton,
                    userSettings.aiAnalysisModel === model && styles.activeModelButton,
                    changing && styles.disabledButton
                  ]}
                  onPress={() => settingsActions.setAIAnalysisModel(model)}
                  disabled={changing || userSettings.aiAnalysisModel === model}
                >
                  <Text style={[
                    styles.modelButtonText,
                    userSettings.aiAnalysisModel === model && styles.activeModelButtonText
                  ]}>
                    {model}
                  </Text>
                  {userSettings.aiAnalysisModel === model && (
                    <Text style={styles.activeIndicator}>✓</Text>
                  )}
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}
      </View>

      {/* Model Configuration Section */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>🤖 AI Model Configuration</Text>
        
        <View style={styles.statusContainer}>
          <Text style={styles.statusLabel}>Current Model:</Text>
          <Text style={styles.statusValue}>{currentModel}</Text>
          
          <Text style={styles.statusLabel}>Connection Status:</Text>
          <View style={styles.statusRow}>
            <View style={[
              styles.statusIndicator, 
              { backgroundColor: modelStatus?.connected ? '#4CAF50' : '#F44336' }
            ]} />
            <Text style={styles.statusValue}>
              {modelStatus?.connected ? 'Connected' : 'Disconnected'}
            </Text>
          </View>
          
          <TouchableOpacity 
            style={styles.testButton} 
            onPress={testConnection}
            disabled={changing}
          >
            <Text style={styles.testButtonText}>
              {changing ? 'Testing...' : 'Test Connection'}
            </Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.subsectionTitle}>Available Models:</Text>
        <Text style={styles.helpText}>
          Select a model for AI hints. Make sure the model is installed in Ollama.
        </Text>
        
        <View style={styles.modelGrid}>
          {models.map((model, index) => (
            <TouchableOpacity
              key={`${model}-${index}`}
              style={[
                styles.modelButton,
                currentModel === model && styles.activeModelButton,
                changing && styles.disabledButton
              ]}
              onPress={() => changeModel(model)}
              disabled={changing || currentModel === model}
            >
              <Text style={[
                styles.modelButtonText,
                currentModel === model && styles.activeModelButtonText
              ]}>
                {model}
              </Text>
              {currentModel === model && (
                <Text style={styles.activeIndicator}>✓</Text>
              )}
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Recommended Models Section */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Recommended Models</Text>
        
        <View style={styles.recommendationCard}>
          <Text style={styles.recommendationTitle}>🎯 For Chess Training:</Text>
          <Text style={styles.recommendationText}>
            • <Text style={styles.bold}>llama3.1:8b</Text> - Recommended! Fast and reliable{'\n'}
            • <Text style={styles.bold}>deepseek-r1:14b</Text> - Excellent reasoning for complex positions{'\n'}
            • <Text style={styles.bold}>codellama:13b-instruct</Text> - Good for tactical analysis{'\n'}
            • <Text style={styles.bold}>mathstral:latest</Text> - Great for calculation-heavy puzzles
          </Text>
        </View>

        <View style={styles.recommendationCard}>
          <Text style={styles.recommendationTitle}>⚡ Performance Tips:</Text>
          <Text style={styles.recommendationText}>
            • Smaller models (phi:latest) are faster{'\n'}
            • Larger models give better explanations{'\n'}
            • Make sure Ollama is running: <Text style={styles.code}>ollama serve</Text>
          </Text>
        </View>

        <View style={styles.recommendationCard}>
          <Text style={styles.recommendationTitle}>🏰 Stockfish Depth Guide:</Text>
          <Text style={styles.recommendationText}>
            • <Text style={styles.bold}>Depth 6-8:</Text> Perfect for beginners, fast hints{'\n'}
            • <Text style={styles.bold}>Depth 10-12:</Text> Great for intermediate players (recommended!){'\n'}
            • <Text style={styles.bold}>Depth 15+:</Text> Only needed for advanced analysis{'\n'}
            • <Text style={styles.bold}>Remember:</Text> Even depth 10 is stronger than most club players!
          </Text>
        </View>
      </View>

      {/* UI Preferences */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>🎨 UI Preferences</Text>
        
        <View style={styles.preferenceContainer}>
          <Text style={styles.preferenceLabel}>Board Size:</Text>
          <Text style={styles.preferenceValue}>
            {userSettings.boardSize.charAt(0).toUpperCase() + userSettings.boardSize.slice(1)}
          </Text>
          <Text style={styles.preferenceNote}>
            Change board size using the controls in the game screen
          </Text>
        </View>

        <View style={styles.preferenceContainer}>
          <Text style={styles.preferenceLabel}>Default Difficulty:</Text>
          <View style={styles.difficultyButtons}>
            {['easy', 'medium', 'hard'].map((diff) => (
              <TouchableOpacity
                key={diff}
                style={[
                  styles.difficultyButton,
                  userSettings.difficulty === diff && styles.activeDifficultyButton
                ]}
                onPress={() => settingsActions.setDifficulty(diff)}
              >
                <Text style={[
                  styles.difficultyButtonText,
                  userSettings.difficulty === diff && styles.activeDifficultyButtonText
                ]}>
                  {diff.charAt(0).toUpperCase() + diff.slice(1)}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </View>

      {/* Settings Management */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>⚙️ Settings Management</Text>
        
        <View style={styles.managementButtons}>
          <TouchableOpacity
            style={styles.resetButton}
            onPress={() => {
              Alert.alert(
                'Reset Settings',
                'This will reset all settings to default values. Are you sure?',
                [
                  { text: 'Cancel', style: 'cancel' },
                  { 
                    text: 'Reset', 
                    style: 'destructive',
                    onPress: async () => {
                      await settingsActions.resetSettings();
                      Alert.alert('Success', 'Settings reset to defaults');
                    }
                  }
                ]
              );
            }}
          >
            <Text style={styles.resetButtonText}>🔄 Reset to Defaults</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Installation Help */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>📦 Model Installation</Text>
        <Text style={styles.helpText}>
          To install new models in Ollama, use these commands:
        </Text>
        
        <View style={styles.codeBlock}>
          <Text style={styles.codeText}>ollama pull llama3.1:8b</Text>
          <Text style={styles.codeText}>ollama pull deepseek-r1:14b</Text>
          <Text style={styles.codeText}>ollama pull codellama:13b-instruct</Text>
          <Text style={styles.codeText}>ollama pull mathstral:latest</Text>
        </View>
        
        <Text style={styles.helpText}>
          Note: The app will automatically detect all models installed in your Ollama instance.
        </Text>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1a1a2e',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  backButton: {
    marginRight: 20,
  },
  backButtonText: {
    color: '#6c5ce7',
    fontSize: 16,
    fontWeight: 'bold',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: '#ffffff',
    marginTop: 10,
    fontSize: 16,
  },
  section: {
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#ffffff',
    marginBottom: 15,
  },
  subsectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#ffffff',
    marginTop: 20,
    marginBottom: 10,
  },
  statusContainer: {
    backgroundColor: '#2d3748',
    padding: 15,
    borderRadius: 10,
    marginBottom: 20,
  },
  statusLabel: {
    color: '#a0a0a0',
    fontSize: 14,
    marginBottom: 5,
  },
  statusValue: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 10,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 15,
  },
  statusIndicator: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: 8,
  },
  testButton: {
    backgroundColor: '#6c5ce7',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  testButtonText: {
    color: '#ffffff',
    fontWeight: 'bold',
  },
  helpText: {
    color: '#a0a0a0',
    fontSize: 14,
    marginBottom: 15,
    lineHeight: 20,
  },
  modelGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  modelButton: {
    backgroundColor: '#2d3748',
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#4a5568',
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  activeModelButton: {
    backgroundColor: '#6c5ce7',
    borderColor: '#6c5ce7',
  },
  disabledButton: {
    opacity: 0.5,
  },
  modelButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: 'bold',
  },
  activeModelButtonText: {
    color: '#ffffff',
  },
  activeIndicator: {
    color: '#ffffff',
    marginLeft: 8,
    fontSize: 16,
  },
  recommendationCard: {
    backgroundColor: '#2d3748',
    padding: 15,
    borderRadius: 10,
    marginBottom: 15,
  },
  recommendationTitle: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 10,
  },
  recommendationText: {
    color: '#a0a0a0',
    fontSize: 14,
    lineHeight: 20,
  },
  bold: {
    fontWeight: 'bold',
    color: '#6c5ce7',
  },
  code: {
    fontFamily: 'monospace',
    backgroundColor: '#1a1a2e',
    color: '#6c5ce7',
    paddingHorizontal: 4,
  },
  codeBlock: {
    backgroundColor: '#2d3748',
    padding: 15,
    borderRadius: 8,
    marginTop: 10,
  },
  codeText: {
    fontFamily: 'monospace',
    color: '#6c5ce7',
    fontSize: 14,
    marginBottom: 5,
  },
  depthButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 10,
    marginBottom: 15,
  },
  depthButton: {
    backgroundColor: '#4a5568',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    minWidth: 50,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#4a5568',
  },
  activeDepthButton: {
    backgroundColor: '#6c5ce7',
    borderColor: '#6c5ce7',
  },
  depthButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: 'bold',
  },
  activeDepthButtonText: {
    color: '#ffffff',
  },
  depthInfo: {
    backgroundColor: '#1a1a2e',
    padding: 10,
    borderRadius: 6,
    marginTop: 5,
  },
  depthInfoText: {
    color: '#a0a0a0',
    fontSize: 12,
    textAlign: 'center',
    fontStyle: 'italic',
  },
  preferenceContainer: {
    backgroundColor: '#2d3748',
    padding: 15,
    borderRadius: 10,
    marginBottom: 15,
  },
  preferenceLabel: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 5,
  },
  preferenceValue: {
    color: '#6c5ce7',
    fontSize: 14,
    fontWeight: 'bold',
    marginBottom: 5,
  },
  preferenceNote: {
    color: '#a0a0a0',
    fontSize: 12,
    fontStyle: 'italic',
  },
  difficultyButtons: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
  },
  difficultyButton: {
    backgroundColor: '#4a5568',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#4a5568',
  },
  activeDifficultyButton: {
    backgroundColor: '#6c5ce7',
    borderColor: '#6c5ce7',
  },
  difficultyButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: 'bold',
  },
  activeDifficultyButtonText: {
    color: '#ffffff',
  },
  timeControlButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 10,
  },
  timeControlButton: {
    backgroundColor: '#4a5568',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    minWidth: 80,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#4a5568',
  },
  activeTimeControlButton: {
    backgroundColor: '#6c5ce7',
    borderColor: '#6c5ce7',
  },
  timeControlButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: 'bold',
  },
  activeTimeControlButtonText: {
    color: '#ffffff',
  },
  managementButtons: {
    gap: 15,
  },
  resetButton: {
    backgroundColor: '#e74c3c',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  resetButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: 'bold',
  },
});

export default Settings;