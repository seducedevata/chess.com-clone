import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Modal, TextInput, ActivityIndicator } from 'react-native';
import { apiService } from '../services/api';

type PositionAnalysis = {
  fen?: string;
  best_move?: string;
  evaluation?: string;
  move_quality?: string; // e.g., "Best Move", "Excellent"
  centipawn_loss?: number | null;
  variations?: string[];
};

type PositionThemes = {
  tactical_motifs?: string[];
  strategic_themes?: string[];
};

export type Analysis = {
  positionAnalysis?: PositionAnalysis;
  positionThemes?: PositionThemes;
};

type Props = {
  analysis?: Analysis | null;
};

const AIAnalysisPanel: React.FC<Props> = ({ analysis }) => {
  const { positionAnalysis, positionThemes } = analysis || {};
  const [isModalVisible, setModalVisible] = useState(false);
  const [question, setQuestion] = useState('');
  const [aiResponse, setAiResponse] = useState('');
  const [isAskingAI, setIsAskingAI] = useState(false);

  const handleAskAI = async () => {
    if (!question.trim() || !positionAnalysis?.fen) return;
    setIsAskingAI(true);
    try {
      const response = await apiService.askAI(positionAnalysis.fen, question);
      setAiResponse(response.response);
    } catch (error) {
      console.error('Error asking AI:', error);
      setAiResponse('Error: Could not get AI response.');
    } finally {
      setIsAskingAI(false);
    }
  };

  const closeModal = () => {
    setModalVisible(false);
    setQuestion('');
    setAiResponse('');
  };

  if (!analysis) {
    return (
      <View style={styles.container}>
        <Text style={styles.noAnalysisText}>No AI Analysis Available</Text>
      </View>
    );
  }

  const qualityStyle =
    positionAnalysis?.move_quality
      ? (positionAnalysis.move_quality.replace(/ /g, '') as keyof typeof styles)
      : undefined;

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.title}>AI Analysis</Text>

      {positionAnalysis?.best_move && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Best Move</Text>
          <Text style={styles.sectionContent}>
            <Text style={styles.boldText}>{positionAnalysis.best_move}</Text> - {positionAnalysis.evaluation}
          </Text>
        </View>
      )}

      {positionAnalysis?.move_quality && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Move Quality</Text>
          <Text
            style={[
              styles.sectionContent,
              qualityStyle && styles[qualityStyle] ? (styles[qualityStyle] as any) : undefined,
            ]}
          >
            {positionAnalysis.move_quality}{' '}
            {positionAnalysis.centipawn_loss ? `(${positionAnalysis.centipawn_loss} CP Loss)` : ''}
          </Text>
        </View>
      )}

      {positionAnalysis?.variations && positionAnalysis.variations.length > 1 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Top Variations</Text>
          {positionAnalysis.variations.map((variation: string, index: number) => (
            <Text key={index} style={styles.sectionContent}>
              {index + 1}. {variation}
            </Text>
          ))}
        </View>
      )}

      {positionThemes?.tactical_motifs && positionThemes.tactical_motifs.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Tactical Themes</Text>
          {positionThemes.tactical_motifs.map((theme: string, index: number) => (
            <Text key={index} style={styles.sectionContent}>
              - {theme}
            </Text>
          ))}
        </View>
      )}

      {positionThemes?.strategic_themes && positionThemes.strategic_themes.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Strategic Insights</Text>
          {positionThemes.strategic_themes.map((theme: string, index: number) => (
            <Text key={index} style={styles.sectionContent}>
              - {theme}
            </Text>
          ))}
        </View>
      )}

      <TouchableOpacity style={styles.askAIButton} onPress={() => setModalVisible(true)}>
        <Text style={styles.askAIButtonText}>Ask AI about this position</Text>
      </TouchableOpacity>

      <Modal animationType="slide" transparent visible={isModalVisible} onRequestClose={closeModal}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Ask AI</Text>
            <TextInput
              style={styles.textInput}
              placeholder="Ask a question about the position..."
              placeholderTextColor="#ccc"
              value={question}
              onChangeText={setQuestion}
              multiline
            />
            <TouchableOpacity style={styles.askAIButtonModal} onPress={handleAskAI} disabled={isAskingAI}>
              {isAskingAI ? <ActivityIndicator color="#fff" /> : <Text style={styles.askAIButtonText}>Ask</Text>}
            </TouchableOpacity>
            {aiResponse ? (
              <ScrollView style={styles.aiResponseContainer}>
                <Text style={styles.aiResponseText}>{aiResponse}</Text>
              </ScrollView>
            ) : null}
            <TouchableOpacity style={styles.closeButton} onPress={closeModal}>
              <Text style={styles.closeButtonText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#2a2a4a', borderRadius: 10, padding: 15, marginHorizontal: 10 },
  title: { fontSize: 22, fontWeight: 'bold', color: '#ffffff', marginBottom: 15, textAlign: 'center' },
  section: { marginBottom: 15, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: '#3a3a5e' },
  sectionTitle: { fontSize: 18, fontWeight: 'bold', color: '#a0a0a0', marginBottom: 5 },
  sectionContent: { fontSize: 16, color: '#ffffff' },
  boldText: { fontWeight: 'bold' },
  noAnalysisText: { fontSize: 16, color: '#a0a0a0', textAlign: 'center', marginTop: 20 },
  BestMove: { color: '#2ecc71' },
  Excellent: { color: '#2ecc71' },
  Good: { color: '#3498db' },
  Inaccuracy: { color: '#f1c40f' },
  Mistake: { color: '#e67e22' },
  Blunder: { color: '#e74c3c' },
  modalOverlay: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.7)' },
  modalContent: { backgroundColor: '#2a2a4a', borderRadius: 10, padding: 20, width: '90%', maxHeight: '80%' },
  modalTitle: { fontSize: 24, fontWeight: 'bold', color: '#ffffff', marginBottom: 15, textAlign: 'center' },
  textInput: { backgroundColor: '#1a1a2e', color: '#ffffff', borderRadius: 8, padding: 10, minHeight: 80, textAlignVertical: 'top', marginBottom: 15 },
  askAIButtonModal: { backgroundColor: '#6c5ce7', paddingVertical: 10, borderRadius: 8, alignItems: 'center', marginBottom: 15 },
  aiResponseContainer: { backgroundColor: '#1a1a2e', borderRadius: 8, padding: 10, maxHeight: 200, marginBottom: 15 },
  aiResponseText: { color: '#ffffff', fontSize: 14 },
  closeButton: { backgroundColor: '#e74c3c', paddingVertical: 10, borderRadius: 8, alignItems: 'center' },
  closeButtonText: { color: '#ffffff', fontSize: 16, fontWeight: 'bold' },
  askAIButton: { backgroundColor: '#6c5ce7', paddingVertical: 12, borderRadius: 8, marginTop: 20, alignItems: 'center' },
  askAIButtonText: { color: '#ffffff', fontSize: 16, fontWeight: 'bold' },
});

export default AIAnalysisPanel;
