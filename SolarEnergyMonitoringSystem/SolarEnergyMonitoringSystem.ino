/*
 * ESP32 solar monitor and load switch
 * Measures a 12 V panel and connects a load only while the panel can carry it.
 *
 * With the relay open no current flows, so power reads zero however bright it
 * is. The decision to connect therefore uses voltage, and power is checked
 * once the load is running.
 */
#include <WiFi.h>
#include <WebServer.h>
#include <ArduinoJson.h>
#include "page.h"
#if __has_include("secrets.h")
#include "secrets.h"  // your Wi-Fi details, kept out of Git
#else
#define WIFI_SSID "YOUR_WIFI_SSID"
#define WIFI_PASSWORD "YOUR_WIFI_PASSWORD"
#endif

constexpr uint8_t VOLTAGE_PIN = 34, CURRENT_PIN = 35, RELAY_PIN = 27;

// A "12 V" panel reaches about 21 V unloaded. 100k over 15k keeps 25 V below 3.3 V.
// The common 30k/7.5k module does not: it would put more than 4 V on the pin.
constexpr float PANEL_DIVIDER = (100.0f + 15.0f) / 15.0f;
// ACS712-05B: 185 mV per amp, through a 10k/20k divider because it runs from 5 V.
constexpr float CURRENT_MV_PER_AMP = 185.0f * 20.0f / 30.0f;

constexpr float CONNECT_VOLTS = 15.0f;     // unloaded voltage that means good light
constexpr float DISCONNECT_VOLTS = 11.5f;  // sagging below this means the load is too much
constexpr float MIN_WATTS = 1.0f;          // below this there is no load worth powering
constexpr uint32_t CONNECT_HOLD_MS = 10000, SAG_HOLD_MS = 3000, RETRY_MS = 60000;
constexpr uint32_t SAMPLE_MS = 500;

enum State : uint8_t { WAITING, CONNECTED, RESTING };
State state = WAITING;
uint32_t stateSince = 0, conditionSince = 0;
float volts = 0, amps = 0, watts = 0, zeroMv = 2500.0f * 20.0f / 30.0f;
double wattHours = 0;
WebServer server(80);

float averageMv(uint8_t pin) {
  uint32_t total = 0;
  for (int i = 0; i < 64; i++) total += analogReadMilliVolts(pin);
  return total / 64.0f;
}

void changeState(State next) {
  state = next;
  stateSince = conditionSince = millis();
  digitalWrite(RELAY_PIN, next == CONNECTED ? HIGH : LOW);
  Serial.printf("Load %s\n", next == CONNECTED ? "connected" : "disconnected");
}

void sample(uint32_t elapsed) {
  volts = averageMv(VOLTAGE_PIN) * PANEL_DIVIDER / 1000.0f;
  const float currentMv = averageMv(CURRENT_PIN);
  if (state == CONNECTED) {
    amps = fabsf(currentMv - zeroMv) / CURRENT_MV_PER_AMP;
  } else {
    // Nothing can flow with the relay open, so this is the sensor's true zero.
    if (millis() - stateSince > 1000) zeroMv += (currentMv - zeroMv) * 0.1f;
    amps = 0;
  }
  watts = volts * amps;
  wattHours += watts * elapsed / 3600000.0;
}

void decide() {
  const uint32_t now = millis();
  if (state == RESTING) {
    if (now - stateSince >= RETRY_MS) changeState(WAITING);
  } else if (state == WAITING) {
    if (volts < CONNECT_VOLTS) conditionSince = now;
    else if (now - conditionSince >= CONNECT_HOLD_MS) changeState(CONNECTED);
  } else {
    if (volts >= DISCONNECT_VOLTS && watts >= MIN_WATTS) conditionSince = now;
    else if (now - conditionSince >= SAG_HOLD_MS) changeState(RESTING);
  }
}

const char *statusText() {
  if (state == CONNECTED) return "The panel is carrying the load.";
  if (state == RESTING) return "The panel could not hold the load. Trying again within a minute.";
  return volts < CONNECT_VOLTS ? "Waiting for more sunlight." : "Enough light. Checking that it lasts.";
}

// Everything else keeps working without Wi-Fi. This only prints the address when it connects.
void reportWifi() {
  static bool wasUp = false;
  const bool up = WiFi.status() == WL_CONNECTED;
  if (up && !wasUp) Serial.printf("Open http://%s\n", WiFi.localIP().toString().c_str());
  wasUp = up;
}

void setup() {
  Serial.begin(115200);
  digitalWrite(RELAY_PIN, LOW);
  pinMode(RELAY_PIN, OUTPUT);
  zeroMv = averageMv(CURRENT_PIN);

  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  server.on("/", HTTP_GET, []() { server.send_P(200, "text/html", PAGE); });
  server.on("/api/state", HTTP_GET, []() {
    JsonDocument doc;
    doc["volts"] = volts;
    doc["amps"] = amps;
    doc["watts"] = watts;
    doc["wattHours"] = wattHours;
    doc["connected"] = state == CONNECTED;
    doc["status"] = statusText();
    String body;
    serializeJson(doc, body);
    server.send(200, "application/json", body);
  });
  server.begin();
}

void loop() {
  static uint32_t lastSample = millis();
  server.handleClient();
  reportWifi();
  const uint32_t elapsed = millis() - lastSample;
  if (elapsed >= SAMPLE_MS) {
    lastSample = millis();
    sample(elapsed);
    decide();
  }
  delay(2);
}
