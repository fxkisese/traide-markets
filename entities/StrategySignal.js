export const StrategySignalSchema = {
  "name": "StrategySignal",
  "type": "object",
  "properties": {
    "zone_id": {
      "type": "string",
      "description": "Source zone ID"
    },
    "symbol": {
      "type": "string"
    },
    "signal_type": {
      "type": "string",
      "enum": [
        "buy_limit",
        "sell_limit",
        "buy_stop",
        "sell_stop"
      ]
    },
    "entry_price": {
      "type": "number"
    },
    "stop_loss": {
      "type": "number"
    },
    "take_profit": {
      "type": "number"
    },
    "lot_size": {
      "type": "number"
    },
    "confidence_score": {
      "type": "number",
      "description": "Signal confidence 0-10"
    },
    "risk_reward": {
      "type": "number"
    },
    "timeframe": {
      "type": "string"
    },
    "status": {
      "type": "string",
      "enum": [
        "queued",
        "sent",
        "filled",
        "cancelled",
        "expired",
        "rejected"
      ],
      "default": "queued"
    },
    "execution_mode": {
      "type": "string",
      "enum": [
        "paper",
        "live"
      ],
      "default": "paper"
    },
    "signal_reason": {
      "type": "string",
      "description": "Human-readable reason for this signal"
    },
    "is_published": {
      "type": "boolean",
      "default": false,
      "description": "Visible to regular users"
    },
    "generated_at": {
      "type": "string",
      "format": "date-time"
    },
    "sent_at": {
      "type": "string",
      "format": "date-time"
    },
    "run_id": {
      "type": "string"
    }
  },
  "required": [
    "symbol",
    "signal_type",
    "entry_price",
    "stop_loss",
    "take_profit"
  ]
};