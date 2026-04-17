export const SupplyDemandZoneSchema = {
  "name": "SupplyDemandZone",
  "type": "object",
  "properties": {
    "symbol": {
      "type": "string",
      "description": "Trading symbol, e.g. EURUSD"
    },
    "timeframe": {
      "type": "string",
      "enum": [
        "M1",
        "M5",
        "M15",
        "M30",
        "H1",
        "H4",
        "D1",
        "W1"
      ],
      "description": "Detection timeframe"
    },
    "zone_type": {
      "type": "string",
      "enum": [
        "supply",
        "demand"
      ],
      "description": "Supply or demand zone"
    },
    "origin_type": {
      "type": "string",
      "enum": [
        "RBR",
        "DBR",
        "RBD",
        "DBD"
      ],
      "description": "Rally-Base-Rally / Drop-Base-Rally / etc."
    },
    "proximal_price": {
      "type": "number",
      "description": "Price nearest to current market"
    },
    "distal_price": {
      "type": "number",
      "description": "Price furthest from current market"
    },
    "strength_score": {
      "type": "number",
      "description": "Zone quality score 0-10"
    },
    "touch_count": {
      "type": "number",
      "default": 0,
      "description": "Times price re-entered zone"
    },
    "status": {
      "type": "string",
      "enum": [
        "fresh",
        "tested",
        "valid",
        "broken",
        "expired"
      ],
      "default": "fresh"
    },
    "erc_detected": {
      "type": "boolean",
      "default": false,
      "description": "Explosive Range Candle at zone origin"
    },
    "profit_margin": {
      "type": "number",
      "description": "Estimated pips to next structure"
    },
    "curve_position": {
      "type": "string",
      "enum": [
        "top",
        "middle",
        "bottom",
        "unknown"
      ],
      "default": "unknown"
    },
    "context_timeframe": {
      "type": "string",
      "description": "Higher TF used for bias confirmation"
    },
    "is_published": {
      "type": "boolean",
      "default": false,
      "description": "Visible to regular users"
    },
    "notes": {
      "type": "string"
    },
    "run_id": {
      "type": "string",
      "description": "Bot run that detected this zone"
    }
  },
  "required": [
    "symbol",
    "zone_type",
    "proximal_price",
    "distal_price"
  ],
  "rls": {}
};