#include <WiFi.h>
#include <HardwareSerial.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>

// ===== Wi-Fi Config =====
const char* ssid = "ESP32_HUB";
const char* password = "12345678";
WiFiServer server(5000);
WiFiClient clients[5];

// ===== Backend API Config =====
const char* backendURL = "http://192.168.29.55:5000/api/sensor-data"; // Change this to your backend server IP
// Alternative: Use your public server URL if available
// const char* backendURL = "https://your-server.com/api/sensor-data";

// ===== RS485 Config =====
#define RS485_TX 17
#define RS485_RX 16
#define RS485_DE 4
HardwareSerial RS485Serial(2);

// Slave ID (unique per ESP32)
#define SLAVE_ID 1  

// Example holding registers
uint16_t holdingRegs[2] = {55, 60};

// Data sending configuration
unsigned long lastDataSend = 0;
const unsigned long DATA_SEND_INTERVAL = 5000; // Send data every 5 seconds

void setup() {
  Serial.begin(115200);

  // Wi-Fi AP
  WiFi.softAP(ssid, password);
  Serial.println("📡 ESP32 AP started!");
  Serial.print("AP IP: ");
  Serial.println(WiFi.softAPIP());

  // TCP Server
  server.begin();
  server.setNoDelay(true);
  Serial.println("✅ TCP Server ready");

  // RS485
  pinMode(RS485_DE, OUTPUT);
  digitalWrite(RS485_DE, LOW);
  RS485Serial.begin(9600, SERIAL_8N1, RS485_RX, RS485_TX);
  Serial.println("✅ RS485 Slave ready");
  
  Serial.println("✅ HTTP Client ready for MongoDB backend");
}

void loop() {
  // --- Accept clients ---
  WiFiClient newClient = server.available();
  if (newClient) {
    bool added = false;
    for (int i = 0; i < 5; i++) {
      if (!clients[i] || !clients[i].connected()) {
        if (clients[i]) clients[i].stop();
        clients[i] = newClient;
        Serial.println("⚡ New client connected!");
        added = true;
        break;
      }
    }
    if (!added) {
      newClient.stop();
    }
  }

  // --- Handle TCP ---
  for (int i = 0; i < 5; i++) {
    if (clients[i] && clients[i].connected() && clients[i].available()) {
      String msg = clients[i].readStringUntil('\n');
      msg.trim();
      if (msg.length() > 0) {
        Serial.println("📥 From client: " + msg);
        if (msg == "READ") {
          clients[i].printf("Slave%d => Hreg0:%d, Hreg1:%d\n",
                            SLAVE_ID, holdingRegs[0], holdingRegs[1]);
        }
      }
    }
  }

  // --- Handle RS485 ---
  if (RS485Serial.available() >= 2) {
    uint8_t sid = RS485Serial.read();
    uint8_t reg = RS485Serial.read();
    Serial.printf("📥 RS485 Req: Slave=%d, Reg=0x%02X\n", sid, reg);

    if (sid == SLAVE_ID) {
      uint16_t value = holdingRegs[reg];
      digitalWrite(RS485_DE, HIGH);
      delayMicroseconds(10);
      RS485Serial.write(highByte(value));
      RS485Serial.write(lowByte(value));
      RS485Serial.flush();
      digitalWrite(RS485_DE, LOW);
      Serial.printf("📤 Sent Slave%d Hreg[%d] = %d\n", sid, reg, value);
    }
  }

  // --- Update registers ---
  static unsigned long lastUpdate = 0;
  if (millis() - lastUpdate > 2000) {
    lastUpdate = millis();
    holdingRegs[0] += 1;
    holdingRegs[1] += 2;
  }

  // --- Send data to MongoDB backend ---
  if (millis() - lastDataSend > DATA_SEND_INTERVAL) {
    lastDataSend = millis();
    sendDataToBackend();
  }
}

void sendDataToBackend() {
  // Check if WiFi is connected
  if (WiFi.status() != WL_CONNECTED) {
    Serial.println("❌ WiFi not connected, skipping data send");
    return;
  }

  HTTPClient http;
  http.begin(backendURL);
  http.addHeader("Content-Type", "application/json");

  // Create JSON payload
  DynamicJsonDocument doc(1024);
  doc["node"] = 0; // Node ID
  doc["base"] = SLAVE_ID; // Base unit ID (using slave ID)
  
  // Create temperatures array with current register values
  JsonArray temperatures = doc.createNestedArray("temperatures");
  
  // Simulate 6 temperature sensors
  for (int i = 0; i < 6; i++) {
    if (i < 2) {
      // Use actual register values for first 2 sensors
      temperatures.add(holdingRegs[i]);
    } else {
      // Simulate additional sensors with some variation
      float temp = holdingRegs[0] + (i * 2.5) + random(-5, 5);
      temperatures.add(temp);
    }
  }

  String jsonString;
  serializeJson(doc, jsonString);

  Serial.println("📤 Sending data to backend:");
  Serial.println(jsonString);

  int httpResponseCode = http.POST(jsonString);

  if (httpResponseCode > 0) {
    String response = http.getString();
    Serial.printf("✅ Backend response (%d): %s\n", httpResponseCode, response.c_str());
  } else {
    Serial.printf("❌ HTTP Error: %d\n", httpResponseCode);
    Serial.println("Response: " + http.getString());
  }

  http.end();
}

// Alternative function to send data with more realistic sensor simulation
void sendRealisticSensorData() {
  if (WiFi.status() != WL_CONNECTED) {
    Serial.println("❌ WiFi not connected, skipping data send");
    return;
  }

  HTTPClient http;
  http.begin(backendURL);
  http.addHeader("Content-Type", "application/json");

  DynamicJsonDocument doc(1024);
  doc["node"] = 0;
  doc["base"] = SLAVE_ID;
  
  JsonArray temperatures = doc.createNestedArray("temperatures");
  
  // Simulate realistic temperature readings with some NAN values
  for (int i = 0; i < 6; i++) {
    if (random(0, 10) < 2) { // 20% chance of NAN
      temperatures.add("NAN");
    } else {
      // Generate realistic temperature values
      float baseTemp = 25.0 + (holdingRegs[0] % 20) - 10; // Base temp 15-35°C
      float sensorTemp = baseTemp + (i * 1.5) + random(-3, 3);
      temperatures.add(sensorTemp);
    }
  }

  String jsonString;
  serializeJson(doc, jsonString);

  Serial.println("📤 Sending realistic sensor data:");
  Serial.println(jsonString);

  int httpResponseCode = http.POST(jsonString);

  if (httpResponseCode > 0) {
    String response = http.getString();
    Serial.printf("✅ Backend response (%d): %s\n", httpResponseCode, response.c_str());
  } else {
    Serial.printf("❌ HTTP Error: %d\n", httpResponseCode);
  }

  http.end();
}
