#include <WiFi.h>
#include <PubSubClient.h>

#define LDR_PIN 34
#define LED_PIN 18

const char* ssid = "Wokwi-GUEST";
const char* password = "";

const char* mqtt_server = "broker.emqx.io";
const int mqtt_port = 1883;
const char* data_topic = "smartdimmer/data";
const char* control_topic = "smartdimmer/control";

WiFiClient espClient;
PubSubClient client(espClient);

int currentBrightness = 0;
int manualBrightness = 150;
bool manualMode = false;
bool ledEnabled = true;
unsigned long lastUpdate = 0;

int calculateBrightness(int ldrValue) {
  int value = map(ldrValue, 3431, 1291, 255, 181);
  if (ldrValue <= 680) value = 0;
  return constrain(value, 0, 255);
}

int calculateLux(int ldrValue) {
  // Approximate calibration based on the LDR values observed in this Wokwi simulation.
  if (ldrValue >= 3431) return 10;
  if (ldrValue >= 1291) return map(ldrValue, 3431, 1291, 10, 302);
  if (ldrValue >= 627) return map(ldrValue, 1291, 627, 302, 1000);
  return 1000;
}

void setup_wifi() {
  WiFi.mode(WIFI_STA);
  WiFi.begin(ssid, password, 6); // Wokwi-GUEST uses channel 6
  Serial.print("Connecting to WiFi");
  unsigned long started = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - started < 20000) {
    delay(300);
    Serial.print(".");
  }
  if (WiFi.status() == WL_CONNECTED) {
    Serial.println("\nWiFi Connected!");
    Serial.print("IP: "); Serial.println(WiFi.localIP());
  } else {
    Serial.println("\nWiFi connection timed out; will retry in loop.");
  }
}

void callback(char* topic, byte* payload, unsigned int length) {
  if (String(topic) != control_topic) return;
  String message;
  for (unsigned int i = 0; i < length; i++) message += (char)payload[i];
  message.trim();

  if (message == "AUTO") {
    manualMode = false;
    ledEnabled = true;
    Serial.println("Control: AUTO mode");
  } else if (message == "OFF") {
    ledEnabled = false;
    Serial.println("Control: LED OFF");
  } else if (message == "ON") {
    ledEnabled = true;
    Serial.println("Control: LED ON");
  } else if (message.startsWith("MANUAL:")) {
    manualBrightness = constrain(message.substring(7).toInt(), 0, 255);
    manualMode = true;
    ledEnabled = true;
    Serial.print("Control: MANUAL brightness = ");
    Serial.println(manualBrightness);
  } else {
    Serial.print("Unknown control message: ");
    Serial.println(message);
  }
}

void reconnect_mqtt() {
  while (WiFi.status() == WL_CONNECTED && !client.connected()) {
    Serial.print("Connecting to MQTT...");
    String clientId = "ESP32Dimmer-" + String((uint32_t)ESP.getEfuseMac(), HEX);
    if (client.connect(clientId.c_str())) {
      Serial.println(" connected!");
      client.subscribe(control_topic);
      client.publish(data_topic, "{\"status\":\"online\"}");
    } else {
      Serial.print(" failed, state=");
      Serial.println(client.state());
      delay(2000);
    }
  }
}

void setup() {
  Serial.begin(115200);
  ledcAttach(LED_PIN, 5000, 8);
  ledcWrite(LED_PIN, 0);
  setup_wifi();
  client.setServer(mqtt_server, mqtt_port);
  client.setCallback(callback);
  client.setKeepAlive(30);
  client.setBufferSize(256);
}

void loop() {
  if (WiFi.status() != WL_CONNECTED) {
    setup_wifi();
    return;
  }
  if (!client.connected()) reconnect_mqtt();
  client.loop();

  if (millis() - lastUpdate >= 1000) {
    lastUpdate = millis();
    int ldrValue = analogRead(LDR_PIN);
    int lux = calculateLux(ldrValue);
    int targetBrightness = manualMode ? manualBrightness : calculateBrightness(ldrValue);
    if (!ledEnabled) targetBrightness = 0;

    // Smoothly approach the target brightness.
    if (currentBrightness < targetBrightness) currentBrightness++;
    else if (currentBrightness > targetBrightness) currentBrightness--;
    ledcWrite(LED_PIN, currentBrightness);

    char payload[128];
    snprintf(payload, sizeof(payload),
      "{\"ldr\":%d,\"lux\":%d,\"brightness\":%d,\"ledOn\":%s,\"mode\":\"%s\"}",
      ldrValue, lux, currentBrightness, ledEnabled ? "true" : "false", manualMode ? "MANUAL" : "AUTO");

    if (client.connected()) client.publish(data_topic, payload);
    Serial.print("LDR: "); Serial.print(ldrValue);
    Serial.print(" | Lux: "); Serial.print(lux);
    Serial.print(" | Brightness: "); Serial.print(currentBrightness);
    Serial.print(" | Mode: "); Serial.println(manualMode ? "MANUAL" : "AUTO");
  }
}
