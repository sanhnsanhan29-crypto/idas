'use client'

import { motion } from 'framer-motion'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts'
import { TrendingUp } from 'lucide-react'

interface BaseUnit {
  id: number
  temperatures: (string | number)[]
  lastUpdate: string | null
  status: 'online' | 'offline' | 'warning'
}

interface TemperatureChartProps {
  baseUnits: BaseUnit[]
}

export default function TemperatureChart({ baseUnits }: TemperatureChartProps) {
  // Prepare chart data
  const chartData = baseUnits.map(unit => {
    const validTemps = unit.temperatures
      .filter(temp => temp !== 'NAN' && temp !== null)
      .map(temp => parseFloat(temp.toString()))
      .filter(temp => !isNaN(temp))

    const avgTemp = validTemps.length > 0 
      ? validTemps.reduce((sum, temp) => sum + temp, 0) / validTemps.length 
      : 0

    return {
      name: `Base Unit ${unit.id}`,
      average: avgTemp.toFixed(1),
      max: validTemps.length > 0 ? Math.max(...validTemps).toFixed(1) : 0,
      min: validTemps.length > 0 ? Math.min(...validTemps).toFixed(1) : 0,
      status: unit.status
    }
  }).filter(unit => unit.average > 0)

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-slate-800/90 backdrop-blur-sm border border-white/20 rounded-lg p-3">
          <p className="text-white font-semibold">{label}</p>
          {payload.map((entry: any, index: number) => (
            <p key={index} className="text-sm" style={{ color: entry.color }}>
              {entry.dataKey}: {entry.value}°C
            </p>
          ))}
        </div>
      )
    }
    return null
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="glass-effect rounded-2xl p-6"
    >
      <div className="flex items-center space-x-3 mb-6">
        <div className="p-2 bg-primary-600 rounded-lg">
          <TrendingUp className="w-5 h-5 text-white" />
        </div>
        <div>
          <h3 className="text-xl font-bold text-white">Temperature Overview</h3>
          <p className="text-sm text-gray-300">Real-time temperature monitoring across all base units</p>
        </div>
      </div>

      {chartData.length > 0 ? (
        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
              <XAxis 
                dataKey="name" 
                stroke="#9CA3AF"
                fontSize={12}
              />
              <YAxis 
                stroke="#9CA3AF"
                fontSize={12}
                label={{ value: 'Temperature (°C)', angle: -90, position: 'insideLeft' }}
              />
              <Tooltip content={<CustomTooltip />} />
              <Legend />
              <Line 
                type="monotone" 
                dataKey="average" 
                stroke="#3B82F6" 
                strokeWidth={3}
                dot={{ fill: '#3B82F6', strokeWidth: 2, r: 4 }}
                name="Average"
              />
              <Line 
                type="monotone" 
                dataKey="max" 
                stroke="#EF4444" 
                strokeWidth={2}
                dot={{ fill: '#EF4444', strokeWidth: 2, r: 3 }}
                name="Maximum"
              />
              <Line 
                type="monotone" 
                dataKey="min" 
                stroke="#10B981" 
                strokeWidth={2}
                dot={{ fill: '#10B981', strokeWidth: 2, r: 3 }}
                name="Minimum"
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="h-80 flex items-center justify-center">
          <div className="text-center">
            <div className="text-gray-400 mb-2">No temperature data available</div>
            <div className="text-sm text-gray-500">Waiting for sensor readings...</div>
          </div>
        </div>
      )}

      {/* Summary Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-6">
        {chartData.map((unit, index) => (
          <motion.div
            key={index}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.3, delay: index * 0.1 }}
            className="bg-white/5 rounded-lg p-4 border border-white/10"
          >
            <div className="text-sm text-gray-400 mb-1">{unit.name}</div>
            <div className="text-2xl font-bold text-white">{unit.average}°C</div>
            <div className="text-xs text-gray-500">
              Range: {unit.min}°C - {unit.max}°C
            </div>
          </motion.div>
        ))}
      </div>
    </motion.div>
  )
}
