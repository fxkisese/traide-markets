export const BotOrderSchema = {
  "name": "BotOrder",
  "type": "object",
  "properties": {
    "bot_id": {
      "type": "string",
      "description": "ID of the bot that placed the order"
    },
    "order_id": {
      "type": "string",
      "description": "External order ID"
    },
    "symbol": {
      "type": "string",
      "description": "Trading symbol"
    },
    "side": {
      "type": "string",
      "enum": ["buy", "sell"],
      "description": "Order side"
    },
    "quantity": {
      "type": "number",
      "description": "Order quantity"
    },
    "price": {
      "type": "number",
      "description": "Order price"
    },
    "status": {
      "type": "string",
      "enum": ["pending", "filled", "cancelled"],
      "default": "pending",
      "description": "Order status"
    }
  },
  "required": [
    "bot_id",
    "symbol",
    "side",
    "quantity"
  ]
};