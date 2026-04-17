/**
 * ⚠️ PROTECTED CORE MODULES — DO NOT DELETE OR REPLACE
 * 
 * This file documents permanently protected modules in Traide Markets.
 * These modules are CORE FEATURES and must NEVER be deleted, overwritten, or replaced.
 * 
 * ═══════════════════════════════════════════════════════════════════════════════
 * 
 * CRITICAL RULES FOR FUTURE DEVELOPMENT:
 * 
 * 1. NEVER delete protected modules during cleanup or refactoring
 * 2. NEVER overwrite protected modules — enhance in place instead
 * 3. NEVER merge distinct modules (they can connect but not replace each other)
 * 4. ALWAYS preserve user data (learning progress, playbook entries, etc.)
 * 
 * ═══════════════════════════════════════════════════════════════════════════════
 * 
 * PROTECTED MODULE #1: TRADING UNIVERSITY
 * 
 * Purpose: Structured learning system for trader education (beginner to advanced)
 * 
 * Files:
 * - pages/TradingUniversity.jsx
 * - components/university/LearningProfile.jsx
 * - components/university/LearnSection.jsx
 * - components/university/LessonViewer.jsx
 * - components/university/PracticeSection.jsx
 * - components/university/ResearchSection.jsx
 * - components/university/PlaybookSection.jsx
 * 
 * Entities:
 * - entities/LearningProgress.json (user lesson completion and scores)
 * - entities/LearningProfile.json (user learning profile and recommendations)
 * - entities/ResearchSource.json (curated educational materials)
 * 
 * Route: /TradingUniversity
 * Navigation: Sidebar → Knowledge & Dev → Trading University
 * 
 * Core Features:
 * - Learn: Structured learning paths (Forex, Stocks, Options, ICT, S&D, Psychology, etc.)
 * - Practice: AI-generated quizzes and drills
 * - Research: Internet-sourced educational materials with AI summaries
 * - My Playbook: Personal strategy notes, checklists, and rules
 * 
 * Integration Points:
 * - Journal: Suggests lessons based on trading mistakes
 * - Analytics: Identifies weak areas and recommends specific education
 * - Psychology: Connects emotional issues to psychology lessons
 * - Coach AI: References University lessons when giving advice
 * 
 * WHY PROTECTED:
 * - Stores irreplaceable user learning data and progress
 * - Provides structured education that connects directly to trading performance
 * - Different purpose than Intelligence Lab (education vs. market research)
 * - Users rely on this for systematic skill development
 * 
 * DO NOT:
 * ✗ Replace with Intelligence Lab (they serve different purposes)
 * ✗ Merge into Knowledge Base (University is structured, Knowledge is notes)
 * ✗ Delete during research module updates
 * ✗ Overwrite when upgrading terminal or intelligence features
 * 
 * ═══════════════════════════════════════════════════════════════════════════════
 * 
 * PROTECTED MODULE #2: INTELLIGENCE LAB
 * 
 * Purpose: Advanced market research, real-time intelligence, macro analysis
 * 
 * Files:
 * - pages/IntelligenceLab.jsx
 * - components/market/IntelligenceFeed.jsx
 * - components/market/NarrativeEngine.jsx
 * - components/intelligence/MacroDriversPanel.jsx
 * - components/intelligence/CrossAssetPanel.jsx
 * 
 * Route: /IntelligenceLab
 * 
 * Core Features:
 * - Live market intelligence feed (breaking news, macro updates)
 * - Narrative engine (identifying market themes)
 * - Macro drivers panel
 * - Cross-asset dynamics analysis
 * 
 * WHY PROTECTED:
 * - Provides real-time market context and professional-grade research
 * - Complements Trading University (research vs. structured learning)
 * - Different from Terminal (analysis vs. price monitoring)
 * 
 * DO NOT:
 * ✗ Replace Trading University with this
 * ✗ Merge educational content here (belongs in University)
 * 
 * ═══════════════════════════════════════════════════════════════════════════════
 * 
 * PROTECTED MODULE #3: TERMINAL
 * 
 * Purpose: Real-time market monitoring and multi-asset price tracking
 * 
 * Files:
 * - pages/Terminal.jsx
 * - components/terminal/LiveMarketGrid.jsx
 * - components/terminal/MarketMoversPanel.jsx
 * 
 * Route: /Terminal
 * 
 * Core Features:
 * - Live market grid (forex, stocks, crypto, commodities, indices)
 * - Market movers panel
 * - Real-time price monitoring
 * 
 * WHY PROTECTED:
 * - Different from Intelligence Lab (prices vs. research)
 * - Different from Trading University (monitoring vs. education)
 * 
 * ═══════════════════════════════════════════════════════════════════════════════
 * 
 * MODULE RELATIONSHIPS:
 * 
 * Terminal = Real-time market monitoring (live prices, movers)
 * Intelligence Lab = Advanced research & macro intelligence (news, narratives, themes)
 * Trading University = Structured trader education (lessons, quizzes, playbook)
 * 
 * These are SEPARATE but CONNECTED modules.
 * They integrate with each other but DO NOT replace each other.
 * 
 * ═══════════════════════════════════════════════════════════════════════════════
 * 
 * IF YOU ACCIDENTALLY DELETE A PROTECTED MODULE:
 * 
 * 1. STOP immediately
 * 2. RESTORE the module using this documentation as reference
 * 3. VERIFY all user data entities are intact
 * 4. TEST all integration points
 * 5. DOCUMENT what happened to prevent future incidents
 * 
 * ═══════════════════════════════════════════════════════════════════════════════
 * 
 * Last Updated: 2026-03-12
 * Effective: PERMANENT — applies to all future development
 */

export default null;