#include <WiFi.h>
#include <HardwareSerial.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>

// ===== Wi-Fi Config =====
const char* ap_ssid = "ESP32_HUB";
const char* ap_password = "12345678";
const char* home_ssid = "NESA-5G";           // Your home WiFi
const char* home_password = "Ajin@2025";     // Your home WiFi password
WiFiServer server(5000);
WiFiClient clients[5];

// ===== IDAS Server Config =====
// Try different IP addresses - the ESP32 will try each one
const char* idasServerURLs[] = {
  "http://192.168.29.55:5000/api/sensor-data",  // Your computer's actual IP
  "http://192.168.29.54:5000/api/sensor-data",  // Previous IP
  "http://192.168.1.100:5000/api/sensor-data"   // Alternative IP
};
const int BASE_UNIT_ID = 1;  // Change this to 1, 2, or 3 for different base units
const int NODE_ID = 0;

// ===== RS485 Config =====
#define RS485_TX 17
#define RS485_RX 16
#define RS485_DE 4
HardwareSerial RS485Serial(2);

// Slave ID (unique per ESP32)
#define SLAVE_ID 1  

// Temperature data storage (will be updated from real base unit data)
float temperatures[6] = {0.0, 0.0, 0.0, 0.0, 0.0, 0.0};
bool hasRealData = false;

void setup() {
  Serial.begin(115200);
  Serial.println("🚀 IDAS ESP32 Hub Starting...");

  // Wi-Fi AP (for sensor nodes to connect)
  WiFi.softAP(ap_ssid, ap_password);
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

  Serial.println("🌡️ Temperature sensors initialized");
  Serial.println("🚀 ESP32 Hub ready to receive data and send to IDAS server!");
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
        
        // Parse the real data from base unit
        if (msg.indexOf("BASE=") >= 0) {
          parseBaseUnitData(msg);
        }
        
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
      uint16_t value = (uint16_t)(temperatures[reg] * 10);
      digitalWrite(RS485_DE, HIGH);
      delayMicroseconds(10);
      RS485Serial.write(highByte(value));
      RS485Serial.write(lowByte(value));
      RS485Serial.flush();
      digitalWrite(RS485_DE, LOW);
      Serial.printf("📤 Sent Slave%d Hreg[%d] = %d (%.1f°C)\n", sid, reg, value, temperatures[reg]);
    }
  }

  // --- Send real data to IDAS when available ---
  static unsigned long lastIDASSend = 0;
  
  // Send data to IDAS server every 10 seconds (only if we have real data)
  if (millis() - lastIDASSend > 10000) {
    lastIDASSend = millis();
    if (hasRealData) {
      sendDataToIDAS();
    } else {
      Serial.println("⏳ Waiting for real data from base unit...");
    }
  }
}


void connectToHomeWiFi() {
  Serial.println("📡 Connecting to home WiFi...");
  Serial.print("SSID: ");
  Serial.println(home_ssid);
  
  // Disconnect from AP mode temporarily
  WiFi.softAPdisconnect(true);
  delay(100);
  
  // Connect to home WiFi
  WiFi.begin(home_ssid, home_password);
  
  int attempts = 0;
  while (WiFi.status() != WL_CONNECTED && attempts < 15) {
    delay(1000);
    Serial.print(".");
    attempts++;
  }
  
  if (WiFi.status() == WL_CONNECTED) {
    Serial.println();
    Serial.println("✅ Home WiFi connected!");
    Serial.print("IP address: ");
    Serial.println(WiFi.localIP());
    
    // Re-enable AP mode
    WiFi.softAP(ap_ssid, ap_password);
    Serial.println("📡 AP mode re-enabled");
  } else {
    Serial.println();
    Serial.println("❌ Home WiFi connection failed!");
    Serial.println("Will continue with AP mode only...");
    
    // Re-enable AP mode
    WiFi.softAP(ap_ssid, ap_password);
  }
}

void parseBaseUnitData(String message) {
  Serial.println("📥 Received from base unit: " + message);
  
  // Parse the message: "BASE=1 TEMP1=-23.80C TEMP2=-48.02C TEMP3=-65.23C"
  int baseStart = message.indexOf("BASE=");
  if (baseStart >= 0) {
    int baseEnd = message.indexOf(" ", baseStart);
    if (baseEnd > baseStart) {
      String baseStr = message.substring(baseStart + 5, baseEnd);
      int baseUnit = baseStr.toInt();
      Serial.println("📊 Base Unit: " + String(baseUnit));
    }
  }
  
  // Parse temperature values
  String tempPatterns[6] = {"TEMP1=", "TEMP2=", "TEMP3=", "TEMP4=", "TEMP5=", "TEMP6="};
  
  for (int i = 0; i < 6; i++) {
    int tempStart = message.indexOf(tempPatterns[i]);
    if (tempStart >= 0) {
      int tempEnd = message.indexOf("C", tempStart);
      if (tempEnd > tempStart) {
        String tempStr = message.substring(tempStart + tempPatterns[i].length(), tempEnd);
        tempStr.trim();
        
        if (tempStr == "NAN") {
          temperatures[i] = NAN;
          Serial.printf("  TEMP%d: NAN\n", i+1);
        } else {
          temperatures[i] = tempStr.toFloat();
          Serial.printf("  TEMP%d: %.2f°C\n", i+1, temperatures[i]);
        }
      }
    }
  }
  
  hasRealData = true;
  Serial.println("✅ Real data parsed and stored!");
}

void sendDataToIDAS() {
  // Check if we have real data to send
  if (!hasRealData) {
    Serial.println("❌ No real data available, cannot send to IDAS");
    return;
  }

  // Try to connect to home WiFi if not already connected
  if (WiFi.status() != WL_CONNECTED) {
    Serial.println("📡 Attempting to connect to home WiFi...");
    connectToHomeWiFi();
    
    // If still not connected, skip this attempt
    if (WiFi.status() != WL_CONNECTED) {
      Serial.println("❌ Cannot connect to home WiFi, skipping IDAS send");
      return;
    }
  }

  Serial.println("📤 Sending data to IDAS server...");
  
  HTTPClient http;
  bool success = false;
  
  // Create JSON payload
  DynamicJsonDocument doc(1024);
  doc["node"] = NODE_ID;
  doc["base"] = BASE_UNIT_ID;
  
  JsonArray temps = doc.createNestedArray("temperatures");
  
  // Add real temperature readings from base unit
  for (int i = 0; i < 6; i++) {
    if (isnan(temperatures[i])) {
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
  
  // Try each server URL
  for (int i = 0; i < 3; i++) {
    Serial.print("Trying server ");
    Serial.print(i + 1);
    Serial.print(": ");
    Serial.println(idasServerURLs[i]);
    
    http.begin(idasServerURLs[i]);
    http.addHeader("Content-Type", "application/json");
    
    // Send HTTP POST request
    int httpResponseCode = http.POST(jsonString);
    
    if (httpResponseCode > 0) {
      String response = http.getString();
      Serial.println("📥 HTTP Response Code: " + String(httpResponseCode));
      Serial.println("📥 Server Response: " + response);
      
      if (httpResponseCode == 200) {
        Serial.println("✅ Data sent successfully to IDAS server!");
        success = true;
        break;
      } else {
        Serial.println("❌ Server error: " + String(httpResponseCode));
      }
    } else {
      Serial.println("❌ HTTP request failed");
      Serial.println("Error code: " + String(httpResponseCode));
    }
    
    http.end();
    
    if (i < 2) {
      Serial.println("Trying next server...");
      delay(1000);
    }
  }
  
  if (!success) {
    Serial.println("❌ All server attempts failed!");
  }
  
  Serial.println("---");
}
