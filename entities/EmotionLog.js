export const EmotionLogSchema = {
  "name": "EmotionLog",
  "type": "object",
  "properties": {
    "date": {
      "type": "string",
      "format": "date-time",
      "description": "Date and time of the emotion log"
    },
    "pre_trade_emotion": {
      "type": "string",
      "enum": [
        "calm",
        "confident",
        "anxious",
        "fearful",
        "excited",
        "frustrated",
        "neutral"
      ],
      "description": "Emotion before taking the trade"
    },
    "during_trade_emotion": {
      "type": "string",
      "enum": [
        "calm",
        "confident",
        "anxious",
        "fearful",
        "excited",
        "frustrated",
        "neutral"
      ],
      "description": "Emotion while in the trade"
    },
    "post_trade_emotion": {
      "type": "string",
      "enum": [
        "calm",
        "confident",
        "anxious",
        "fearful",
        "excited",
        "frustrated",
        "neutral",
        "relieved",
        "disappointed"
      ],
      "description": "Emotion after closing the trade"
    },
    "intensity": {
      "type": "number",
      "minimum": 1,
      "maximum": 10,
      "description": "Emotional intensity (1-10)"
    },
    "trade_id": {
      "type": "string",
      "description": "Associated trade ID if applicable"
    },
    "notes": {
      "type": "string",
      "description": "Additional notes about emotional state"
    },
    "triggers": {
      "type": "array",
      "items": {
        "type": "string"
      },
      "description": "What triggered the emotions"
    },
    "physical_symptoms": {
      "type": "array",
      "items": {
        "type": "string"
      },
      "description": "Physical symptoms experienced"
    }
  },
  "required": [
    "date",
    "pre_trade_emotion",
    "intensity"
  ],
  "rls": {
    "create": {
      "created_by": "{{user.email}}"
    }
  }
};