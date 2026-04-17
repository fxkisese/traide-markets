import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { entities } from '@/api/entities';
import { ArrowLeft, CheckCircle, BookOpen } from 'lucide-react';

export default function LessonViewer({ track, onBack, userProgress = [] }) {
  const [selectedLesson, setSelectedLesson] = useState(null);
  const [lessonContent, setLessonContent] = useState(null);

  const queryClient = useQueryClient();

  const markCompleteMutation = useMutation({
    mutationFn: async (lessonId) => {
      const existing = userProgress.find(p => p.track_id === track.id && p.lesson_id === lessonId);
      if (existing) {
        return entities.LearningProgress.update(existing.id, {
          status: 'completed',
          completed_date: new Date().toISOString(),
        });
      } else {
        return entities.LearningProgress.create({
          track_id: track.id,
          lesson_id: lessonId,
          status: 'completed',
          completed_date: new Date().toISOString(),
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['learning-progress'] });
    },
  });

  const LESSON_CONTENT = {
    explanation: `This lesson covers key concepts in ${track.title}. Understanding these principles is essential for building a consistent trading edge. Focus on applying each concept to your actual trading setups before moving on. Review your trade journal to find examples where these ideas appeared in your own trading history.\n\nPractical application is more valuable than theoretical knowledge alone. Take notes as you go and revisit difficult concepts until they feel natural.`,
    key_concepts: [
      'Price moves in trends — learn to identify the direction before entering',
      'Higher timeframes provide context; lower timeframes provide entry timing',
      'Risk must always be defined before entry — never enter without a stop',
      'Setups that repeat with high frequency and positive expectancy form your edge',
      'Journal every trade to identify patterns in your wins and losses',
    ],
    practical_example: `On a D1 chart, identify the prevailing trend direction. Drop to H4 to find a valid pullback zone. Wait for H1 confirmation before entry. Set your stop below the structural low. Target the next key resistance. This multi-timeframe approach reduces false entries and improves R:R.`,
    common_mistakes: [
      'Entering on a lower timeframe without checking the higher timeframe bias',
      'Moving stop loss to break even too early before price has room to breathe',
      'Overtrading after a loss to "recover" — revenge trading destroys accounts',
      'Ignoring session timing — setups during low-liquidity hours have lower reliability',
    ],
    next_steps: 'Review 20 historical examples on your charts. Then move to the next lesson and begin practice drills.'
  };

  const loadLesson = (lessonId) => {
    setSelectedLesson(lessonId);
    setLessonContent(LESSON_CONTENT);
  };

  // Generate lesson list based on track
  const lessons = Array.from({ length: track.lessons }, (_, i) => ({
    id: `${track.id}_lesson_${i + 1}`,
    title: `Lesson ${i + 1}`,
    order: i + 1,
  }));

  const isCompleted = (lessonId) => {
    return userProgress.some(p => p.track_id === track.id && p.lesson_id === lessonId && p.status === 'completed');
  };

  return (
    <div className="space-y-4">
      <button onClick={onBack} className="flex items-center gap-2 text-xs text-slate-500 hover:text-slate-300 transition-colors">
        <ArrowLeft className="w-3 h-3" />
        Back to tracks
      </button>

      <div className="p-5 bg-[#0d1117] border border-slate-800/80 rounded-sm">
        <h2 className="text-lg font-bold text-white mb-2">{track.title}</h2>
        <p className="text-[10px] text-slate-600">{track.desc}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Lesson List */}
        <div className="space-y-2">
          <div className="text-[8px] text-slate-700 uppercase tracking-widest mb-2">Lessons</div>
          {lessons.map(lesson => (
            <button key={lesson.id} onClick={() => loadLesson(lesson.id)}
              className={`w-full flex items-center gap-2 p-3 border rounded-sm text-left transition-all ${
                selectedLesson === lesson.id
                  ? 'border-blue-500/60 bg-blue-950/20 text-white'
                  : 'border-slate-800 text-slate-500 hover:border-slate-700'
              }`}>
              {isCompleted(lesson.id) 
                ? <CheckCircle className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
                : <BookOpen className="w-3.5 h-3.5 text-slate-700 flex-shrink-0" />
              }
              <span className="text-[10px]">{lesson.title}</span>
            </button>
          ))}
        </div>

        {/* Lesson Content */}
        <div className="lg:col-span-2">
          {!selectedLesson ? (
            <div className="p-8 bg-[#0d1117] border border-slate-800/80 rounded-sm text-center">
              <BookOpen className="w-8 h-8 text-slate-700 mx-auto mb-3" />
              <p className="text-xs text-slate-600">Select a lesson to begin learning</p>
            </div>
          ) : lessonContent ? (
            <div className="p-5 bg-[#0d1117] border border-slate-800/80 rounded-sm space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-white mb-3">Explanation</h3>
                <div className="text-[11px] text-slate-400 leading-relaxed space-y-2">
                  {lessonContent.explanation.split('\n\n').map((para, i) => (
                    <p key={i}>{para}</p>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="text-sm font-semibold text-white mb-2">Key Concepts</h3>
                <ul className="space-y-1">
                  {lessonContent.key_concepts?.map((concept, i) => (
                    <li key={i} className="text-[10px] text-slate-500 flex items-start gap-2">
                      <span className="text-blue-400 flex-shrink-0">•</span>
                      <span>{concept}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {lessonContent.practical_example && (
                <div className="p-3 bg-blue-950/20 border border-blue-800/30 rounded-sm">
                  <h3 className="text-[9px] text-blue-400 uppercase tracking-widest mb-2">Practical Example</h3>
                  <p className="text-[10px] text-slate-400 leading-relaxed">{lessonContent.practical_example}</p>
                </div>
              )}

              <div>
                <h3 className="text-sm font-semibold text-white mb-2">Common Mistakes</h3>
                <ul className="space-y-1">
                  {lessonContent.common_mistakes?.map((mistake, i) => (
                    <li key={i} className="text-[10px] text-rose-400 flex items-start gap-2">
                      <span className="flex-shrink-0">✗</span>
                      <span>{mistake}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-4 border-t border-slate-800/60">
                <button onClick={() => markCompleteMutation.mutate(selectedLesson)}
                  disabled={markCompleteMutation.isPending || isCompleted(selectedLesson)}
                  className="w-full px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-medium rounded-sm transition-all">
                  {isCompleted(selectedLesson) ? '✓ Completed' : 'Mark as Complete'}
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}