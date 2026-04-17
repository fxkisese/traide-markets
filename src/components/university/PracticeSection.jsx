import React, { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { entities } from '@/api/entities';
import { InvokeLLM } from '@/api/llm';
import { Target, Play, Loader2 } from 'lucide-react';
import IntegrationGate from '../IntegrationGate';

const QUIZ_TOPICS = [
  { id: 'risk_management', title: 'Risk Management', difficulty: 'beginner' },
  { id: 'supply_demand', title: 'Supply & Demand', difficulty: 'intermediate' },
  { id: 'psychology', title: 'Trading Psychology', difficulty: 'beginner' },
  { id: 'market_structure', title: 'Market Structure', difficulty: 'intermediate' },
  { id: 'ict_concepts', title: 'ICT Concepts', difficulty: 'advanced' },
];

export default function PracticeSection({ userProgress = [] }) {
  const [activeQuiz, setActiveQuiz] = useState(null);
  const [quizData, setQuizData] = useState(null);
  const [answers, setAnswers] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [score, setScore] = useState(null);
  const [loading, setLoading] = useState(false);
  const [quizError, setQuizError] = useState(null);
  const queryClient = useQueryClient();

  const startQuiz = async (topic) => {
    setActiveQuiz(topic);
    setAnswers({});
    setSubmitted(false);
    setScore(null);
    setLoading(true);
    setQuizError(null);

    try {
      const res = await InvokeLLM({
        prompt: `Create a 5-question multiple choice quiz on: "${topic.title}" trading topic.

Difficulty: ${topic.difficulty}

For each question provide:
- question text
- 4 options (A, B, C, D)
- correct_answer (the letter)
- explanation (why this is correct)

Make questions practical and relevant to real trading.`,
        response_json_schema: {
          type: 'object',
          properties: {
            questions: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  question: { type: 'string' },
                  options: {
                    type: 'object',
                    properties: {
                      A: { type: 'string' },
                      B: { type: 'string' },
                      C: { type: 'string' },
                      D: { type: 'string' }
                    }
                  },
                  correct_answer: { type: 'string' },
                  explanation: { type: 'string' }
                }
              }
            }
          }
        }
      });
      setQuizData(res);
    } catch (err) {
      setQuizError(err);
    }
    setLoading(false);
  };

  const submitQuiz = async () => {
    const correct = quizData.questions.filter((q, i) => answers[i] === q.correct_answer).length;
    const finalScore = (correct / quizData.questions.length) * 100;
    setScore(finalScore);
    setSubmitted(true);

    // Save progress
    await entities.LearningProgress.create({
      track_id: activeQuiz.id,
      lesson_id: 'quiz',
      status: 'completed',
      score: finalScore,
      completed_date: new Date().toISOString(),
    });
    queryClient.invalidateQueries({ queryKey: ['learning-progress'] });
  };

  if (activeQuiz && !loading && quizData) {
    return (
      <div className="max-w-3xl space-y-4">
        <button onClick={() => setActiveQuiz(null)} className="text-xs text-slate-500 hover:text-slate-300 transition-colors">
          ← Back to topics
        </button>

        <div className="p-5 bg-[#0d1117] border border-slate-800/80 rounded-sm">
          <h2 className="text-lg font-bold text-white mb-2">{activeQuiz.title} Quiz</h2>
          <p className="text-[10px] text-slate-600">{quizData.questions.length} questions · {activeQuiz.difficulty}</p>
        </div>

        <div className="space-y-4">
          {quizData.questions.map((q, i) => (
            <div key={i} className="p-5 bg-[#0d1117] border border-slate-800/80 rounded-sm">
              <div className="text-xs font-semibold text-white mb-3">
                {i + 1}. {q.question}
              </div>
              <div className="space-y-2">
                {Object.entries(q.options).map(([letter, text]) => {
                  const isSelected = answers[i] === letter;
                  const isCorrect = q.correct_answer === letter;
                  const showFeedback = submitted;
                  
                  return (
                    <button key={letter} onClick={() => !submitted && setAnswers({ ...answers, [i]: letter })}
                      disabled={submitted}
                      className={`w-full p-3 border rounded-sm text-left text-[10px] transition-all ${
                        showFeedback
                          ? isCorrect
                            ? 'border-emerald-500/60 bg-emerald-950/20 text-emerald-400'
                            : isSelected
                              ? 'border-rose-500/60 bg-rose-950/20 text-rose-400'
                              : 'border-slate-800 text-slate-600'
                          : isSelected
                            ? 'border-blue-500/60 bg-blue-950/20 text-blue-400'
                            : 'border-slate-800 text-slate-500 hover:border-slate-700'
                      }`}>
                      <span className="font-mono font-bold mr-2">{letter}.</span>
                      {text}
                    </button>
                  );
                })}
              </div>
              {submitted && (
                <div className="mt-3 p-3 bg-slate-900/40 border border-slate-800/40 rounded-sm">
                  <div className="text-[9px] text-slate-600 uppercase tracking-widest mb-1">Explanation</div>
                  <p className="text-[10px] text-slate-400 leading-relaxed">{q.explanation}</p>
                </div>
              )}
            </div>
          ))}
        </div>

        {!submitted ? (
          <button onClick={submitQuiz} disabled={Object.keys(answers).length < quizData.questions.length}
            className="w-full px-4 py-3 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-medium rounded-sm transition-all">
            Submit Quiz
          </button>
        ) : (
          <div className="p-5 bg-[#0d1117] border border-slate-800/80 rounded-sm text-center">
            <div className={`text-3xl font-bold mb-2 ${score >= 70 ? 'text-emerald-400' : score >= 50 ? 'text-amber-400' : 'text-rose-400'}`}>
              {score.toFixed(0)}%
            </div>
            <p className="text-xs text-slate-500">
              {score >= 70 ? 'Great work!' : score >= 50 ? 'Good effort, review the material.' : 'Study more and try again.'}
            </p>
          </div>
        )}
      </div>
    );
  }

  if (loading) {
    return (
      <IntegrationGate error={quizError}>
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-6 h-6 text-blue-400 animate-spin" />
        </div>
      </IntegrationGate>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {QUIZ_TOPICS.map(topic => (
        <button key={topic.id} onClick={() => startQuiz(topic)}
          className="p-5 bg-[#0d1117] border border-slate-800/80 hover:border-slate-700 rounded-sm text-left transition-all group">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-sm bg-blue-950/30 border border-blue-800/40 flex items-center justify-center flex-shrink-0">
              <Target className="w-5 h-5 text-blue-400" />
            </div>
            <div className="flex-1">
              <h3 className="text-sm font-semibold text-white group-hover:text-blue-400 transition-colors">{topic.title}</h3>
              <p className="text-[9px] text-slate-600">{topic.difficulty} · 5 questions</p>
            </div>
            <Play className="w-4 h-4 text-slate-700 group-hover:text-slate-500" />
          </div>
        </button>
      ))}
    </div>
  );
}