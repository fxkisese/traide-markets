import React, { useState } from 'react';
import { entities } from '@/api/entities';
import { useQuery } from '@tanstack/react-query';
import { GraduationCap, BookOpen, Target, Database, FileText } from 'lucide-react';
import LearnSection from '../components/university/LearnSection';
import PracticeSection from '../components/university/PracticeSection';
import ResearchSection from '../components/university/ResearchSection';
import PlaybookSection from '../components/university/PlaybookSection';
import LearningProfile from '../components/university/LearningProfile';

const TABS = [
  { id: 'learn', label: 'Learn', icon: BookOpen, desc: 'Structured learning paths & lessons' },
  { id: 'practice', label: 'Practice', icon: Target, desc: 'Quizzes, drills & simulations' },
  { id: 'research', label: 'Research', icon: Database, desc: 'Curated educational materials' },
  { id: 'playbook', label: 'My Playbook', icon: FileText, desc: 'Your strategies & rules' },
];

export default function TradingUniversityPage() {
  const [activeTab, setActiveTab] = useState('learn');
  const [currentUser, setCurrentUser] = useState(null);
  // User is available from useAuth() hook - no useEffect needed

  const { data: userProgress } = useQuery({
    queryKey: ['learning-progress', currentUser?.email],
    queryFn: () => entities.LearningProgress.filter({ user_id: currentUser.id }),
    enabled: !!currentUser,
    initialData: [],
  });

  const { data: trades = [] } = useQuery({
    queryKey: ['user-trades-learning', currentUser?.email],
    queryFn: () => entities.Trade.filter({ user_id: currentUser.id }),
    enabled: !!currentUser,
    initialData: [],
  });

  const activeTabData = TABS.find(t => t.id === activeTab);
  const ActiveIcon = activeTabData?.icon;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-[9px] text-slate-700 uppercase tracking-[0.2em] mb-0.5">Traide Markets · Education</p>
          <h1 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
            <GraduationCap className="w-5 h-5 text-blue-400" />
            Trading University
          </h1>
          <p className="text-[10px] text-slate-600 mt-0.5">Structured learning system · Beginner to advanced · Performance-driven education</p>
        </div>
      </div>

      {/* Learning Profile Summary */}
      <LearningProfile userProgress={userProgress} trades={trades} currentUser={currentUser} />

      {/* Tab Navigation */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 border-b border-slate-800/60">
        {TABS.map(tab => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button key={tab.id} onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2.5 border-b-2 transition-all flex-shrink-0 ${
                isActive
                  ? 'border-blue-500 text-white'
                  : 'border-transparent text-slate-600 hover:text-slate-400 hover:border-slate-700'
              }`}>
              <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-blue-400' : 'text-slate-700'}`} />
              <div className="text-left">
                <div className="text-[10px] font-medium">{tab.label}</div>
                <div className="text-[8px] text-slate-700">{tab.desc}</div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Active Section */}
      <div className="min-h-[60vh]">
        {activeTab === 'learn' && <LearnSection userProgress={userProgress} trades={trades} />}
        {activeTab === 'practice' && <PracticeSection userProgress={userProgress} />}
        {activeTab === 'research' && <ResearchSection />}
        {activeTab === 'playbook' && <PlaybookSection />}
      </div>
    </div>
  );
}