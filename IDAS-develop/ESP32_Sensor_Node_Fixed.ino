#include <WiFi.h>
#include <math.h>

// ===== Wi-Fi Config =====
const char* ssid = "ESP32_HUB";      // same as hub SSID
const char* password = "12345678";
const char* hub_ip = "192.168.4.1";  // hub IP (default for ESP32 softAP)
const uint16_t hub_port = 5000;
#define BASE_UNIT 1

// ===== NTC Config =====
const int NTC_PINS[6] = {34, 35, 32, 33, 25, 26}; // Six ADC pins for 6 sensors
// Pin assignments:
// TEMP1 = Pin 34, TEMP2 = Pin 35, TEMP3 = Pin 32
// TEMP4 = Pin 33, TEMP5 = Pin 25, TEMP6 = Pin 26

#define SERIES_RESISTOR 10000.0
#define NOMINAL_RESISTANCE 10000.0
#define NOMINAL_TEMPERATURE 25.0
#define B_COEFFICIENT 3950.0
#define ADC_MAX 4095.0
#define V_SUPPLY 3.3

WiFiClient client;

float readTemperature(int pin) {
  int adcValue = analogRead(pin);
  if (adcValue <= 0 || adcValue >= ADC_MAX) return NAN;

  float voltage = (adcValue / ADC_MAX) * V_SUPPLY;
  float resistance = SERIES_RESISTOR * ((V_SUPPLY / voltage) - 1.0);

  float steinhart;
  steinhart = resistance / NOMINAL_RESISTANCE;
  steinhart = log(steinhart);
  steinhart /= B_COEFFICIENT;
  steinhart += 1.0 / (NOMINAL_TEMPERATURE + 273.15);
  steinhart = 1.0 / steinhart;
  steinhart -= 273.15;
  return steinhart;
}

void setup() {
  Serial.begin(115200);
  delay(500);
  Serial.println("===== SENSOR NODE STARTED =====");

  WiFi.begin(ssid, password);
  Serial.print("Connecting to HUB");
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println("\nConnected to HUB!");
}

void loop() {
  if (!client.connected()) {
    Serial.println("Connecting to HUB server...");
    if (client.connect(hub_ip, hub_port)) {
      Serial.println("Connected to HUB!");
    } else {
      Serial.println("Failed to connect. Retrying...");
      delay(2000);
      return;
    }
  }

  // Read all 6 sensors
  String msg = "BASE=" + String(BASE_UNIT) + " ";
  for (int i = 0; i < 6; i++) {
    float tempC = readTemperature(NTC_PINS[i]);
    if (!isnan(tempC)) {
      msg += "TEMP" + String(i + 1) + "=" + String(tempC, 2) + "C ";
    } else {
      msg += "TEMP" + String(i + 1) + "=NAN ";
    }
  }

  msg.trim();
  msg += "\n";

  client.print(msg);
  Serial.println("Sent: " + msg);

  delay(2000);
}
