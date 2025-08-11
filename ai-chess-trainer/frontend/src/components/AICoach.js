import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useMemo, useRef, useState } from 'react';
import { streamChat, buildCoachMessages } from '../services/ollamaService';

const KNOWN_MODELS = ['llama3', 'mistral', 'deepseek', 'phi3'];

const AICoach = ({ fen, evaluation, gameStatus, analysisData }) => {
  const [messages, setMessages] = useState([
    {
      id: 1,
      type: 'ai',
      content: "👋 Hi! I'm your AI Chess Coach. I'll analyze positions using Stockfish and provide strategic insights. Ask me anything about the current position!",
      timestamp: new Date()
    }
  ]);
  const [inputMessage, setInputMessage] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [showQuickActions, setShowQuickActions] = useState(true);
  const [model, setModel] = useState(process.env.REACT_APP_OLLAMA_MODEL || KNOWN_MODELS[0]);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const abortRef = useRef(null);
  const streamingMessageIdRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Cancel any ongoing stream on FEN change (position changed)
  useEffect(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
      streamingMessageIdRef.current = null;
      setIsThinking(false);
    }
  }, [fen]);

  const quickQuestions = [
    "What's the best move here?",
    "How can I improve my position?",
    "What are the main threats?",
    "Should I attack or defend?",
    "What's my strategic plan?",
    "Are there any tactics?"
  ];

  const sideToMove = useMemo(() => {
    if (!fen) return undefined;
    const parts = fen.split(' ');
    return parts[1] === 'b' ? 'b' : 'w';
  }, [fen]);

  const bestLine = useMemo(() => {
    return analysisData?.positionAnalysis?.variations?.[0] || analysisData?.positionAnalysis?.best_move || undefined;
  }, [analysisData]);

  const sendMessage = async (question) => {
    if (!fen || !question.trim()) return;

    // cancel any ongoing request
    if (abortRef.current) {
      abortRef.current.abort();
    }
    const controller = new AbortController();
    abortRef.current = controller;

    const userMessage = {
      id: Date.now(),
      type: 'user',
      content: question.trim(),
      timestamp: new Date()
    };

    // Placeholder AI message for streaming
    const aiMessageId = userMessage.id + 1;
    streamingMessageIdRef.current = aiMessageId;
    const placeholderAI = {
      id: aiMessageId,
      type: 'ai',
      content: '',
      timestamp: new Date()
    };

    setMessages((prev) => [...prev, userMessage, placeholderAI]);
    setInputMessage('');
    setIsThinking(true);
    setShowQuickActions(false);

    try {
      const coachMsgs = buildCoachMessages({
        fen,
        pgn: undefined,
        sideToMove,
        evaluation,
        bestLine,
        userQuestion: question.trim()
      });

      await streamChat(
        { model, messages: coachMsgs, options: { temperature: 0.4 } },
        {
          signal: controller.signal,
          onToken: (token) => {
            const id = streamingMessageIdRef.current;
            if (!id) return;
            setMessages((prev) =>
              prev.map((m) => (m.id === id ? { ...m, content: m.content + token } : m))
            );
          },
          onDone: () => {
            setIsThinking(false);
            streamingMessageIdRef.current = null;
          },
          onError: (err) => {
            console.error('Ollama stream error:', err);
            setIsThinking(false);
            streamingMessageIdRef.current = null;
            setMessages((prev) => [
              ...prev,
              {
                id: Date.now() + 2,
                type: 'ai',
                content:
                  "🤖 Unable to reach Ollama at http://localhost:11434. Ensure the daemon is running. You can start it with 'ollama serve'.",
                timestamp: new Date()
              }
            ]);
          }
        }
      );
    } catch (error) {
      console.error('Error getting AI response:', error);
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 3,
          type: 'ai',
          content:
            "🤖 Sorry, I'm having technical difficulties. Make sure Ollama is running and try again.",
          timestamp: new Date()
        }
      ]);
      setIsThinking(false);
      streamingMessageIdRef.current = null;
    }
  };

  const handleQuickQuestion = (question) => {
    sendMessage(question);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (inputMessage.trim()) {
      sendMessage(inputMessage);
    }
  };

  const getPositionalInsight = () => {
    if (!evaluation || evaluation === "Unknown") {
      return "📊 Engine initializing...";
    }
    if (evaluation.includes("Mate")) {
      return "⚡ Forced mate sequence detected!";
    }
    // Loose guidance from eval number
    const n = parseFloat((evaluation || '0').replace(/[^\d.-]/g, '')) || 0;
    if (n >= 3) return '📈 White is winning';
    if (n >= 1) return '👍 White is better';
    if (n > -1) return '⚖️ Equal position';
    if (n > -3) return '⚠️ Black is better';
    return '🔥 Black is winning';
  };

  return (
    <div className="bg-slate-800/50 backdrop-blur-sm rounded-xl border border-purple-500/30 flex flex-col h-[650px]">
      {/* Header */}
      <div className="flex items-center justify-between p-3 border-b border-slate-600/50">
        <h3 className="text-lg font-semibold text-white flex items-center">
          🤖 AI Chess Coach
        </h3>
        <div className="flex items-center space-x-2">
          <select
            value={model}
            onChange={(e) => setModel(e.target.value)}
            className="text-xs bg-slate-700/50 border border-slate-600/50 text-gray-200 rounded px-2 py-1"
            title="Select local Ollama model"
          >
            {KNOWN_MODELS.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
          <div className="text-xs text-purple-300">
            {getPositionalInsight()}
          </div>
        </div>
      </div>

      {/* Messages Container */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3 scrollbar-thin scrollbar-track-slate-800 scrollbar-thumb-purple-600">
        <AnimatePresence>
          {messages.map((message) => (
            <motion.div
              key={message.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className={`flex ${message.type === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[85%] rounded-lg p-2 text-sm ${
                  message.type === 'user'
                    ? 'bg-purple-600 text-white'
                    : 'bg-slate-700/70 text-gray-200 border border-slate-600/50'
                }`}
              >
                <div className="whitespace-pre-wrap leading-relaxed">
                  {message.content || (message.type === 'ai' && isThinking ? '…' : '')}
                </div>
                <div className={`text-xs mt-1 opacity-70 ${
                  message.type === 'user' ? 'text-purple-200' : 'text-gray-400'
                }`}>
                  {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </div>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>

        {/* Thinking indicator */}
        {isThinking && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex justify-start"
          >
            <div className="bg-slate-700/70 rounded-lg p-2 border border-slate-600/50">
              <div className="flex items-center space-x-2 text-gray-300">
                <div className="flex space-x-1">
                  <div className="w-2 h-2 bg-purple-500 rounded-full animate-bounce"></div>
                  <div className="w-2 h-2 bg-purple-500 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                  <div className="w-2 h-2 bg-purple-500 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                </div>
                <span className="text-xs">AI is generating…</span>
              </div>
            </div>
          </motion.div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Quick Actions */}
      {showQuickActions && gameStatus === 'active' && fen && (
        <div className="p-2 border-t border-slate-600/50">
          <div className="text-xs text-gray-400 mb-2">Quick questions:</div>
          <div className="grid grid-cols-2 gap-1">
            {quickQuestions.slice(0, 4).map((question, index) => (
              <motion.button
                key={index}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => sendMessage(question)}
                disabled={isThinking}
                className="text-xs bg-slate-700/50 hover:bg-slate-600/50 text-gray-300 rounded px-2 py-1 transition-colors disabled:opacity-50"
              >
                {question}
              </motion.button>
            ))}
          </div>
        </div>
      )}

      {/* Input Form */}
      <form onSubmit={(e) => { e.preventDefault(); if (inputMessage.trim()) sendMessage(inputMessage); }} className="p-3 border-t border-slate-600/50">
        <div className="flex space-x-2">
          <input
            ref={inputRef}
            type="text"
            value={inputMessage}
            onChange={(e) => setInputMessage(e.target.value)}
            placeholder={gameStatus === 'active' && fen ? "Ask about this position..." : "Start a game to chat with AI"}
            disabled={isThinking || gameStatus !== 'active' || !fen}
            className="flex-1 bg-slate-700/50 border border-slate-600/50 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-400 focus:ring-2 focus:ring-purple-500 focus:border-transparent disabled:opacity-50"
          />
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            type="submit"
            disabled={!inputMessage.trim() || isThinking || gameStatus !== 'active' || !fen}
            className="bg-purple-600 hover:bg-purple-700 disabled:bg-gray-600 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
          >
            {isThinking ? '🤔' : '📤'}
          </motion.button>
        </div>
      </form>
    </div>
  );
};

export default AICoach;
