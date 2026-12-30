import React from 'react';
import { Routes, Route } from 'react-router-dom';
import Navbar from './components/Navbar';
import CivicAssistant from './components/CivicAssistant';
import HomePage from './pages/HomePage';
import ReportPage from './pages/ReportPage';
import IssueDetailPage from './pages/IssueDetailPage';
import LeaderboardPage from './pages/LeaderboardPage';
import AdminPage from './pages/AdminPage';
import BlindSpotsPage from './pages/BlindSpotsPage';
import AuthPage from './pages/AuthPage';

export default function App() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F4F7FB]">
      <Navbar />
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/report" element={<ReportPage />} />
          <Route path="/issues/:id" element={<IssueDetailPage />} />
          <Route path="/leaderboard" element={<LeaderboardPage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="/blind-spots" element={<BlindSpotsPage />} />
          <Route path="/auth" element={<AuthPage />} />
        </Routes>
      </main>
      <footer className="border-t border-slate-200 bg-white py-5 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <p className="font-semibold text-slate-700">
            CivicLens – AI-Powered Civic Issue Reporting
          </p>
          <p>Built with MongoDB · Express · React · Node.js · Leaflet · Gemini AI</p>
        </div>
      </footer>
      <CivicAssistant />
    </div>
  );
}

