#pragma once

#include <stdint.h>

// Turns the AC on or off after a delay. The bridge counts down itself: writing the AC's own
// timer keys (08/09/10) over the Wi-Fi port made it switch off at once.
class PowerTimer {
public:
  explicit PowerTimer(bool turnsOn) : turnsOn_(turnsOn) {}

  void set(uint32_t now, int minutes) {
    active_ = minutes > 0;
    endAt_ = now + (uint32_t)minutes * 60000UL;
    tries_ = 0;
  }

  void clear() { active_ = false; }
  bool active() const { return active_; }

  // Minutes left, rounded up. 0 = no timer.
  int remaining(uint32_t now) const {
    if (!active_) return 0;
    int32_t left = (int32_t)(endAt_ - now);
    return left <= 0 ? 1 : (int)((left + 59999) / 60000);
  }

  // Call often. Returns true when the power command should be sent now. The timer ends once the
  // AC reports the wanted state, so a lost command is repeated a few times.
  bool tick(uint32_t now, bool acStateKnown, bool acOn) {
    if (!active_ || !acStateKnown) return false;
    if (acOn == turnsOn_) { // Already there, or someone switched it by hand
      active_ = false;
      return false;
    }
    if ((int32_t)(now - endAt_) < 0) return false;
    if (tries_ > 0 && now - lastTry_ < RETRY_MS) return false;
    if (tries_ >= MAX_TRIES) {
      active_ = false;
      return false;
    }
    tries_++;
    lastTry_ = now;
    return true;
  }

private:
  static const uint32_t RETRY_MS = 5000;
  static const uint8_t MAX_TRIES = 5;
  const bool turnsOn_;
  bool active_ = false;
  uint32_t endAt_ = 0;
  uint32_t lastTry_ = 0;
  uint8_t tries_ = 0;
};
