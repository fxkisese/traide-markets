/**
 * pages.config.js - Page routing configuration
 * 
 * This file is AUTO-GENERATED. Do not add imports or modify PAGES manually.
 * Pages are auto-registered when you create files in the ./pages/ folder.
 * 
 * THE ONLY EDITABLE VALUE: mainPage
 * This controls which page is the landing page (shown when users visit the app).
 * 
 * Example file structure:
 * 
 *   import HomePage from './pages/HomePage';
 *   import Dashboard from './pages/Dashboard';
 *   import Settings from './pages/Settings';
 *   
 *   export const PAGES = {
 *       "HomePage": HomePage,
 *       "Dashboard": Dashboard,
 *       "Settings": Settings,
 *   }
 *   
 *   export const pagesConfig = {
 *       mainPage: "HomePage",
 *       Pages: PAGES,
 *   };
 * 
 * Example with Layout (wraps all pages):
 *
 *   import Home from './pages/Home';
 *   import Settings from './pages/Settings';
 *   import __Layout from './Layout.jsx';
 *
 *   export const PAGES = {
 *       "Home": Home,
 *       "Settings": Settings,
 *   }
 *
 *   export const pagesConfig = {
 *       mainPage: "Home",
 *       Pages: PAGES,
 *       Layout: __Layout,
 *   };
 *
 * To change the main page from HomePage to Dashboard, use find_replace:
 *   Old: mainPage: "HomePage",
 *   New: mainPage: "Dashboard",
 *
 * The mainPage value must match a key in the PAGES object exactly.
 */
import Analytics from './pages/Analytics';
import Checklist from './pages/Checklist';
import Coach from './pages/Coach';
import Community from './pages/Community';
import Compliance from './pages/Compliance';
import Home from './pages/Home';
import Journal from './pages/Journal';
import KnowledgeBase from './pages/KnowledgeBase';
import Moderation from './pages/Moderation';
import Profile from './pages/Profile';
import Psychology from './pages/Psychology';
import StrategyEngine from './pages/StrategyEngine';
import Terminal from './pages/Terminal';
import TradingOS from './pages/TradingOS';
import MarketsInsight from './pages/MarketsInsight';
import __Layout from './Layout.jsx';


export const PAGES = {
    "Analytics": Analytics,
    "Checklist": Checklist,
    "Coach": Coach,
    "Community": Community,
    "Compliance": Compliance,
    "Home": Home,
    "Journal": Journal,
    "KnowledgeBase": KnowledgeBase,
    "Moderation": Moderation,
    "Profile": Profile,
    "Psychology": Psychology,
    "StrategyEngine": StrategyEngine,
    "Terminal": Terminal,
    "TradingOS": TradingOS,
    "MarketsInsight": MarketsInsight,
}

export const pagesConfig = {
    mainPage: "Home",
    Pages: PAGES,
    Layout: __Layout,
};