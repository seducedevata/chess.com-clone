import os
import logging
import random
from typing import Optional, Any, List, Dict
import httpx
from openai import AsyncOpenAI
import json
import chess

logger = logging.getLogger(__name__)

class LLMClient:
    def __init__(self):
        self.model_name = os.getenv("LLM_MODEL", "llama3.1:8b")
        self.api_base = os.getenv("LLM_API_BASE", "http://localhost:11434/v1")
        self.api_key = os.getenv("LLM_API_KEY", "ollama")
        
        # Initialize OpenAI client for local LLM
        self.client = AsyncOpenAI(
            base_url=self.api_base,
            api_key=self.api_key
        )
        
        # Hint cache to avoid regenerating hints for same position
        self.hint_cache = {}
        self.hint_variations = {}  # Store multiple hint variations per position
        
        # Available models (exact names from your Ollama installation)
        self.available_models = [
            "phi:latest",
            "deepseek-r1:14b", 
            "deepseek-coder:33b",
            "llama3.1:latest",
            "llama3.1:8b", 
            "codellama:13b-instruct",
            "wizardcoder:latest",
            "mathstral:latest",
            "llava:13b",
            "llava:latest"
        ]
    
    def set_model(self, model_name: str):
        """Change the active model"""
        # Allow any model name (user might have models not in our default list)
        self.model_name = model_name
        return True
    
    def get_available_models(self):
        """Get list of available models"""
        return self.available_models

    async def analyze_move_with_ai(self, fen_before: str, fen_after: str, move_san: str, 
                                   stockfish_analysis: Dict[str, Any], player_color: str = "white") -> Dict[str, Any]:
        """
        Analyze a move using Stockfish data + AI coaching
        Returns move quality rating and conversational explanation
        """
        try:
            # Extract Stockfish analysis data
            eval_before = stockfish_analysis.get('eval_before', 0)
            eval_after = stockfish_analysis.get('eval_after', 0)
            best_move = stockfish_analysis.get('best_move', 'unknown')
            best_eval = stockfish_analysis.get('best_eval', eval_after)
            depth = stockfish_analysis.get('depth', 15)
            
            # Calculate evaluation change (from player's perspective)
            if player_color == "black":
                eval_change = eval_before - eval_after  # Flip for black
            else:
                eval_change = eval_after - eval_before
            
            # Determine move quality based on evaluation loss
            move_quality = self._classify_move_quality(eval_change, abs(eval_after))
            
            # Create AI coaching prompt
            coaching_prompt = f"""You are a chess coach analyzing a move. Be conversational and educational.

Position Analysis:
- Move played: {move_san}
- Evaluation before: {eval_before:.2f}
- Evaluation after: {eval_after:.2f}
- Evaluation change: {eval_change:+.2f}
- Best move was: {best_move}
- Best evaluation: {best_eval:.2f}
- Player color: {player_color}
- Move quality: {move_quality}

Provide a brief, conversational explanation (2-3 sentences) about:
1. Why this move earned the "{move_quality}" rating
2. What the move accomplished or missed
3. If not the best move, briefly explain why the best move ({best_move}) was better

Keep it friendly, educational, and encouraging. Don't just repeat the numbers - explain the chess concepts."""

            # Get AI response
            response = await self.client.chat.completions.create(
                model=self.model_name,
                messages=[
                    {"role": "system", "content": "You are a friendly chess coach who explains moves in simple, conversational terms."},
                    {"role": "user", "content": coaching_prompt}
                ],
                max_tokens=200,
                temperature=0.7
            )
            
            ai_explanation = response.choices[0].message.content.strip()
            
            return {
                "move_san": move_san,
                "quality": move_quality,
                "evaluation_change": eval_change,
                "eval_before": eval_before,
                "eval_after": eval_after,
                "best_move": best_move,
                "ai_explanation": ai_explanation,
                "depth": depth
            }
            
        except Exception as e:
            logger.error(f"Error in AI move analysis: {e}")
            # Fallback to basic analysis
            eval_change = stockfish_analysis.get('eval_after', 0) - stockfish_analysis.get('eval_before', 0)
            return {
                "move_san": move_san,
                "quality": self._classify_move_quality(eval_change, abs(stockfish_analysis.get('eval_after', 0))),
                "evaluation_change": eval_change,
                "eval_before": stockfish_analysis.get('eval_before', 0),
                "eval_after": stockfish_analysis.get('eval_after', 0),
                "best_move": stockfish_analysis.get('best_move', 'unknown'),
                "ai_explanation": "Analysis temporarily unavailable. Keep playing!",
                "depth": stockfish_analysis.get('depth', 15)
            }
    
    def _classify_move_quality(self, eval_change: float, position_eval: float) -> str:
        """
        Classify move quality based on evaluation change and position complexity
        """
        # Adjust thresholds based on position evaluation (more forgiving in complex positions)
        complexity_factor = min(1.0, abs(position_eval) / 200)  # 0 to 1 based on position evaluation
        base_threshold = 0.1 + (complexity_factor * 0.1)  # 0.1 to 0.2
        
        if eval_change >= -base_threshold:
            return "excellent"
        elif eval_change >= -base_threshold * 3:
            return "good"
        elif eval_change >= -base_threshold * 8:
            return "inaccuracy"
        elif eval_change >= -base_threshold * 20:
            return "mistake"
        else:
            return "blunder"
    
    async def generate_puzzle_question(self, fen: str, difficulty: str, themes: list) -> str:
        """Generate an engaging puzzle question based on the position"""
        try:
            board = chess.Board(fen)
            
            # Create context about the position
            piece_count = len(board.piece_map())
            turn = "White" if board.turn else "Black"
            
            # Determine question type based on themes and difficulty
            question_prompts = {
                "checkmate": [
                    "Find the fastest checkmate",
                    "Deliver checkmate in the fewest moves",
                    "What's the quickest way to checkmate?",
                    "Find the forced checkmate sequence"
                ],
                "tactics": [
                    "Find the best tactical move",
                    "What tactical opportunity exists here?",
                    "Find the winning tactical sequence",
                    "Spot the tactical shot"
                ],
                "fork": [
                    "Find the winning fork",
                    "Exploit the fork opportunity",
                    "Set up a devastating fork"
                ],
                "pin": [
                    "Find the pinning move",
                    "Exploit the pin in this position",
                    "How can you pin the opponent's pieces?"
                ],
                "sacrifice": [
                    "Find the winning sacrifice",
                    "What sacrifice leads to victory?",
                    "Calculate the correct sacrifice"
                ],
                "endgame": [
                    "Find the winning endgame technique",
                    "How do you convert this endgame?",
                    "What's the correct endgame approach?"
                ]
            }
            
            # Default questions for different difficulties
            default_questions = {
                "easy": [
                    "Find the next best move",
                    "What's the strongest move here?",
                    "Find the winning move",
                    "Spot the best continuation"
                ],
                "medium": [
                    "Find the tactical solution",
                    "Calculate the best sequence",
                    "What's the critical move?",
                    "Find the winning combination"
                ],
                "hard": [
                    "Find the precise winning move",
                    "Calculate the complex winning line",
                    "What's the only move that wins?",
                    "Find the deep tactical solution"
                ]
            }
            
            # Choose question based on themes
            question_options = []
            for theme in themes:
                if theme in question_prompts:
                    question_options.extend(question_prompts[theme])
            
            # Fallback to difficulty-based questions
            if not question_options:
                question_options = default_questions.get(difficulty, default_questions["medium"])
            
            # Use LLM to generate a more sophisticated question
            system_prompt = f"""You are a chess instructor creating engaging puzzle questions. 
The position is: {fen}
It's {turn} to move.
Difficulty: {difficulty}
Themes: {', '.join(themes)}

Generate a clear, engaging question that guides the player to find the solution. 
Keep it concise (1-2 sentences). Make it sound like a chess coach asking a student.
Examples:
- "Find the move that leads to checkmate in 3"
- "How can White exploit the pinned knight?"
- "What tactical shot wins material here?"
- "Find the sacrifice that opens up Black's king"""

            # Try to use LLM for more engaging questions
            try:
                completion = await self.client.chat.completions.create(
                    model=self.model_name,
                    messages=[
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": "Generate an engaging puzzle question for this position."}
                    ],
                    max_tokens=50,
                    temperature=0.7
                )
                
                llm_question = completion.choices[0].message.content.strip()
                if llm_question and len(llm_question) < 200:
                    return llm_question
                    
            except Exception as e:
                logger.warning(f"LLM question generation failed: {e}")
            
            # Fallback to predefined questions
            import random
            return random.choice(question_options)
            
        except Exception as e:
            logger.error(f"Error generating puzzle question: {e}")
            return "Find the best move in this position."

    async def get_ollama_models(self):
        """Get actual models from Ollama server"""
        try:
            async with httpx.AsyncClient(timeout=5.0) as client:
                response = await client.get(f"{self.api_base.replace('/v1', '')}/api/tags")
                if response.status_code == 200:
                    data = response.json()
                    models = [model["name"] for model in data.get("models", [])]
                    logger.info(f"📋 Fetched {len(models)} models from Ollama: {models}")
                    return models
        except Exception as e:
            logger.warning(f"⚠️ Error fetching Ollama models, using fallback: {e}")
        return self.available_models
        
        self.prompt_template = """
You are a helpful chess coach. Given a chess position in FEN notation, provide beginner-friendly guidance about tactical opportunities.

Position: {fen}

Provide a concise, encouraging hint that helps the player understand what to look for without giving away the exact move. Focus on:
- Key tactical themes (forks, pins, discovered attacks, etc.)
- Important squares to control
- Piece coordination opportunities
- King safety considerations

Keep your response under 50 words and use simple, encouraging language suitable for beginners.

Hint:"""

    async def generate_move_feedback(self, fen: str, player_move: str, is_correct: bool, best_move: str, engine_analysis=None, difficulty: str = "medium") -> str:
        """Generate personalized coaching feedback for a move"""
        try:
            feedback_prompt = self._create_coaching_feedback_prompt(
                fen, player_move, is_correct, best_move, engine_analysis, difficulty
            )
            
            logger.info(f"🎓 Generating coaching feedback for move: {player_move} ({'correct' if is_correct else 'incorrect'})")
            
            response = await self.client.chat.completions.create(
                model=self.model_name,
                messages=[
                    {"role": "user", "content": feedback_prompt}
                ],
                max_tokens=150,
                temperature=0.8  # More creative for coaching
            )
            
            feedback = response.choices[0].message.content.strip()
            return feedback
            
        except Exception as e:
            logger.error(f"Error generating move feedback: {str(e)}")
            return self._generate_fallback_feedback(is_correct, player_move, best_move)
    
    def _create_coaching_feedback_prompt(self, fen: str, player_move: str, is_correct: bool, best_move: str, engine_analysis: dict, difficulty: str) -> str:
        """Create a coaching feedback prompt"""
        move_type = engine_analysis.get('move_type', 'positional') if engine_analysis else 'unknown'
        evaluation = engine_analysis.get('evaluation', 'unclear') if engine_analysis else 'unclear'
        
        if is_correct:
            return f"""
You are a world-class chess grandmaster and coach. A student just played the correct move in a puzzle.

Position (FEN): {fen}
Student's move: {player_move} ✅ CORRECT
Best move: {best_move}
Move type: {move_type}
Position evaluation: {evaluation}
Difficulty: {difficulty}

Give enthusiastic, personalized coaching feedback that:
- Celebrates their success with genuine excitement
- Explains WHY the move was brilliant
- Points out the key tactical/strategic concept they found
- Encourages them to continue with confidence
- Uses encouraging phrases like "Excellent!", "Brilliant!", "You spotted it!"

Keep it under 80 words, sound like a passionate chess master who's proud of their student.

Feedback:"""
        else:
            return f"""
You are a world-class chess grandmaster and coach. A student just played an incorrect move in a puzzle.

Position (FEN): {fen}
Student's move: {player_move} ❌ INCORRECT
Best move: {best_move}
Move type: {move_type}
Position evaluation: {evaluation}
Difficulty: {difficulty}

Give supportive, educational coaching feedback that:
- Stays positive and encouraging (no harsh criticism)
- Briefly explains why their move wasn't optimal
- Gives a gentle hint toward the better move without giving it away
- Motivates them to try again with phrases like "Not quite, but you're thinking!", "Close! Try again!"
- Shows confidence in their ability to find the right move

Keep it under 80 words, sound like a patient, wise chess master who believes in their student.

Feedback:"""
    
    def _generate_fallback_feedback(self, is_correct: bool, player_move: str, best_move: str) -> str:
        """Generate fallback feedback when LLM fails"""
        if is_correct:
            correct_responses = [
                f"Excellent! {player_move} was the perfect move. You're really getting the hang of this!",
                f"Brilliant! {player_move} shows great tactical vision. Keep up the fantastic work!",
                f"Outstanding! You found {player_move} - exactly what a master would play. Well done!",
                f"Superb! {player_move} was spot on. Your chess intuition is really developing!",
                f"Perfect! {player_move} demonstrates excellent pattern recognition. Bravo!"
            ]
            return random.choice(correct_responses)
        else:
            incorrect_responses = [
                f"Not quite! {player_move} isn't the strongest here. Take another look - you're close to finding something special!",
                f"Good try with {player_move}, but there's an even better move waiting. Trust your instincts and try again!",
                f"I like your thinking with {player_move}, but let's dig deeper. What if you looked for a more forcing move?",
                f"Close! {player_move} shows good understanding, but there's a tactical shot you're missing. Give it another go!",
                f"Nice attempt with {player_move}! You're on the right track, but there's a stronger continuation. Keep looking!"
            ]
            return random.choice(incorrect_responses)

    async def generate_hint(self, fen: str, difficulty: str = "medium", engine_analysis=None, hint_number: int = 1) -> str:
        """Generate a chess hint using hybrid LLM + Stockfish approach with intelligent caching"""
        try:
            # Create cache key
            cache_key = f"{fen}|{difficulty}|{hint_number}"
            
            # Check if we already have this hint cached
            if cache_key in self.hint_cache:
                logger.info(f"💡 Using cached hint #{hint_number} for position")
                return self.hint_cache[cache_key]
            
            # If we have engine analysis, use it to enhance the prompt
            if engine_analysis:
                enhanced_prompt = self._create_enhanced_prompt_with_variation(fen, engine_analysis, difficulty, hint_number)
            else:
                enhanced_prompt = self.prompt_template.format(fen=fen)
            
            logger.info(f"🤖 Generating hint #{hint_number} with Phi model...")
            
            # Adjust temperature based on hint number for variety
            temperature = 0.6 + (hint_number - 1) * 0.1  # More creative for subsequent hints
            
            response = await self.client.chat.completions.create(
                model=self.model_name,
                messages=[
                    {"role": "user", "content": enhanced_prompt}
                ],
                max_tokens=120,
                temperature=min(temperature, 0.9)  # Cap at 0.9
            )
            
            hint = response.choices[0].message.content.strip()
            
            # Clean up the hint
            hint = hint.replace('Hint:', '').strip()
            
            # Cache the hint
            self.hint_cache[cache_key] = hint
            
            # Track hint variations for this position
            position_key = f"{fen}|{difficulty}"
            if position_key not in self.hint_variations:
                self.hint_variations[position_key] = []
            self.hint_variations[position_key].append(hint)
            
            logger.info(f"💾 Cached hint #{hint_number} for position")
            
            return hint
            
        except Exception as e:
            logger.error(f"Error generating hint: {str(e)}")
            
            # Fallback hints based on position analysis
            return self._generate_fallback_hint(fen, difficulty)
    
    def _create_enhanced_prompt_with_variation(self, fen: str, engine_analysis: dict, difficulty: str, hint_number: int) -> str:
        """Create enhanced prompt with Stockfish analysis and hint variation"""
        best_move = engine_analysis.get('best_move', 'unknown')
        evaluation = engine_analysis.get('evaluation', 'unclear')
        move_type = engine_analysis.get('move_type', 'positional')
        variations = engine_analysis.get('variations', [])
        
        # Different hint styles based on hint number
        hint_styles = {
            1: "Focus on the main tactical theme and what to look for",
            2: "Provide a different perspective or approach to finding the move", 
            3: "Give more specific guidance about piece placement or squares",
            4: "Explain the strategic reasoning behind the move",
            5: "Offer encouragement and a fresh way to think about the position"
        }
        
        style_instruction = hint_styles.get(hint_number, hint_styles[1])
        
        # Check if we have previous hints to avoid repetition
        position_key = f"{fen}|{difficulty}"
        previous_hints = self.hint_variations.get(position_key, [])
        
        previous_hints_text = ""
        if previous_hints:
            previous_hints_text = f"\nPrevious hints given: {'; '.join(previous_hints[-2:])}\nMake sure your hint is different and offers a new perspective."
        
        return f"""
You are a helpful chess coach. Given a chess position and Stockfish analysis, provide beginner-friendly guidance.

Position (FEN): {fen}
Stockfish Analysis:
- Best move: {best_move}
- Evaluation: {evaluation}
- Move type: {move_type}
- Alternative moves: {', '.join(variations[1:3]) if len(variations) > 1 else 'None shown'}

This is hint #{hint_number}. {style_instruction}.

{previous_hints_text}

Provide a hint that guides the player toward the best move without giving it away directly. Focus on:
- The tactical theme or pattern to look for
- Which pieces to consider moving  
- What squares or areas to focus on
- Why this type of move is strong here

Difficulty level: {difficulty}
Keep your response under 60 words and use encouraging, educational language.

Hint:"""
    
    def _generate_fallback_hint(self, fen: str, difficulty: str) -> str:
        """Generate enhanced fallback hint when LLM is unavailable"""
        import chess
        
        try:
            board = chess.Board(fen)
            
            # Advanced position analysis
            if board.is_check():
                return "You're in check! Look for ways to get out of check safely - can you block, move the king, or capture the attacking piece?"
            
            if board.is_checkmate():
                return "This is checkmate! The game is over."
            
            if board.is_stalemate():
                return "This position is stalemate - no legal moves available."
            
            # Analyze material balance
            white_material = self._calculate_material(board, chess.WHITE)
            black_material = self._calculate_material(board, chess.BLACK)
            material_diff = white_material - black_material
            
            # Analyze tactical opportunities
            tactical_hints = self._analyze_tactical_opportunities(board)
            if tactical_hints:
                return tactical_hints
            
            # Generate contextual hints based on position
            if abs(material_diff) > 5:  # Significant material advantage
                if (board.turn == chess.WHITE and material_diff > 5) or (board.turn == chess.BLACK and material_diff < -5):
                    return "You have a material advantage! Look for ways to simplify and convert your advantage."
                else:
                    return "You're behind in material. Look for tactical shots to complicate the position!"
            
            # Generate difficulty-appropriate hints
            if difficulty == "easy":
                hints = [
                    "Look for pieces that can attack multiple enemy pieces at once (forks)!",
                    "Check if any of your pieces are under attack and need protection.",
                    "Try to control the center squares (e4, e5, d4, d5) with your pieces.",
                    "Look for opportunities to capture undefended enemy pieces.",
                    "Can you give check? Checks are often strong moves!",
                    "Look for ways to attack the enemy king."
                ]
            elif difficulty == "medium":
                hints = [
                    "Consider tactical combinations - look for forks, pins, or skewers.",
                    "Pay attention to king safety and look for attacking chances.",
                    "Think about piece coordination to create threats.",
                    "Look for ways to improve your worst placed piece.",
                    "Can you create a discovered attack by moving one piece?",
                    "Look for back-rank weaknesses or mating patterns.",
                    "Consider sacrifices that open up the enemy king."
                ]
            else:  # hard
                hints = [
                    "Calculate deeper tactical sequences - what happens 2-3 moves ahead?",
                    "Consider sacrifices that lead to positional advantages.",
                    "Look for zwischenzug (intermediate moves) in tactical sequences.",
                    "Evaluate the pawn structure and look for breakthrough possibilities.",
                    "Can you create long-term positional pressure?",
                    "Look for ways to restrict your opponent's piece activity.",
                    "Consider prophylactic moves to prevent opponent threats."
                ]
            
            import random
            return random.choice(hints)
            
        except Exception as e:
            logger.error(f"Error in fallback hint generation: {e}")
            return "Focus on the position and look for tactical opportunities!"
    
    def _calculate_material(self, board: chess.Board, color: chess.Color) -> int:
        """Calculate material value for a color"""
        values = {chess.PAWN: 1, chess.KNIGHT: 3, chess.BISHOP: 3, chess.ROOK: 5, chess.QUEEN: 9}
        total = 0
        for piece_type in values:
            total += len(board.pieces(piece_type, color)) * values[piece_type]
        return total
    
    def _analyze_tactical_opportunities(self, board: chess.Board) -> str:
        """Analyze position for specific tactical opportunities"""
        # Check for common tactical patterns
        
        # Look for hanging pieces
        hanging_pieces = []
        for square in chess.SQUARES:
            piece = board.piece_at(square)
            if piece and piece.color != board.turn:
                if not board.is_attacked_by(piece.color, square):
                    attackers = board.attackers(board.turn, square)
                    if attackers:
                        hanging_pieces.append(piece)
        
        if hanging_pieces:
            return f"Look for undefended pieces! There's a {hanging_pieces[0].symbol().upper()} that might be vulnerable."
        
        # Check for pieces that can give check
        checking_moves = []
        for move in board.legal_moves:
            board.push(move)
            if board.is_check():
                checking_moves.append(move)
            board.pop()
        
        if checking_moves:
            return "Look for a move that gives check - forcing moves are often strong!"
        
        # Check for captures
        captures = [move for move in board.legal_moves if board.is_capture(move)]
        if captures:
            return "Consider your capturing options - can you win material?"
        
        return None
    
    async def test_connection(self) -> dict:
        """Test if LLM connection is working"""
        try:
            logger.info(f"🔍 Testing connection to {self.api_base} with model {self.model_name}")
            
            response = await self.client.chat.completions.create(
                model=self.model_name,
                messages=[{"role": "user", "content": "Hello"}],
                max_tokens=10,
                timeout=10.0
            )
            
            logger.info(f"✅ LLM connection test successful")
            return {
                "connected": True,
                "model": self.model_name,
                "api_base": self.api_base,
                "response": response.choices[0].message.content if response.choices else "No response"
            }
            
        except Exception as e:
            error_msg = str(e)
            logger.error(f"❌ LLM connection test failed: {error_msg}")
            
            # Provide more specific error information
            if "Connection refused" in error_msg or "ECONNREFUSED" in error_msg:
                error_detail = f"Cannot connect to Ollama at {self.api_base}. Is Ollama running?"
            elif "timeout" in error_msg.lower():
                error_detail = f"Connection to Ollama timed out. Model {self.model_name} might be loading."
            elif "404" in error_msg:
                error_detail = f"Model '{self.model_name}' not found. Try: ollama pull {self.model_name}"
            else:
                error_detail = f"Connection error: {error_msg}"
            
            return {
                "connected": False,
                "error": error_detail,
                "model": self.model_name,
                "api_base": self.api_base
            }

    async def explain_move(self, fen: str, move_uci: str, analysis_context: Optional[Dict[str, Any]] = None) -> str:
        """Generates an explanation for a given move in a position."""
        try:
            prompt = f"""
You are a helpful chess coach. Explain the move {move_uci} in the chess position {fen}.

Provide a concise explanation (2-3 sentences) focusing on:
- Why the move is good or bad.
- Its immediate tactical or strategic purpose.
- What it achieves or prevents.

If analysis context is provided, use it to enrich the explanation:
{json.dumps(analysis_context, indent=2) if analysis_context else "No additional analysis provided."} 

Explanation:"""
            
            response = await self.client.chat.completions.create(
                model=self.model_name,
                messages=[
                    {"role": "user", "content": prompt}
                ],
                max_tokens=150,
                temperature=0.7
            )
            return response.choices[0].message.content.strip()
        except Exception as e:
            logger.error(f"Error explaining move: {e}")
            return "Could not generate explanation for this move."

    async def suggest_alternatives(self, fen: str, move_uci: str, analysis_context: Optional[Dict[str, Any]] = None) -> List[str]:
        """Suggests alternative moves with reasoning."""
        try:
            prompt = f"""
You are a helpful chess coach. For the chess position {fen}, the move {move_uci} was played.

Suggest 1-2 alternative moves that could have been played, and briefly explain why they are good alternatives.

If analysis context is provided, use it to inform your suggestions:
{json.dumps(analysis_context, indent=2) if analysis_context else "No additional analysis provided."} 

Alternatives:"""
            
            response = await self.client.chat.completions.create(
                model=self.model_name,
                messages=[
                    {"role": "user", "content": prompt}
                ],
                max_tokens=200,
                temperature=0.8
            )
            alternatives_text = response.choices[0].message.content.strip()
            return [alt.strip() for alt in alternatives_text.split('\n') if alt.strip()]
        except Exception as e:
            logger.error(f"Error suggesting alternatives: {e}")
            return ["Could not suggest alternatives."]

    async def ask_ai_about_position(self, fen: str, question: str, analysis_context: Optional[Dict[str, Any]] = None) -> str:
        """Answers a question about a specific position."""
        try:
            prompt = f"""
You are a helpful chess coach. For the chess position {fen}, answer the following question:

Question: {question}

If analysis context is provided, use it to inform your answer:
{json.dumps(analysis_context, indent=2) if analysis_context else "No additional analysis provided."} 

Answer:"""
            
            response = await self.client.chat.completions.create(
                model=self.model_name,
                messages=[
                    {"role": "user", "content": prompt}
                ],
                max_tokens=300,
                temperature=0.7
            )
            return response.choices[0].message.content.strip()
        except Exception as e:
            logger.error(f"Error asking AI about position: {e}")
            return "Could not answer your question at this time."
