export const BotRunSchema = {
  "name": "BotRun",
  "type": "object",
  "properties": {
    "bot_id": {
      "type": "string",
      "description": "ID of the bot"
    },
    "start_time": {
      "type": "string",
      "format": "date-time",
      "description": "When the bot run started"
    },
    "end_time": {
      "type": "string",
      "format": "date-time",
      "description": "When the bot run ended"
    },
    "status": {
      "type": "string",
      "enum": ["running", "stopped", "error"],
      "default": "running",
      "description": "Bot run status"
    },
    "total_pnl": {
      "type": "number",
      "description": "Total P&L for this run"
    },
    "trades_count": {
      "type": "number",
      "description": "Number of trades executed"
    }
  },
  "required": [
    "bot_id",
    "start_time"
  ]
};