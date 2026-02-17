'use client'

import { useEffect, useState, useRef } from 'react'
import { motion } from 'framer-motion'
import { Activity, TrendingUp, TrendingDown, Clock } from 'lucide-react'

interface SensorData {
  timestamp: number
  value: number
  sensorId: number
}

interface RealtimeGraphProps {
  sensorData: SensorData[]
  sensorId: number
  title: string
  color: string
  unit: string
}

export default function RealtimeGraph({ 
  sensorData, 
  sensorId, 
  title, 
  color, 
  unit 
}: RealtimeGraphProps) {
  const [currentValue, setCurrentValue] = useState<number>(0)
  const [trend, setTrend] = useState<'up' | 'down' | 'stable'>('stable')
  const [maxDataPoints] = useState(50) // Show last 50 data points
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const animationRef = useRef<number>()

  // Filter data for this specific sensor
  const filteredData = sensorData
    .filter(data => data.sensorId === sensorId)
    .slice(-maxDataPoints)

  // Calculate trend
  useEffect(() => {
    if (filteredData.length >= 2) {
      const recent = filteredData.slice(-5)
      const older = filteredData.slice(-10, -5)
      
      if (recent.length > 0 && older.length > 0) {
        const recentAvg = recent.reduce((sum, d) => sum + d.value, 0) / recent.length
        const olderAvg = older.reduce((sum, d) => sum + d.value, 0) / older.length
        
        if (recentAvg > olderAvg + 0.5) setTrend('up')
        else if (recentAvg < olderAvg - 0.5) setTrend('down')
        else setTrend('stable')
      }
    }
  }, [filteredData])

  // Update current value
  useEffect(() => {
    if (filteredData.length > 0) {
      setCurrentValue(filteredData[filteredData.length - 1].value)
    }
  }, [filteredData])

  // Draw ECG-like graph
  const drawGraph = () => {
    const canvas = canvasRef.current
    if (!canvas || filteredData.length === 0) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const { width, height } = canvas
    ctx.clearRect(0, 0, width, height)

    // Set up grid
    ctx.strokeStyle = '#374151'
    ctx.lineWidth = 1
    ctx.setLineDash([5, 5])
    
    // Draw horizontal grid lines
    for (let i = 0; i <= 4; i++) {
      const y = (height / 4) * i
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.lineTo(width, y)
      ctx.stroke()
    }

    // Draw vertical grid lines
    for (let i = 0; i <= 8; i++) {
      const x = (width / 8) * i
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x, height)
      ctx.stroke()
    }

    ctx.setLineDash([])

    if (filteredData.length < 2) return

    // Calculate min/max for scaling
    const values = filteredData.map(d => d.value)
    const minValue = Math.min(...values)
    const maxValue = Math.max(...values)
    const range = maxValue - minValue || 1

    // Draw ECG-like line
    ctx.strokeStyle = color
    ctx.lineWidth = 2
    ctx.beginPath()

    filteredData.forEach((data, index) => {
      const x = (width / (maxDataPoints - 1)) * index
      const normalizedValue = (data.value - minValue) / range
      const y = height - (normalizedValue * height)

      if (index === 0) {
        ctx.moveTo(x, y)
      } else {
        // Create ECG-like spikes
        const prevData = filteredData[index - 1]
        const prevX = (width / (maxDataPoints - 1)) * (index - 1)
        const prevNormalizedValue = (prevData.value - minValue) / range
        const prevY = height - (prevNormalizedValue * height)

        // Add small spikes for ECG effect
        const midX = (x + prevX) / 2
        const midY = (y + prevY) / 2
        const spikeHeight = Math.random() * 10 - 5 // Random small spikes

        ctx.lineTo(midX, midY + spikeHeight)
        ctx.lineTo(x, y)
      }
    })

    ctx.stroke()

    // Draw current value indicator
    if (filteredData.length > 0) {
      const lastData = filteredData[filteredData.length - 1]
      const x = width - 20
      const normalizedValue = (lastData.value - minValue) / range
      const y = height - (normalizedValue * height)

      ctx.fillStyle = color
      ctx.beginPath()
      ctx.arc(x, y, 4, 0, 2 * Math.PI)
      ctx.fill()

      // Draw pulsing effect
      ctx.strokeStyle = color
      ctx.lineWidth = 2
      ctx.globalAlpha = 0.3
      ctx.beginPath()
      ctx.arc(x, y, 8, 0, 2 * Math.PI)
      ctx.stroke()
      ctx.globalAlpha = 1
    }
  }

  // Animation loop
  useEffect(() => {
    const animate = () => {
      drawGraph()
      animationRef.current = requestAnimationFrame(animate)
    }
    animate()

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current)
      }
    }
  }, [filteredData, color])

  // Resize canvas
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const resizeCanvas = () => {
      const rect = canvas.getBoundingClientRect()
      canvas.width = rect.width * window.devicePixelRatio
      canvas.height = rect.height * window.devicePixelRatio
      canvas.style.width = rect.width + 'px'
      canvas.style.height = rect.height + 'px'
      
      const ctx = canvas.getContext('2d')
      if (ctx) {
        ctx.scale(window.devicePixelRatio, window.devicePixelRatio)
      }
    }

    resizeCanvas()
    window.addEventListener('resize', resizeCanvas)
    return () => window.removeEventListener('resize', resizeCanvas)
  }, [])

  // Show placeholder if no data
  if (filteredData.length === 0) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.3 }}
        className="glass-effect rounded-xl p-4 border border-white/10"
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-3">
            <div className="p-2 rounded-lg" style={{ backgroundColor: `${color}20` }}>
              <Activity className="w-4 h-4" style={{ color }} />
            </div>
            <div>
              <h4 className="font-semibold text-white">{title}</h4>
              <p className="text-xs text-gray-400">Sensor {sensorId}</p>
            </div>
          </div>
        </div>

        <div className="mb-3">
          <div className="flex items-baseline space-x-2">
            <span className="text-2xl font-bold text-gray-500">--</span>
            <span className="text-sm text-gray-400">{unit}</span>
          </div>
          <div className="text-xs text-gray-500">No data</div>
        </div>

        <div className="relative">
          <div className="w-full h-32 bg-black/20 rounded-lg flex items-center justify-center">
            <div className="text-center text-gray-500">
              <Activity className="w-8 h-8 mx-auto mb-2 opacity-50" />
              <div className="text-xs">Waiting for data...</div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 mt-3 text-xs">
          <div className="text-center">
            <div className="text-gray-400">Min</div>
            <div className="font-semibold text-gray-500">--</div>
          </div>
          <div className="text-center">
            <div className="text-gray-400">Max</div>
            <div className="font-semibold text-gray-500">--</div>
          </div>
          <div className="text-center">
            <div className="text-gray-400">Avg</div>
            <div className="font-semibold text-gray-500">--</div>
          </div>
        </div>
      </motion.div>
    )
  }

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.3 }}
      className="glass-effect rounded-xl p-4 border border-white/10"
    >
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center space-x-3">
          <div className="p-2 rounded-lg" style={{ backgroundColor: `${color}20` }}>
            <Activity className="w-4 h-4" style={{ color }} />
          </div>
          <div>
            <h4 className="font-semibold text-white">{title}</h4>
            <p className="text-xs text-gray-400">Sensor {sensorId}</p>
          </div>
        </div>
        
        <div className="flex items-center space-x-2">
          {trend === 'up' && <TrendingUp className="w-4 h-4 text-green-400" />}
          {trend === 'down' && <TrendingDown className="w-4 h-4 text-red-400" />}
          {trend === 'stable' && <Clock className="w-4 h-4 text-blue-400" />}
        </div>
      </div>

      <div className="mb-3">
        <div className="flex items-baseline space-x-2">
          <span className="text-2xl font-bold text-white">
            {currentValue.toFixed(1)}
          </span>
          <span className="text-sm text-gray-400">{unit}</span>
        </div>
        <div className="text-xs text-gray-500">
          {filteredData.length} readings
        </div>
      </div>

      <div className="relative">
        <canvas
          ref={canvasRef}
          className="w-full h-32 bg-black/20 rounded-lg"
          style={{ background: 'linear-gradient(135deg, rgba(0,0,0,0.1) 0%, rgba(0,0,0,0.2) 100%)' }}
        />
        
        {/* Real-time indicator */}
        <div className="absolute top-2 right-2">
          <div className="flex items-center space-x-1">
            <div 
              className="w-2 h-2 rounded-full animate-pulse"
              style={{ backgroundColor: color }}
            />
            <span className="text-xs text-gray-400">LIVE</span>
          </div>
        </div>
      </div>

      {/* Mini stats */}
      <div className="grid grid-cols-3 gap-2 mt-3 text-xs">
        <div className="text-center">
          <div className="text-gray-400">Min</div>
          <div className="font-semibold text-white">
            {filteredData.length > 0 ? Math.min(...filteredData.map(d => d.value)).toFixed(1) : '0'}
          </div>
        </div>
        <div className="text-center">
          <div className="text-gray-400">Max</div>
          <div className="font-semibold text-white">
            {filteredData.length > 0 ? Math.max(...filteredData.map(d => d.value)).toFixed(1) : '0'}
          </div>
        </div>
        <div className="text-center">
          <div className="text-gray-400">Avg</div>
          <div className="font-semibold text-white">
            {filteredData.length > 0 ? (filteredData.reduce((sum, d) => sum + d.value, 0) / filteredData.length).toFixed(1) : '0'}
          </div>
        </div>
      </div>
    </motion.div>
  )
}
