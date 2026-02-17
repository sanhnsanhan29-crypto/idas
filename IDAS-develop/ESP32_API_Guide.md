# ESP32/Arduino API Integration Guide

## API Endpoint for Sending Sensor Data

**Endpoint:** `POST http://your-server-ip:5000/api/sensor-data`

## Data Format

### JSON Structure
```json
{
  "node": 0,
  "base": 1,
  "temperatures": ["25.5", "NAN", "30.2", "NAN", "28.1", "26.8"]
}
```

### Field Descriptions
- `node`: Node ID (usually 0 for single node)
- `base`: Base unit ID (1, 2, or 3)
- `temperatures`: Array of 6 temperature readings (can be numbers or "NAN")

## ESP32/Arduino Code Examples

### Example 1: Basic HTTP POST Request

```cpp
#include <WiFi.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>

const char* ssid = "YOUR_WIFI_SSID";
const char* password = "YOUR_WIFI_PASSWORD";
const char* serverURL = "http://YOUR_SERVER_IP:5000/api/sensor-data";

void setup() {
  Serial.begin(115200);
  
  // Connect to WiFi
  WiFi.begin(ssid, password);
  while (WiFi.status() != WL_CONNECTED) {
    delay(1000);
    Serial.println("Connecting to WiFi...");
  }
  Serial.println("WiFi connected!");
}

void loop() {
  if (WiFi.status() == WL_CONNECTED) {
    sendSensorData();
  }
  delay(5000); // Send data every 5 seconds
}

void sendSensorData() {
  HTTPClient http;
  http.begin(serverURL);
  http.addHeader("Content-Type", "application/json");
  
  // Create JSON payload
  DynamicJsonDocument doc(1024);
  doc["node"] = 0;
  doc["base"] = 1; // Change this to 1, 2, or 3 for different base units
  
  // Simulate 6 temperature readings
  JsonArray temps = doc.createNestedArray("temperatures");
  temps.add("25.5");
  temps.add("NAN");
  temps.add("30.2");
  temps.add("NAN");
  temps.add("28.1");
  temps.add("26.8");
  
  String jsonString;
  serializeJson(doc, jsonString);
  
  int httpResponseCode = http.POST(jsonString);
  
  if (httpResponseCode > 0) {
    String response = http.getString();
    Serial.println("HTTP Response Code: " + String(httpResponseCode));
    Serial.println("Response: " + response);
  } else {
    Serial.println("Error on HTTP request");
  }
  
  http.end();
}
```

### Example 2: With Real Temperature Sensors

```cpp
#include <WiFi.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>
#include <OneWire.h>
#include <DallasTemperature.h>

const char* ssid = "YOUR_WIFI_SSID";
const char* password = "YOUR_WIFI_PASSWORD";
const char* serverURL = "http://YOUR_SERVER_IP:5000/api/sensor-data";

// Temperature sensor setup
#define ONE_WIRE_BUS 2
OneWire oneWire(ONE_WIRE_BUS);
DallasTemperature sensors(&oneWire);

void setup() {
  Serial.begin(115200);
  
  // Initialize temperature sensors
  sensors.begin();
  
  // Connect to WiFi
  WiFi.begin(ssid, password);
  while (WiFi.status() != WL_CONNECTED) {
    delay(1000);
    Serial.println("Connecting to WiFi...");
  }
  Serial.println("WiFi connected!");
}

void loop() {
  if (WiFi.status() == WL_CONNECTED) {
    sendRealSensorData();
  }
  delay(10000); // Send data every 10 seconds
}

void sendRealSensorData() {
  // Request temperatures from all sensors
  sensors.requestTemperatures();
  
  HTTPClient http;
  http.begin(serverURL);
  http.addHeader("Content-Type", "application/json");
  
  // Create JSON payload
  DynamicJsonDocument doc(1024);
  doc["node"] = 0;
  doc["base"] = 1; // Change this for different base units
  
  JsonArray temps = doc.createNestedArray("temperatures");
  
  // Read 6 temperature sensors
  for (int i = 0; i < 6; i++) {
    float tempC = sensors.getTempCByIndex(i);
    if (tempC == DEVICE_DISCONNECTED_C) {
      temps.add("NAN");
    } else {
      temps.add(String(tempC, 2));
    }
  }
  
  String jsonString;
  serializeJson(doc, jsonString);
  
  Serial.println("Sending: " + jsonString);
  
  int httpResponseCode = http.POST(jsonString);
  
  if (httpResponseCode > 0) {
    String response = http.getString();
    Serial.println("HTTP Response Code: " + String(httpResponseCode));
    Serial.println("Response: " + response);
  } else {
    Serial.println("Error on HTTP request");
  }
  
  http.end();
}
```

### Example 3: With Modbus Integration (Based on Your Photo)

```cpp
#include <WiFi.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>
#include <SoftwareSerial.h>

const char* ssid = "YOUR_WIFI_SSID";
const char* password = "YOUR_WIFI_PASSWORD";
const char* serverURL = "http://YOUR_SERVER_IP:5000/api/sensor-data";

SoftwareSerial modbusSerial(16, 17); // RX, TX pins

void setup() {
  Serial.begin(115200);
  modbusSerial.begin(9600);
  
  // Connect to WiFi
  WiFi.begin(ssid, password);
  while (WiFi.status() != WL_CONNECTED) {
    delay(1000);
    Serial.println("Connecting to WiFi...");
  }
  Serial.println("WiFi connected!");
}

void loop() {
  if (WiFi.status() == WL_CONNECTED) {
    // Read Modbus data and send to server
    readModbusAndSend();
  }
  delay(5000);
}

void readModbusAndSend() {
  // Parse Modbus message (similar to your photo)
  String msg = readModbusMessage();
  
  if (msg.length() > 0) {
    // Parse temperatures from message
    String t1 = parseTemperature(msg, "TEMP1=");
    String t2 = parseTemperature(msg, "TEMP2=");
    String t3 = parseTemperature(msg, "TEMP3=");
    String t4 = parseTemperature(msg, "TEMP4=");
    String t5 = parseTemperature(msg, "TEMP5=");
    String t6 = parseTemperature(msg, "TEMP6=");
    
    // Send to server
    sendToServer(t1, t2, t3, t4, t5, t6);
  }
}

String readModbusMessage() {
  String message = "";
  while (modbusSerial.available()) {
    char c = modbusSerial.read();
    message += c;
  }
  return message;
}

String parseTemperature(String msg, String prefix) {
  int idx = msg.indexOf(prefix);
  if (idx != -1) {
    int start = idx + prefix.length();
    int end = msg.indexOf(" ", start);
    if (end == -1) end = msg.length();
    return msg.substring(start, end);
  }
  return "NAN";
}

void sendToServer(String t1, String t2, String t3, String t4, String t5, String t6) {
  HTTPClient http;
  http.begin(serverURL);
  http.addHeader("Content-Type", "application/json");
  
  DynamicJsonDocument doc(1024);
  doc["node"] = 0;
  doc["base"] = 1; // Change for different base units
  
  JsonArray temps = doc.createNestedArray("temperatures");
  temps.add(t1);
  temps.add(t2);
  temps.add(t3);
  temps.add(t4);
  temps.add(t5);
  temps.add(t6);
  
  String jsonString;
  serializeJson(doc, jsonString);
  
  Serial.println("Sending: " + jsonString);
  
  int httpResponseCode = http.POST(jsonString);
  
  if (httpResponseCode > 0) {
    String response = http.getString();
    Serial.println("HTTP Response Code: " + String(httpResponseCode));
    Serial.println("Response: " + response);
  } else {
    Serial.println("Error on HTTP request");
  }
  
  http.end();
}
```

## Required Libraries

Add these libraries to your Arduino IDE:

1. **WiFi** (built-in)
2. **HTTPClient** (built-in)
3. **ArduinoJson** (install from Library Manager)
4. **OneWire** (for DS18B20 sensors)
5. **DallasTemperature** (for DS18B20 sensors)

## Server Configuration

Make sure your server is running and accessible:

1. **Local Network**: Use your computer's IP address
   ```
   http://192.168.1.100:5000/api/sensor-data
   ```

2. **Public Server**: Use your public IP or domain
   ```
   http://your-domain.com:5000/api/sensor-data
   ```

## Testing the API

You can test the API using curl or Postman:

```bash
curl -X POST http://localhost:5000/api/sensor-data \
  -H "Content-Type: application/json" \
  -d '{
    "node": 0,
    "base": 1,
    "temperatures": ["25.5", "NAN", "30.2", "NAN", "28.1", "26.8"]
  }'
```

## Response Format

**Success Response:**
```json
{
  "success": true,
  "message": "Data received and broadcasted"
}
```

**Error Response:**
```json
{
  "error": "Internal server error"
}
```

## Troubleshooting

1. **Connection Issues**: Check WiFi connection and server IP
2. **JSON Errors**: Validate JSON format before sending
3. **Server Errors**: Check server logs for detailed error messages
4. **CORS Issues**: Ensure server allows requests from your ESP32

## Multiple Base Units

To send data for different base units, change the `base` field:

```cpp
doc["base"] = 1; // Base Unit 1
doc["base"] = 2; // Base Unit 2  
doc["base"] = 3; // Base Unit 3
```
