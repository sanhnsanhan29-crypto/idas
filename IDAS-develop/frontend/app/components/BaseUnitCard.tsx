'use client'

import { motion } from 'framer-motion'
import { Thermometer, Wifi, WifiOff, AlertTriangle, Clock } from 'lucide-react'

interface TemperatureReading {
  value: string | number
  isValid: boolean
  numericValue?: number | null
}

interface BaseUnit {
  id: number
  temperatures: (string | number | TemperatureReading)[]
  lastUpdate: string | null
  status: 'online' | 'offline' | 'warning'
}

interface BaseUnitCardProps {
  unit: BaseUnit
}

export default function BaseUnitCard({ unit }: BaseUnitCardProps) {
  const getStatusColor = (status: string) => {
    switch (status) {
      case 'online':
        return 'text-green-400 bg-green-500/20 border-green-500/50'
      case 'warning':
        return 'text-yellow-400 bg-yellow-500/20 border-yellow-500/50'
      default:
        return 'text-red-400 bg-red-500/20 border-red-500/50'
    }
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'online':
        return <Wifi className="w-4 h-4" />
      case 'warning':
        return <AlertTriangle className="w-4 h-4" />
      default:
        return <WifiOff className="w-4 h-4" />
    }
  }

  const formatTemperature = (temp: string | number | TemperatureReading) => {
    // Handle object format from backend
    if (typeof temp === 'object' && temp !== null && 'value' in temp) {
      const value = temp.value
      const valueStr = typeof value === 'string' ? value.toUpperCase() : String(value)
      if (['NAN', 'DISCONNECTED', 'NULL', 'UNDEFINED', ''].includes(valueStr) || value === null || value === undefined) {
        return 'N/A'
      }
      return `${value}°C`
    }
    
    // Handle string/number format
    const valueStr = typeof temp === 'string' ? temp.toUpperCase() : String(temp)
    if (['NAN', 'DISCONNECTED', 'NULL', 'UNDEFINED', ''].includes(valueStr) || temp === null || temp === undefined) {
      return 'N/A'
    }
    return `${temp}°C`
  }

  const getTemperatureColor = (temp: string | number | TemperatureReading) => {
    let value: string | number
    
    // Handle object format from backend
    if (typeof temp === 'object' && temp !== null && 'value' in temp) {
      value = temp.value
    } else {
      value = temp
    }
    
    const valueStr = typeof value === 'string' ? value.toUpperCase() : String(value)
    if (['NAN', 'DISCONNECTED', 'NULL', 'UNDEFINED', ''].includes(valueStr) || value === null || value === undefined) {
      return 'text-gray-400'
    }
    const numTemp = parseFloat(value.toString())
    if (isNaN(numTemp)) return 'text-gray-400'
    if (numTemp > 50) return 'text-red-400'
    if (numTemp < 0) return 'text-blue-400'
    return 'text-green-400'
  }

  return (
    <motion.div
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
      className="temperature-card"
    >
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center space-x-2">
          <Thermometer className="w-5 h-5 text-primary-400" />
          <h3 className="text-lg font-semibold">Base Unit {unit.id}</h3>
        </div>
        <div className={`flex items-center space-x-1 px-2 py-1 rounded-full border ${getStatusColor(unit.status)}`}>
          {getStatusIcon(unit.status)}
          <span className="text-xs font-medium capitalize">{unit.status}</span>
        </div>
      </div>

      {/* Temperature Grid */}
      <div className="grid grid-cols-2 gap-3 mb-4">
        {unit.temperatures.map((temp, index) => (
          <motion.div
            key={index}
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.3, delay: index * 0.05 }}
            className="bg-white/5 rounded-lg p-3 border border-white/10"
          >
            <div className="text-xs text-gray-400 mb-1">TEMP{index + 1}</div>
            <div className={`text-lg font-bold ${getTemperatureColor(temp)}`}>
              {formatTemperature(temp)}
            </div>
          </motion.div>
        ))}
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between text-sm text-gray-400">
        <div className="flex items-center space-x-1">
          <Clock className="w-3 h-3" />
          <span>
            {unit.lastUpdate 
              ? new Date(unit.lastUpdate).toLocaleTimeString()
              : 'Never'
            }
          </span>
        </div>
        <div className="text-xs">
          {unit.temperatures.filter(t => {
            if (typeof t === 'object' && t !== null && 'value' in t) {
              return t.value !== 'NAN' && t.isValid
            }
            return t !== 'NAN' && t !== null
          }).length}/6 sensors
        </div>
      </div>
    </motion.div>
  )
}
