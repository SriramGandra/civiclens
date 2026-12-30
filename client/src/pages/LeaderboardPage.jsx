import React, { useState, useEffect } from 'react';
import { Trophy, Medal, Award, CheckCircle2, FileText, Loader2, Sparkles } from 'lucide-react';
import api from '../api';

const PODIUM_STYLES = {
  1: {
    ring: 'ring-amber-400',
    badge: 'bg-gradient-to-br from-amber-400 to-yellow-500 text-white',
    card: 'bg-gradient-to-b from-amber-50 to-white border-amber-300 md:-mt-4 md:scale-105',
  },
  2: {
    ring: 'ring-slate-300',
    badge: 'bg-gradient-to-br from-slate-400 to-slate-500 text-white',
    card: 'bg-white border-slate-200',
  },
  3: {
    ring: 'ring-orange-300',
    badge: 'bg-gradient-to-br from-orange-400 to-amber-600 text-white',
    card: 'bg-white border-orange-200',
  },
};

export default function LeaderboardPage() {
  const [leaders, setLeaders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const { data } = await api.get('/users/leaderboard');
        setLeaders(data.leaderboard || []);
      } catch (err) {
        console.error('Leaderboard fetch error:', err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  if (loading) {
    return (
      <div className="py-24 flex flex-col items-center justify-center text-slate-500 gap-2">
        <Loader2 className="w-7 h-7 animate-spin text-blue-600" />
        <p className="text-sm font-medium">Loading Civic Champions...</p>
      </div>
    );
  }

  const top3 = leaders.slice(0, 3);
  // Display podium order: #2, #1, #3 on desktop
  const podiumOrder = top3.length === 3 ? [top3[1], top3[0], top3[2]] : top3;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header */}
      <div className="text-center max-w-2xl mx-auto">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-xs font-bold uppercase tracking-wider">
          <Trophy className="w-3.5 h-3.5" /> Civic Champions
        </span>
        <h1 className="text-3xl font-extrabold text-slate-900 mt-3">
          Community Impact Leaderboard
        </h1>
        <p className="text-sm text-slate-500 mt-1.5">
          Earn <strong>+15 pts</strong> per report, <strong>+10 pts</strong> per field verification,
          and <strong>+30 pts</strong> when your reported hazard is verified resolved.
        </p>
      </div>

      {/* Top 3 Podium */}
      {podiumOrder.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-end pt-4">
          {podiumOrder.map((citizen) => {
            const style = PODIUM_STYLES[citizen.rank] || PODIUM_STYLES[3];
            return (
              <div
                key={citizen._id}
                className={`rounded-3xl border p-6 text-center shadow-soft transition-all ${style.card}`}
              >
                <div className="relative inline-flex mb-3">
                  <div
                    className={`w-16 h-16 rounded-2xl ${style.badge} flex items-center justify-center text-2xl font-extrabold ring-4 ${style.ring} shadow-sm`}
                  >
                    {citizen.name.charAt(0).toUpperCase()}
                  </div>
                  <span className="absolute -bottom-2 -right-2 px-2 py-0.5 rounded-full bg-slate-900 text-white text-[11px] font-extrabold">
                    #{citizen.rank}
                  </span>
                </div>

                <h3 className="text-base font-extrabold text-slate-900">{citizen.name}</h3>
                <p className="text-3xl font-extrabold text-blue-600 mt-1">
                  {citizen.points} <span className="text-xs font-bold text-slate-400">PTS</span>
                </p>

                <div className="flex items-center justify-center gap-4 mt-3 text-xs text-slate-600 font-semibold">
                  <span className="flex items-center gap-1">
                    <FileText className="w-3.5 h-3.5 text-slate-400" /> {citizen.reportsCount} reports
                  </span>
                  <span className="flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> {citizen.verificationsCount} verified
                  </span>
                </div>

                <div className="flex flex-wrap justify-center gap-1.5 mt-4">
                  {(citizen.badges || []).slice(0, 3).map((b) => (
                    <span
                      key={b}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-bold"
                    >
                      <Award className="w-2.5 h-2.5" /> {b}
                    </span>
                  ))}
                  {(citizen.badges || []).length > 3 && (
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold">
                      +{citizen.badges.length - 3} more
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Full Ranked Table */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-soft overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
            <Medal className="w-4 h-4 text-blue-600" /> Full Citizen Rankings
          </h2>
          <span className="text-xs font-medium text-slate-500">{leaders.length} active citizens</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                <th className="py-3 px-5">Rank</th>
                <th className="py-3 px-5">Citizen</th>
                <th className="py-3 px-4 text-center">Reports</th>
                <th className="py-3 px-4 text-center">Verifications</th>
                <th className="py-3 px-5">Badges Earned</th>
                <th className="py-3 px-5 text-right">Total Points</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {leaders.map((c) => (
                <tr key={c._id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-3.5 px-5 font-extrabold text-slate-700">#{c.rank}</td>
                  <td className="py-3.5 px-5">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-slate-900 text-white text-xs font-bold flex items-center justify-center">
                        {c.name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <p className="font-bold text-slate-900 text-xs">{c.name}</p>
                        <p className="text-[11px] text-slate-400">{c.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-center text-xs font-bold text-slate-700">
                    {c.reportsCount}
                  </td>
                  <td className="py-3.5 px-4 text-center text-xs font-bold text-emerald-700">
                    {c.verificationsCount}
                  </td>
                  <td className="py-3.5 px-5">
                    <div className="flex flex-wrap gap-1">
                      {(c.badges || []).length > 0 ? (
                        c.badges.map((b) => (
                          <span
                            key={b}
                            className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-semibold"
                          >
                            <Sparkles className="w-2.5 h-2.5" /> {b}
                          </span>
                        ))
                      ) : (
                        <span className="text-[11px] text-slate-400">—</span>
                      )}
                    </div>
                  </td>
                  <td className="py-3.5 px-5 text-right font-extrabold text-blue-600 text-sm">
                    {c.points}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

