import React from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
} from 'chart.js';
import { Line, Bar, Doughnut } from 'react-chartjs-2';
import { DailyReport, UserProfile } from '../../types';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

interface PerformanceChartsProps {
  reports: DailyReport[];
  users: UserProfile[];
}

export const PerformanceCharts: React.FC<PerformanceChartsProps> = ({ reports = [], users = [] }) => {
  const activeReports = reports || [];

  // Aggregate daily report submissions for last 7 days safely
  const dateMap: Record<string, { completed: number; returns: number; count: number }> = {};
  
  activeReports.forEach(r => {
    if (!r || !r.date) return;
    if (!dateMap[r.date]) {
      dateMap[r.date] = { completed: 0, returns: 0, count: 0 };
    }
    dateMap[r.date].completed += (r.completedParcels || 0);
    dateMap[r.date].returns += (r.returnParcels || 0);
    dateMap[r.date].count += 1;
  });

  const sortedDates = Object.keys(dateMap).sort().slice(-7);
  const labels = sortedDates.map(d => (d && typeof d === 'string' && d.length >= 5 ? d.substring(5) : d));

  // Line Chart: Daily Report Submissions & Parcel Volumes
  const lineData = {
    labels: labels.length > 0 ? labels : ['08-02', '08-03', '08-04', '08-05', '08-06', '08-07', '08-08'],
    datasets: [
      {
        label: 'Completed Parcels',
        data: sortedDates.map(d => dateMap[d].completed),
        borderColor: '#f97316',
        backgroundColor: 'rgba(249, 115, 22, 0.12)',
        fill: true,
        tension: 0.4
      },
      {
        label: 'Return Parcels',
        data: sortedDates.map(d => dateMap[d].returns),
        borderColor: '#f43f5e',
        backgroundColor: 'rgba(244, 63, 94, 0.1)',
        fill: true,
        tension: 0.4
      }
    ]
  };

  const lineOptions = {
    responsive: true,
    plugins: {
      legend: { labels: { color: '#1a1208', font: { size: 11, weight: 'bold' as const } } }
    },
    scales: {
      x: { grid: { color: 'rgba(0,0,0,0.06)' }, ticks: { color: '#475569', font: { weight: 'bold' as const } } },
      y: { grid: { color: 'rgba(0,0,0,0.06)' }, ticks: { color: '#475569', font: { weight: 'bold' as const } } }
    }
  };

  // Doughnut: Parcel Status Split
  const totalCompleted = activeReports.reduce((acc, r) => acc + (r?.completedParcels || 0), 0);
  const totalReturns = activeReports.reduce((acc, r) => acc + (r?.returnParcels || 0), 0);

  const doughnutData = {
    labels: ['Completed Parcels', 'Return Parcels'],
    datasets: [
      {
        data: [totalCompleted || 100, totalReturns || 10],
        backgroundColor: ['#ea580c', '#f43f5e'],
        borderColor: '#ffffff',
        borderWidth: 2
      }
    ]
  };

  // Bar Chart: Earnings by User
  const userEarningsMap: Record<string, number> = {};
  activeReports.forEach(r => {
    if (!r) return;
    const name = r.userName || 'Partner';
    userEarningsMap[name] = (userEarningsMap[name] || 0) + (r.earnings || 0);
  });

  const topUserNames = Object.keys(userEarningsMap).slice(0, 5);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6 my-4 sm:my-6">
      {/* Chart 1: Daily Trends */}
      <div className="lg:col-span-2 p-4 sm:p-5 rounded-2xl bg-white border border-[#e6dcce] glass-card shadow-sm">
        <h4 className="text-xs sm:text-sm font-heading font-bold text-[#1a1208] mb-3 sm:mb-4 flex items-center justify-between">
          <span>Daily Parcel Delivery Trends</span>
          <span className="text-[10px] sm:text-xs text-orange-600 font-mono font-bold">Last 7 Days</span>
        </h4>
        <div className="h-56 sm:h-64">
          <Line data={lineData} options={{ ...lineOptions, maintainAspectRatio: false }} />
        </div>
      </div>

      {/* Chart 2: Parcel Breakdown */}
      <div className="p-4 sm:p-5 rounded-2xl bg-white border border-[#e6dcce] glass-card shadow-sm flex flex-col justify-between">
        <h4 className="text-xs sm:text-sm font-heading font-bold text-[#1a1208] mb-2">Parcel Completion Ratio</h4>
        <div className="h-44 sm:h-52 flex items-center justify-center">
          <Doughnut data={doughnutData} options={{ maintainAspectRatio: false }} />
        </div>
        <div className="mt-3 sm:mt-4 pt-3 border-t border-slate-200 flex justify-around text-center text-xs">
          <div>
            <p className="text-slate-500 text-[11px] font-semibold">Completed</p>
            <p className="font-bold text-orange-600 font-mono tabular-nums mt-0.5">{totalCompleted}</p>
          </div>
          <div className="border-r border-slate-200 h-8" />
          <div>
            <p className="text-slate-500 text-[11px] font-semibold">Returns</p>
            <p className="font-bold text-rose-600 font-mono tabular-nums mt-0.5">{totalReturns}</p>
          </div>
        </div>
      </div>
    </div>
  );
};

