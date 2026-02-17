const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const cors = require('cors');
const connectDB = require('./config/database');
const BaseUnit = require('./models/BaseUnit');
const SensorReading = require('./models/SensorReading');
require('dotenv').config();

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: "http://localhost:3000",
    methods: ["GET", "POST"]
  }
});

const PORT = process.env.PORT || 5000;

// Connect to MongoDB
connectDB();

// Middleware
app.use(cors());
app.use(express.json());

// Initialize base units in MongoDB
const initializeBaseUnits = async () => {
  try {
    const baseUnits = await BaseUnit.find();
    if (baseUnits.length === 0) {
      // Create initial base units
      const initialUnits = [
        { id: 1, temperatures: Array(6).fill({ value: 'NAN', isValid: false }) },
        { id: 2, temperatures: Array(6).fill({ value: 'NAN', isValid: false }) },
        { id: 3, temperatures: Array(6).fill({ value: 'NAN', isValid: false }) }
      ];
      
      await BaseUnit.insertMany(initialUnits);
      console.log('Initial base units created');
    }
  } catch (error) {
    console.error('Error initializing base units:', error);
  }
};

// Simulate sensor data (for testing)
const simulateSensorData = async () => {
  try {
    const baseUnitId = Math.floor(Math.random() * 3) + 1;
    const temperatures = Array(6).fill(null).map(() => {
      // Simulate NAN values and real temperatures
      if (Math.random() < 0.3) {
        return 'NAN';
      }
      return (Math.random() * 100 - 50).toFixed(2);
    });

    const sensorData = {
      node: 0,
      base: baseUnitId,
      temperatures: temperatures,
      timestamp: new Date().toISOString()
    };

    // Save to database
    await processSensorData(sensorData);

    console.log(`Node 0: BASE=${baseUnitId} TEMP1=${temperatures[0]} TEMP2=${temperatures[1]} TEMP3=${temperatures[2]} TEMP4=${temperatures[3]} TEMP5=${temperatures[4]} TEMP6=${temperatures[5]}`);
  } catch (error) {
    console.error('Error in simulation:', error);
  }
};

// Process sensor data and save to database
const processSensorData = async (sensorData) => {
  try {
    // Process temperatures and calculate average
    const processedTemps = sensorData.temperatures.map(temp => {
      const tempStr = temp.toString().toUpperCase();
      const isValid = !['NAN', 'DISCONNECTED', 'NULL', 'UNDEFINED', ''].includes(tempStr) && 
                      temp !== null && temp !== undefined &&
                      !isNaN(parseFloat(temp));
      
      return {
        value: temp.toString(),
        isValid: isValid,
        numericValue: isValid ? parseFloat(temp) : null
      };
    });
    
    // Calculate average temperature from valid readings
    const validTemps = processedTemps.filter(t => t.isValid && t.numericValue !== null && !isNaN(t.numericValue));
    let averageTemp = null;
    
    if (validTemps.length > 0) {
      const sum = validTemps.reduce((acc, t) => acc + t.numericValue, 0);
      const avg = sum / validTemps.length;
      // Ensure we never store NaN
      averageTemp = isNaN(avg) ? null : avg;
    }
    
    // Save sensor reading
    const sensorReading = new SensorReading({
      node: sensorData.node,
      base: sensorData.base,
      temperatures: processedTemps,
      averageTemperature: averageTemp,
      validReadingCount: validTemps.length,
      timestamp: new Date(sensorData.timestamp)
    });
    
    await sensorReading.save();

    // Update base unit
    const baseUnit = await BaseUnit.findOne({ id: sensorData.base });
    if (baseUnit) {
      await baseUnit.updateTemperatures(sensorData.temperatures);
      
      // Broadcast to all connected clients
      io.emit('sensorData', sensorData);
      io.emit('baseUnitUpdate', baseUnit.toJSON());
    }
  } catch (error) {
    console.error('Error processing sensor data:', error);
  }
};

// Socket.io connection handling
io.on('connection', async (socket) => {
  console.log('Client connected:', socket.id);

  try {
    // Send current base unit data to newly connected client
    const baseUnits = await BaseUnit.find().sort({ id: 1 });
    socket.emit('initialData', baseUnits);
  } catch (error) {
    console.error('Error sending initial data:', error);
  }

  socket.on('disconnect', () => {
    console.log('Client disconnected:', socket.id);
  });
});

// API Routes
app.get('/api/baseunits', async (req, res) => {
  try {
    const baseUnits = await BaseUnit.find().sort({ id: 1 });
    res.json(baseUnits);
  } catch (error) {
    console.error('Error fetching base units:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/api/baseunits/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const baseUnit = await BaseUnit.findOne({ id });
    if (baseUnit) {
      res.json(baseUnit);
    } else {
      res.status(404).json({ error: 'Base unit not found' });
    }
  } catch (error) {
    console.error('Error fetching base unit:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Endpoint to receive sensor data from external devices
app.post('/api/sensor-data', async (req, res) => {
  try {
    const { node, base, temperatures } = req.body;
    
    const sensorData = {
      node: node || 0,
      base: base,
      temperatures: temperatures,
      timestamp: new Date().toISOString()
    };

    await processSensorData(sensorData);
    
    console.log(`Received sensor data: BASE=${base}`, temperatures);
    res.json({ success: true, message: 'Data received and broadcasted' });
  } catch (error) {
    console.error('Error processing sensor data:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Additional API endpoints for data history
app.get('/api/sensor-readings/:baseId', async (req, res) => {
  try {
    const baseId = parseInt(req.params.baseId);
    const limit = parseInt(req.query.limit) || 100;
    const readings = await SensorReading.getRecentReadings(baseId, limit);
    res.json(readings);
  } catch (error) {
    console.error('Error fetching sensor readings:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/api/sensor-readings/:baseId/hourly', async (req, res) => {
  try {
    const baseId = parseInt(req.params.baseId);
    const hours = parseInt(req.query.hours) || 24;
    const hourlyData = await SensorReading.getHourlyAverages(baseId, hours);
    res.json(hourlyData);
  } catch (error) {
    console.error('Error fetching hourly data:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Start simulation (comment out for production)
// setInterval(simulateSensorData, 5000); // Send data every 5 seconds

server.listen(PORT, async () => {
  console.log(`IDAS Backend Server running on port ${PORT}`);
  console.log(`WebSocket server ready for connections`);
  
  // Initialize base units
  await initializeBaseUnits();
});
