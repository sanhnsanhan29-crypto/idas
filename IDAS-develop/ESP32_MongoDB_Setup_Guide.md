# ESP32 to MongoDB Integration Setup Guide

## Overview
This guide explains how to connect your ESP32 to MongoDB through your existing backend API, replacing the WiFi client-server approach with direct database storage.

## Prerequisites
- ESP32 with WiFi capability
- Backend server running (Node.js with MongoDB)
- MongoDB Atlas connection string

## Backend Setup

### 1. Environment Configuration
Create a `.env` file in your backend directory with your MongoDB connection string:

```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb+srv://sahilms750:000%4000@cluster0.eoimd6s.mongodb.net/idas?retryWrites=true&w=majority
```

### 2. Start Backend Server
```bash
cd backend
npm install
npm start
```

The backend will be available at `http://localhost:5000` and provides the `/api/sensor-data` endpoint.

## ESP32 Code Configuration

### 1. Required Libraries
Make sure you have these libraries installed in Arduino IDE:
- `WiFi` (built-in)
- `HTTPClient` (built-in)
- `ArduinoJson` (install from Library Manager)

### 2. Network Configuration
Update the `backendURL` in the ESP32 code:

```cpp
// For local development (ESP32 as AP, backend on computer)
const char* backendURL = "http://192.168.4.1:5000/api/sensor-data";

// For production (if backend is on public server)
const char* backendURL = "https://your-server.com/api/sensor-data";
```

### 3. WiFi Setup Options

#### Option A: ESP32 as Access Point (Current Setup)
- ESP32 creates WiFi network "ESP32_HUB"
- Backend server connects to this network
- Use IP: `192.168.4.1` (ESP32's AP IP)

#### Option B: ESP32 as Station (Recommended for Production)
```cpp
// Replace the WiFi.softAP() section with:
const char* ssid = "YOUR_WIFI_SSID";
const char* password = "YOUR_WIFI_PASSWORD";

void setup() {
  // ... other setup code ...
  
  // Connect to existing WiFi
  WiFi.begin(ssid, password);
  while (WiFi.status() != WL_CONNECTED) {
    delay(1000);
    Serial.println("Connecting to WiFi...");
  }
  Serial.println("WiFi connected!");
  Serial.print("IP address: ");
  Serial.println(WiFi.localIP());
  
  // Update backendURL to your backend server's IP
  // const char* backendURL = "http://YOUR_SERVER_IP:5000/api/sensor-data";
}
```

## Data Flow

### 1. ESP32 Data Generation
- ESP32 generates sensor data every 5 seconds
- Data includes: node ID, base unit ID, and 6 temperature readings
- Some readings may be "NAN" to simulate sensor failures

### 2. HTTP POST to Backend
```json
{
  "node": 0,
  "base": 1,
  "temperatures": [55, 60, 57.5, 62.0, 58.3, "NAN"]
}
```

### 3. Backend Processing
- Receives data via `/api/sensor-data` endpoint
- Validates and processes temperature readings
- Stores in MongoDB with timestamps
- Broadcasts to connected frontend clients via WebSocket

## Testing the Integration

### 1. Test Backend API
```bash
curl -X POST http://localhost:5000/api/sensor-data \
  -H "Content-Type: application/json" \
  -d '{"node":0,"base":1,"temperatures":[25.5,26.1,24.8,27.2,25.9,26.3]}'
```

### 2. Monitor ESP32 Serial Output
- Open Serial Monitor at 115200 baud
- Look for "📤 Sending data to backend" messages
- Check for "✅ Backend response" confirmations

### 3. Check MongoDB
- Connect to your MongoDB Atlas cluster
- Verify data is being stored in the `sensorreadings` collection
- Check the `baseunits` collection for updated base unit data

## Troubleshooting

### Common Issues

1. **HTTP Error -1**: Network connection issue
   - Check WiFi connection
   - Verify backend server is running
   - Confirm correct backendURL

2. **HTTP Error 404**: Endpoint not found
   - Verify backend server is running on correct port
   - Check the API endpoint URL

3. **HTTP Error 500**: Server error
   - Check backend logs for MongoDB connection issues
   - Verify environment variables are set correctly

### Debug Steps

1. **Enable detailed logging in backend**
   ```javascript
   // Add to server.js
   app.use((req, res, next) => {
     console.log(`${req.method} ${req.path}`, req.body);
     next();
   });
   ```

2. **Test with Postman or curl**
   ```bash
   curl -X POST http://localhost:5000/api/sensor-data \
     -H "Content-Type: application/json" \
     -d '{"node":0,"base":1,"temperatures":[25.5,26.1,24.8,27.2,25.9,26.3]}'
   ```

3. **Check ESP32 memory usage**
   - Monitor heap size: `Serial.println(ESP.getFreeHeap());`
   - Reduce JSON document size if needed

## Advanced Configuration

### Custom Data Sending Interval
```cpp
const unsigned long DATA_SEND_INTERVAL = 10000; // Send every 10 seconds
```

### Multiple ESP32 Nodes
```cpp
#define SLAVE_ID 1  // Change this for each ESP32
doc["node"] = SLAVE_ID; // Each ESP32 will have unique node ID
```

### Error Handling and Retry Logic
```cpp
void sendDataToBackend() {
  int retryCount = 0;
  int maxRetries = 3;
  
  while (retryCount < maxRetries) {
    // ... HTTP request code ...
    
    if (httpResponseCode > 0) {
      break; // Success, exit retry loop
    } else {
      retryCount++;
      delay(1000); // Wait before retry
    }
  }
}
```

## Production Deployment

### 1. Use HTTPS for Security
```cpp
const char* backendURL = "https://your-secure-server.com/api/sensor-data";
```

### 2. Add Authentication
```cpp
http.addHeader("Authorization", "Bearer YOUR_API_TOKEN");
```

### 3. Implement Data Validation
- Add checks for temperature ranges
- Validate JSON payload size
- Handle network timeouts gracefully

## Monitoring and Maintenance

### 1. Log Data Transmission
- Monitor successful/failed transmissions
- Track data volume and frequency
- Set up alerts for connection failures

### 2. Database Maintenance
- Regular cleanup of old sensor readings
- Monitor database size and performance
- Set up database backups

This setup provides a robust system for collecting sensor data from ESP32 devices and storing it in MongoDB with real-time frontend updates.
