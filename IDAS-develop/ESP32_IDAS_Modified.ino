#include <WiFi.h>
#include <HardwareSerial.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>

// ===== Wi-Fi Config =====
const char* ssid = "ESP32_HUB";
const char* password = "12345678";
WiFiServer server(5000);
WiFiClient clients[5];

// ===== IDAS Server Config =====
const char* idasServerURL = "http://192.168.29.54:5000/api/sensor-data";
const int BASE_UNIT_ID = 1;  // Change this to 1, 2, or 3 for different base units
const int NODE_ID = 0;

// ===== RS485 Config =====
#define RS485_TX 17
#define RS485_RX 16
#define RS485_DE 4
HardwareSerial RS485Serial(2);

// Slave ID (unique per ESP32)
#define SLAVE_ID 1  

// Example holding registers (temperature data)
uint16_t holdingRegs[6] = {250, 300, 280, 320, 290, 310}; // Temperature * 10 (25.0°C = 250)

// Temperature data storage
float temperatures[6] = {25.0, 30.0, 28.0, 32.0, 29.0, 31.0};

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

  // Initialize temperature data
  updateTemperatureData();
  Serial.println("🌡️ Temperature sensors initialized");
  Serial.println("🚀 ESP32 ready to send data to IDAS server!");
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
          clients[i].printf("Slave%d => TEMP1:%.1f°C, TEMP2:%.1f°C, TEMP3:%.1f°C, TEMP4:%.1f°C, TEMP5:%.1f°C, TEMP6:%.1f°C\n",
                            SLAVE_ID, temperatures[0], temperatures[1], temperatures[2], 
                            temperatures[3], temperatures[4], temperatures[5]);
        } else if (msg == "SEND_IDAS") {
          // Manual trigger to send data to IDAS
          sendDataToIDAS();
          clients[i].println("✅ Data sent to IDAS server!");
        }
      }
    }
  }

  // --- Handle RS485 ---
  if (RS485Serial.available() >= 2) {
    uint8_t sid = RS485Serial.read();
    uint8_t reg = RS485Serial.read();
    Serial.printf("📥 RS485 Req: Slave=%d, Reg=0x%02X\n", sid, reg);

    if (sid == SLAVE_ID && reg < 6) {
      uint16_t value = holdingRegs[reg];
      digitalWrite(RS485_DE, HIGH);
      delayMicroseconds(10);
      RS485Serial.write(highByte(value));
      RS485Serial.write(lowByte(value));
      RS485Serial.flush();
      digitalWrite(RS485_DE, LOW);
      Serial.printf("📤 Sent Slave%d Hreg[%d] = %d (%.1f°C)\n", sid, reg, value, value/10.0);
    }
  }

  // --- Update registers and send to IDAS ---
  static unsigned long lastUpdate = 0;
  static unsigned long lastIDASSend = 0;
  
  if (millis() - lastUpdate > 2000) {
    lastUpdate = millis();
    updateTemperatureData();
  }

  // Send data to IDAS server every 10 seconds
  if (millis() - lastIDASSend > 10000) {
    lastIDASSend = millis();
    sendDataToIDAS();
  }
}

void updateTemperatureData() {
  // Simulate temperature changes (replace with real sensor readings)
  for (int i = 0; i < 6; i++) {
    // Add some random variation
    float variation = (random(-50, 50)) / 100.0; // ±0.5°C variation
    temperatures[i] += variation;
    
    // Keep temperatures in reasonable range
    if (temperatures[i] < 0) temperatures[i] = 0;
    if (temperatures[i] > 100) temperatures[i] = 100;
    
    // Convert to holding register format (temperature * 10)
    holdingRegs[i] = (uint16_t)(temperatures[i] * 10);
  }
  
  Serial.println("🌡️ Updated temperatures:");
  for (int i = 0; i < 6; i++) {
    Serial.printf("  TEMP%d: %.1f°C (Reg: %d)\n", i+1, temperatures[i], holdingRegs[i]);
  }
}

void sendDataToIDAS() {
  if (WiFi.status() != WL_CONNECTED) {
    Serial.println("❌ WiFi not connected, cannot send to IDAS");
    return;
  }

  Serial.println("📤 Sending data to IDAS server...");
  
  HTTPClient http;
  http.begin(idasServerURL);
  http.addHeader("Content-Type", "application/json");
  
  // Create JSON payload
  DynamicJsonDocument doc(1024);
  doc["node"] = NODE_ID;
  doc["base"] = BASE_UNIT_ID;
  
  JsonArray temps = doc.createNestedArray("temperatures");
  
  // Add temperature readings (some might be NAN)
  for (int i = 0; i < 6; i++) {
    // Simulate some sensors being NAN (faulty)
    if (random(0, 100) < 20) { // 20% chance of NAN
      temps.add("NAN");
      Serial.printf("  TEMP%d: NAN\n", i+1);
    } else {
      String tempStr = String(temperatures[i], 2);
      temps.add(tempStr);
      Serial.printf("  TEMP%d: %s°C\n", i+1, tempStr.c_str());
    }
  }
  
  // Convert to JSON string
  String jsonString;
  serializeJson(doc, jsonString);
  
  Serial.println("📤 JSON payload: " + jsonString);
  
  // Send HTTP POST request
  int httpResponseCode = http.POST(jsonString);
  
  if (httpResponseCode > 0) {
    String response = http.getString();
    Serial.println("📥 HTTP Response Code: " + String(httpResponseCode));
    Serial.println("📥 Server Response: " + response);
    
    if (httpResponseCode == 200) {
      Serial.println("✅ Data sent successfully to IDAS server!");
      
      // Notify connected TCP clients
      for (int i = 0; i < 5; i++) {
        if (clients[i] && clients[i].connected()) {
          clients[i].println("📤 Data sent to IDAS server at " + String(millis()));
        }
      }
    } else {
      Serial.println("❌ Server error: " + String(httpResponseCode));
    }
  } else {
    Serial.println("❌ HTTP request failed");
    Serial.println("Error code: " + String(httpResponseCode));
  }
  
  http.end();
  Serial.println("---");
}

// Function to manually trigger IDAS send via TCP
void handleTCPCommand(String command) {
  if (command == "SEND_IDAS") {
    sendDataToIDAS();
  } else if (command == "STATUS") {
    // Send current status to TCP client
    for (int i = 0; i < 5; i++) {
      if (clients[i] && clients[i].connected()) {
        clients[i].printf("ESP32 Status:\n");
        clients[i].printf("  Base Unit: %d\n", BASE_UNIT_ID);
        clients[i].printf("  WiFi: %s\n", WiFi.status() == WL_CONNECTED ? "Connected" : "Disconnected");
        clients[i].printf("  IDAS Server: %s\n", idasServerURL);
        clients[i].printf("  Temperatures:\n");
        for (int j = 0; j < 6; j++) {
          clients[i].printf("    TEMP%d: %.1f°C\n", j+1, temperatures[j]);
        }
      }
    }
  }
}
