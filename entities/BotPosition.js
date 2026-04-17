export const BotPositionSchema = {
  "name": "BotPosition",
  "type": "object",
  "properties": {
    "bot_id": {
      "type": "string",
      "description": "ID of the bot"
    },
    "symbol": {
      "type": "string",
      "description": "Trading symbol"
    },
    "quantity": {
      "type": "number",
      "description": "Position quantity"
    },
    "entry_price": {
      "type": "number",
      "description": "Average entry price"
    },
    "current_price": {
      "type": "number",
      "description": "Current market price"
    },
    "pnl": {
      "type": "number",
      "description": "Unrealized P&L"
    },
    "status": {
      "type": "string",
      "enum": ["open", "closed"],
      "default": "open",
      "description": "Position status"
    }
  },
  "required": [
    "bot_id",
    "symbol",
    "quantity",
    "entry_price"
  ]
};