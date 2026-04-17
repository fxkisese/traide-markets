export const AlertSchema = {
  "name": "Alert",
  "type": "object",
  "properties": {
    "user_email": {
      "type": "string",
      "description": "Email of the user who created the alert"
    },
    "alert_type": {
      "type": "string",
      "enum": [
        "ai_prediction",
        "price_change",
        "vix_level",
        "sentiment_shift"
      ],
      "description": "Type of alert"
    },
    "symbol": {
      "type": "string",
      "description": "Trading symbol to monitor"
    },
    "condition": {
      "type": "string",
      "enum": [
        "above",
        "below",
        "equals",
        "bullish",
        "bearish"
      ],
      "description": "Alert condition"
    },
    "threshold": {
      "type": "number",
      "description": "Threshold value (e.g., confidence %, price change %, VIX level)"
    },
    "confidence_min": {
      "type": "number",
      "description": "Minimum AI confidence score required (for AI predictions)"
    },
    "is_active": {
      "type": "boolean",
      "default": true,
      "description": "Whether alert is active"
    },
    "last_triggered": {
      "type": "string",
      "format": "date-time",
      "description": "Last time this alert was triggered"
    },
    "notification_type": {
      "type": "string",
      "enum": [
        "in_app",
        "push"
      ],
      "default": "in_app",
      "description": "Type of notification"
    }
  },
  "required": [
    "user_email",
    "alert_type",
    "condition"
  ]
};