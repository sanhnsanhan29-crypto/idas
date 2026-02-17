'use client'

import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { 
  Clock, 
  Zap, 
  TrendingUp, 
  AlertTriangle, 
  CheckCircle, 
  XCircle,
  Activity,
  Timer
} from 'lucide-react'

interface SensorData {
  timestamp: number
  value: number
  sensorId: number
}

interface SystemMetricsProps {
  sensorData: SensorData[]
  baseUnits: any[]
}

interface MetricCardProps {
  title: string
  value: string | number
  subtitle?: string
  icon: React.ReactNode
  color: string
  trend?: 'up' | 'down' | 'stable'
  trendValue?: string
}

function MetricCard({ title, value, subtitle, icon, color, trend, trendValue }: MetricCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="glass-effect rounded-xl p-4 border border-white/10"
    >
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center space-x-3">
          <div className="p-2 rounded-lg" style={{ backgroundColor: `${color}20` }}>
            <div style={{ color }}>{icon}</div>
          </div>
          <div>
            <h4 className="font-semibold text-white">{title}</h4>
            {subtitle && <p className="text-xs text-gray-400">{subtitle}</p>}
          </div>
        </div>
        
        {trend && trendValue && (
          <div className={`flex items-center space-x-1 text-xs ${
            trend === 'up' ? 'text-green-400' : 
            trend === 'down' ? 'text-red-400' : 
            'text-blue-400'
          }`}>
            <TrendingUp className={`w-3 h-3 ${trend === 'down' ? 'rotate-180' : ''}`} />
            <span>{trendValue}</span>
          </div>
        )}
      </div>

      <div className="text-2xl font-bold text-white mb-1">
        {value}
      </div>
      
      <div className="w-full bg-gray-700/30 rounded-full h-1">
        <div 
          className="h-1 rounded-full transition-all duration-500"
          style={{ 
            backgroundColor: color,
            width: typeof value === 'number' ? `${Math.min(value, 100)}%` : '100%'
          }}
        />
      </div>
    </motion.div>
  )
}

export default function SystemMetrics({ sensorData, baseUnits }: SystemMetricsProps) {
  const [metrics, setMetrics] = useState({
    uptime: 0,
    downtime: 0,
    efficiency: 0,
    totalWorkingTime: 0,
    averageTemperature: 0,
    systemHealth: 0,
    dataPoints: 0,
    lastUpdate: new Date()
  })

  const [uptimeHistory, setUptimeHistory] = useState<number[]>([])
  const [downtimeHistory, setDowntimeHistory] = useState<number[]>([])

  useEffect(() => {
    if (sensorData.length === 0) return

    // Calculate uptime and downtime based on sensor data availability
    const now = Date.now()
    const timeWindow = 24 * 60 * 60 * 1000 // 24 hours
    const recentData = sensorData.filter(data => now - data.timestamp < timeWindow)
    
    // Group data by time intervals (every 5 minutes)
    const intervalMs = 5 * 60 * 1000 // 5 minutes
    const intervals: { [key: number]: boolean } = {}
    
    for (let i = 0; i < timeWindow; i += intervalMs) {
      const intervalStart = now - timeWindow + i
      const intervalEnd = intervalStart + intervalMs
      
      const hasData = recentData.some(data => 
        data.timestamp >= intervalStart && data.timestamp < intervalEnd
      )
      
      intervals[i] = hasData
    }

    const totalIntervals = Object.keys(intervals).length
    const uptimeIntervals = Object.values(intervals).filter(Boolean).length
    const downtimeIntervals = totalIntervals - uptimeIntervals

    const uptimePercentage = (uptimeIntervals / totalIntervals) * 100
    const downtimePercentage = (downtimeIntervals / totalIntervals) * 100
    const efficiency = uptimePercentage

    // Calculate average temperature
    const validTemps = recentData
      .filter(data => !isNaN(data.value) && data.value > 0)
      .map(data => data.value)
    
    const avgTemp = validTemps.length > 0 
      ? validTemps.reduce((sum, temp) => sum + temp, 0) / validTemps.length 
      : 0

    // Calculate system health based on data consistency
    const healthScore = Math.min(100, (validTemps.length / recentData.length) * 100)

    // Calculate total working time (hours)
    const totalWorkingTime = (uptimeIntervals * intervalMs) / (1000 * 60 * 60)

    // Update history for trends
    setUptimeHistory(prev => [...prev.slice(-11), uptimePercentage].slice(-12))
    setDowntimeHistory(prev => [...prev.slice(-11), downtimePercentage].slice(-12))

    setMetrics({
      uptime: uptimePercentage,
      downtime: downtimePercentage,
      efficiency: efficiency,
      totalWorkingTime: totalWorkingTime,
      averageTemperature: avgTemp,
      systemHealth: healthScore,
      dataPoints: recentData.length,
      lastUpdate: new Date()
    })
  }, [sensorData])

  // Calculate trends
  const getTrend = (history: number[]): { trend: 'up' | 'down' | 'stable', value: string } => {
    if (history.length < 2) return { trend: 'stable', value: '0%' }
    
    const recent = history.slice(-3).reduce((sum, val) => sum + val, 0) / 3
    const older = history.slice(-6, -3).reduce((sum, val) => sum + val, 0) / 3
    
    const change = recent - older
    const trend = change > 1 ? 'up' : change < -1 ? 'down' : 'stable'
    const value = `${Math.abs(change).toFixed(1)}%`
    
    return { trend, value }
  }

  const uptimeTrend = getTrend(uptimeHistory)
  const downtimeTrend = getTrend(downtimeHistory)

  return (
    <div className="space-y-6">
      {/* Main Metrics Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="System Uptime"
          value={`${metrics.uptime.toFixed(1)}%`}
          subtitle="Last 24 hours"
          icon={<CheckCircle className="w-5 h-5" />}
          color="#10B981"
          trend={uptimeTrend.trend}
          trendValue={uptimeTrend.value}
        />
        
        <MetricCard
          title="Downtime"
          value={`${metrics.downtime.toFixed(1)}%`}
          subtitle="Last 24 hours"
          icon={<XCircle className="w-5 h-5" />}
          color="#EF4444"
          trend={downtimeTrend.trend}
          trendValue={downtimeTrend.value}
        />
        
        <MetricCard
          title="Efficiency"
          value={`${metrics.efficiency.toFixed(1)}%`}
          subtitle="Overall performance"
          icon={<Zap className="w-5 h-5" />}
          color="#3B82F6"
        />
        
        <MetricCard
          title="Working Time"
          value={`${metrics.totalWorkingTime.toFixed(1)}h`}
          subtitle="Total active hours"
          icon={<Timer className="w-5 h-5" />}
          color="#8B5CF6"
        />
      </div>

      {/* Secondary Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <MetricCard
          title="Avg Temperature"
          value={`${metrics.averageTemperature.toFixed(1)}°C`}
          subtitle="All sensors"
          icon={<Activity className="w-5 h-5" />}
          color="#F59E0B"
        />
        
        <MetricCard
          title="System Health"
          value={`${metrics.systemHealth.toFixed(1)}%`}
          subtitle="Data consistency"
          icon={<AlertTriangle className="w-5 h-5" />}
          color={metrics.systemHealth > 80 ? "#10B981" : metrics.systemHealth > 60 ? "#F59E0B" : "#EF4444"}
        />
        
        <MetricCard
          title="Data Points"
          value={metrics.dataPoints.toLocaleString()}
          subtitle="Last 24 hours"
          icon={<Clock className="w-5 h-5" />}
          color="#6B7280"
        />
      </div>

      {/* Status Summary */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.2 }}
        className="glass-effect rounded-xl p-6 border border-white/10"
      >
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-white">System Status Summary</h3>
          <div className="text-sm text-gray-400">
            Last updated: {metrics.lastUpdate.toLocaleTimeString()}
          </div>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <h4 className="text-sm font-semibold text-gray-300 mb-2">Performance Indicators</h4>
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-400">Uptime</span>
                <div className="flex items-center space-x-2">
                  <div className="w-20 bg-gray-700/30 rounded-full h-2">
                    <div 
                      className="h-2 bg-green-500 rounded-full transition-all duration-500"
                      style={{ width: `${metrics.uptime}%` }}
                    />
                  </div>
                  <span className="text-sm text-white w-12 text-right">
                    {metrics.uptime.toFixed(1)}%
                  </span>
                </div>
              </div>
              
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-400">Efficiency</span>
                <div className="flex items-center space-x-2">
                  <div className="w-20 bg-gray-700/30 rounded-full h-2">
                    <div 
                      className="h-2 bg-blue-500 rounded-full transition-all duration-500"
                      style={{ width: `${metrics.efficiency}%` }}
                    />
                  </div>
                  <span className="text-sm text-white w-12 text-right">
                    {metrics.efficiency.toFixed(1)}%
                  </span>
                </div>
              </div>
            </div>
          </div>
          
          <div>
            <h4 className="text-sm font-semibold text-gray-300 mb-2">System Health</h4>
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-400">Data Quality</span>
                <div className="flex items-center space-x-2">
                  <div className="w-20 bg-gray-700/30 rounded-full h-2">
                    <div 
                      className="h-2 rounded-full transition-all duration-500"
                      style={{ 
                        width: `${metrics.systemHealth}%`,
                        backgroundColor: metrics.systemHealth > 80 ? "#10B981" : 
                                       metrics.systemHealth > 60 ? "#F59E0B" : "#EF4444"
                      }}
                    />
                  </div>
                  <span className="text-sm text-white w-12 text-right">
                    {metrics.systemHealth.toFixed(1)}%
                  </span>
                </div>
              </div>
              
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-400">Active Sensors</span>
                <span className="text-sm text-white">
                  {baseUnits.filter(unit => unit.status === 'online').length} / {baseUnits.length}
                </span>
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  )
}
