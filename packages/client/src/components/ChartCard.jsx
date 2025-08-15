import React from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  Legend
} from 'recharts';

/**
 * ChartCard
 * - title: string
 * - type: 'bar'|'line'|'pie'
 * - data: array
 * - dataKey: field for values (for bar/line)
 * - nameKey: field for X axis or name
 * - height: px
 *
 */
export default function ChartCard({ title, type = 'bar', data = [], dataKey = 'value', nameKey = 'name', height = 250 }) {
  const palette = ['#60A5FA','#34D399','#FBBF24','#F87171','#A78BFA','#60A5FA'];

  return (
    <div className="bg-white rounded-lg shadow p-4">
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-sm font-medium text-slate-700">{title}</h3>
      </div>
      <div style={{ width: '100%', height }}>
        <ResponsiveContainer width="100%" height="100%">
          {type === 'bar' && (
            <BarChart data={data}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey={nameKey} />
              <YAxis />
              <Tooltip />
              <Bar dataKey={dataKey} fill={palette[0]} />
            </BarChart>
          )}
          {type === 'line' && (
            <LineChart data={data}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey={nameKey} />
              <YAxis />
              <Tooltip />
              <Line type="monotone" dataKey={dataKey} stroke={palette[1]} strokeWidth={2} />
            </LineChart>
          )}
          {type === 'pie' && (
            <PieChart>
              <Pie data={data} dataKey={dataKey} nameKey={nameKey} outerRadius={80} label>
                {data.map((entry, idx) => <Cell key={`c-${idx}`} fill={palette[idx % palette.length]} />)}
              </Pie>
              <Tooltip />
              <Legend />
            </PieChart>
          )}
        </ResponsiveContainer>
      </div>
    </div>
  );
}
