export const TradeSchema = {
  "name": "Trade",
  "type": "object",
  "properties": {
    "account_id": {
      "type": "string",
      "description": "ID of the account this trade belongs to"
    },
    "symbol": {
      "type": "string",
      "description": "Trading symbol (e.g., EURUSD, NQ, AAPL)"
    },
    "asset_type": {
      "type": "string",
      "enum": [
        "forex",
        "indices",
        "crypto",
        "stocks",
        "commodities"
      ],
      "description": "Type of asset being traded"
    },
    "direction": {
      "type": "string",
      "enum": [
        "Long",
        "Short"
      ],
      "description": "Trade direction"
    },
    "status": {
      "type": "string",
      "enum": [
        "open",
        "closed"
      ],
      "default": "closed",
      "description": "Trade status"
    },
    "trade_type": {
      "type": "string",
      "enum": [
        "Scalp",
        "Day Trade",
        "Intraday",
        "Position"
      ],
      "description": "Type of trade by duration"
    },
    "entry_price": {
      "type": "number",
      "description": "Entry price"
    },
    "exit_price": {
      "type": "number",
      "description": "Exit price (null for open trades)"
    },
    "current_price": {
      "type": "number",
      "description": "Current market price (for open trades)"
    },
    "quantity": {
      "type": "number",
      "description": "Position size/quantity"
    },
    "stop_loss": {
      "type": "number",
      "description": "Stop loss price"
    },
    "take_profit": {
      "type": "number",
      "description": "Take profit price"
    },
    "pnl": {
      "type": "number",
      "description": "Profit/Loss in dollars (source of truth for closed trades)"
    },
    "unrealized_pnl": {
      "type": "number",
      "description": "Unrealized P&L for open trades only"
    },
    "setup_type": {
      "type": "string",
      "description": "Type of setup (e.g., Supply Zone, Demand Zone, Breakout)"
    },
    "timeframe": {
      "type": "string",
      "description": "Trading timeframe"
    },
    "session": {
      "type": "string",
      "enum": [
        "Asian",
        "London",
        "New York",
        "London/NY Overlap",
        "Pre-Market",
        "After-Hours"
      ],
      "description": "Session when trade was taken"
    },
    "reason_for_entry": {
      "type": "string",
      "description": "Reason/confluence for taking the trade"
    },
    "entry_date": {
      "type": "string",
      "format": "date-time",
      "description": "Trade entry date and time"
    },
    "exit_date": {
      "type": "string",
      "format": "date-time",
      "description": "Trade exit date and time"
    },
    "notes": {
      "type": "string",
      "description": "Trade notes and observations"
    },
    "mistakes": {
      "type": "string",
      "description": "Mistakes made during the trade"
    },
    "emotions": {
      "type": "array",
      "items": {
        "type": "string"
      },
      "description": "Emotions during the trade"
    },
    "chart_image_url": {
      "type": "string",
      "description": "URL of uploaded chart screenshot"
    },
    "tags": {
      "type": "array",
      "items": {
        "type": "string"
      },
      "description": "Trade tags for categorization"
    },
    "rr_ratio": {
      "type": "number",
      "description": "Risk/Reward ratio (computed from entry/sl/tp but stored for convenience when prices aren't available)"
    },
    "trade_quality": {
      "type": "string",
      "enum": [
        "A+",
        "A",
        "B",
        "C",
        "D"
      ],
      "description": "Trader's self-assessment of trade quality (replaces boolean flags)"
    },
    "checklist_completed": {
      "type": "array",
      "items": {
        "type": "string"
      },
      "description": "IDs of checklist items that were completed before this trade"
    }
  },
  "required": [
    "account_id",
    "symbol",
    "direction",
    "status"
  ],
  "rls": {
    "create": {
      "created_by": "{{user.email}}"
    },
    "read": {
      "created_by": "{{user.email}}"
    },
    "update": {
      "created_by": "{{user.email}}"
    },
    "delete": {
      "created_by": "{{user.email}}"
    }
  }
}; 