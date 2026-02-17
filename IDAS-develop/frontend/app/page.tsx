'use client'

import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Thermometer, Activity, Wifi, WifiOff, AlertTriangle, RefreshCw } from 'lucide-react'
import BaseUnitCard from './components/BaseUnitCard'
import TemperatureChart from './components/TemperatureChart'
import RealtimeGraph from './components/RealtimeGraph'
import SystemMetrics from './components/SystemMetrics'
import Header from './components/Header'
import { useSocket } from './hooks/useSocket'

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

interface SensorData {
  timestamp: number
  value: number
  sensorId: number
}

export default function Dashboard() {
  const [baseUnits, setBaseUnits] = useState<BaseUnit[]>([])
  const [isConnected, setIsConnected] = useState(false)
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null)
  const [sensorData, setSensorData] = useState<SensorData[]>([])
  const [isGeneratingTestData, setIsGeneratingTestData] = useState(false)
  
  const socket = useSocket('http://localhost:5000')

  // Function to generate test data
  const generateTestData = () => {
    setIsGeneratingTestData(true)
    const testData: SensorData[] = []
    const now = Date.now()
    
    for (let i = 0; i < 50; i++) {
      for (let sensorId = 0; sensorId < 6; sensorId++) {
        testData.push({
          timestamp: now - (50 - i) * 2000, // 2 seconds apart
          value: 25 + Math.sin(i * 0.1) * 8 + sensorId * 1.5 + Math.random() * 3,
          sensorId: sensorId
        })
      }
    }
    
    setSensorData(testData)
    setLastUpdate(new Date())
    setTimeout(() => setIsGeneratingTestData(false), 1000)
  }

  useEffect(() => {
    if (socket) {
      socket.on('connect', () => {
        console.log('Connected to server')
        setIsConnected(true)
      })

      socket.on('disconnect', () => {
        console.log('Disconnected from server')
        setIsConnected(false)
      })

      socket.on('initialData', (data: BaseUnit[]) => {
        setBaseUnits(data)
      })

      socket.on('baseUnitUpdate', (data: BaseUnit) => {
        setBaseUnits(prev => 
          prev.map(unit => unit.id === data.id ? data : unit)
        )
        setLastUpdate(new Date())
      })

      socket.on('sensorData', (data: any) => {
        console.log('Received sensor data:', data)
        
        // Process sensor data for real-time graphs
        if (data.temperatures && Array.isArray(data.temperatures)) {
          const newSensorData: SensorData[] = data.temperatures.map((temp: any, index: number) => {
            const numericValue = typeof temp === 'number' ? temp : parseFloat(temp.toString())
            return {
              timestamp: Date.now(),
              value: isNaN(numericValue) ? 0 : numericValue,
              sensorId: index
            }
          }).filter((sensor: SensorData) => sensor.value > 0)
          
          setSensorData(prev => [...prev, ...newSensorData].slice(-1000)) // Keep last 1000 readings
        }
        
        setLastUpdate(new Date())
      })

      return () => {
        socket.disconnect()
      }
    }
  }, [socket])

  const getOverallStatus = () => {
    if (baseUnits.length === 0) return 'offline'
    const onlineUnits = baseUnits.filter(unit => unit.status === 'online').length
    if (onlineUnits === baseUnits.length) return 'online'
    if (onlineUnits > 0) return 'warning'
    return 'offline'
  }

  const overallStatus = getOverallStatus()

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-slate-900">
      <Header isConnected={isConnected} lastUpdate={lastUpdate} />
      
      <main className="container mx-auto px-4 py-8">
        {/* Status Overview */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="mb-8"
        >
          <div className="glass-effect rounded-2xl p-6 mb-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-4">
                <div className={`p-3 rounded-full ${
                  overallStatus === 'online' ? 'bg-green-500/20 text-green-400' :
                  overallStatus === 'warning' ? 'bg-yellow-500/20 text-yellow-400' :
                  'bg-red-500/20 text-red-400'
                }`}>
                  {overallStatus === 'online' ? <Wifi className="w-6 h-6" /> :
                   overallStatus === 'warning' ? <AlertTriangle className="w-6 h-6" /> :
                   <WifiOff className="w-6 h-6" />}
                </div>
                <div>
                  <h2 className="text-2xl font-bold">System Status</h2>
                  <p className="text-gray-300 capitalize">
                    {overallStatus === 'online' ? 'All systems operational' :
                     overallStatus === 'warning' ? 'Partial connectivity' :
                     'System offline'}
                  </p>
                </div>
              </div>
              <div className="text-right">
                <div className="text-sm text-gray-400">Base Units</div>
                <div className="text-3xl font-bold">
                  {baseUnits.filter(unit => unit.status === 'online').length} / {baseUnits.length}
                </div>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Base Units Grid */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.5, delay: 0.2 }}
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8"
        >
          {baseUnits.map((unit, index) => (
            <motion.div
              key={unit.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: index * 0.1 }}
            >
              <BaseUnitCard unit={unit} />
            </motion.div>
          ))}
        </motion.div>

        {/* System Metrics */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.4 }}
          className="mb-8"
        >
          <SystemMetrics sensorData={sensorData} baseUnits={baseUnits} />
        </motion.div>

        {/* Real-time ECG-like Graphs */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.5 }}
          className="mb-8"
        >
          <div className="glass-effect rounded-2xl p-6">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center space-x-3">
                <div className="p-2 bg-primary-600 rounded-lg">
                  <Activity className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-white">Real-time Sensor Monitoring</h3>
                  <p className="text-sm text-gray-300">ECG-like graphs showing live sensor readings</p>
                </div>
              </div>
              
              {/* Debug Info & Controls */}
              <div className="flex items-center space-x-4">
                <div className="text-right">
                  <div className="text-xs text-gray-400">
                    Data Points: {sensorData.length}
                  </div>
                  <div className="text-xs text-gray-400">
                    Last Update: {lastUpdate ? lastUpdate.toLocaleTimeString() : 'Never'}
                  </div>
                  <div className={`text-xs ${isConnected ? 'text-green-400' : 'text-red-400'}`}>
                    {isConnected ? 'Connected' : 'Disconnected'}
                  </div>
                </div>
                
                <button
                  onClick={generateTestData}
                  disabled={isGeneratingTestData}
                  className="flex items-center space-x-2 px-3 py-2 bg-blue-600/20 hover:bg-blue-600/30 
                           border border-blue-500/50 rounded-lg transition-all duration-200
                           disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <RefreshCw className={`w-4 h-4 ${isGeneratingTestData ? 'animate-spin' : ''}`} />
                  <span className="text-xs">Test Data</span>
                </button>
              </div>
            </div>
            
            {sensorData.length === 0 ? (
              <div className="text-center py-12">
                <div className="text-gray-400 mb-4">
                  <Activity className="w-12 h-12 mx-auto mb-2 opacity-50" />
                  <p className="text-lg">No sensor data received yet</p>
                  <p className="text-sm">Waiting for ESP32 to send data...</p>
                </div>
                <div className="text-xs text-gray-500">
                  Make sure your ESP32 is running and connected to the backend
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {[0, 1, 2, 3, 4, 5].map((sensorId) => (
                  <RealtimeGraph
                    key={sensorId}
                    sensorData={sensorData}
                    sensorId={sensorId}
                    title={`Temperature Sensor ${sensorId + 1}`}
                    color={[
                      '#3B82F6', '#EF4444', '#10B981', 
                      '#F59E0B', '#8B5CF6', '#EC4899'
                    ][sensorId]}
                    unit="°C"
                  />
                ))}
              </div>
            )}
          </div>
        </motion.div>

        {/* Temperature Chart */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.6 }}
        >
          <TemperatureChart baseUnits={baseUnits} />
        </motion.div>
      </main>
    </div>
  )
}
