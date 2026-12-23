#include <Arduino.h>

void setup() {
  Serial.begin(115200);
  delay(1000);
  Serial.println("\n[TEST ESP32] Test phase completed. Radio turned off.");
  Serial.println("[TEST ESP32] Tapo P110 plug handed over to production AC controller.");
}

void loop() {
  delay(10000);
}
