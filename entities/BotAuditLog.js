export const BotAuditLogSchema = {
  "name": "BotAuditLog",
  "type": "object",
  "properties": {
    "bot_id": {
      "type": "string",
      "description": "ID of the bot"
    },
    "action": {
      "type": "string",
      "description": "Action performed"
    },
    "timestamp": {
      "type": "string",
      "format": "date-time",
      "description": "When the action occurred"
    }
  },
  "required": [
    "bot_id",
    "action"
  ]
};