#pragma once

// Template for Wi-Fi & Adafruit IO credentials
// Copy to secrets.h and fill in your values
#define WIFI_SSID    "YOUR_WIFI_SSID"
#define WIFI_PASS    "YOUR_WIFI_PASSWORD"

#define AIO_USERNAME "YOUR_ADAFRUIT_USERNAME"
#define AIO_KEY      "YOUR_AIO_KEY"

// Device Access PIN (e.g. 1234)
#define DEVICE_PIN   "1234"

// TP-Link Tapo P110 smart plug (optional, set to 1 to enable)
#define TAPO_P110_ENABLED     0
#define TAPO_IP               "192.168.1.100"
#define TAPO_MAC              "AA:BB:CC:DD:EE:FF" // In the Tapo app under Device Info; finds the plug after its IP changes
#define TAPO_USER             "YOUR_TAPO_EMAIL"
#define TAPO_PASS             "YOUR_TAPO_PASSWORD"
#define TAPO_POLL_INTERVAL_MS 3000
