export const StrategyConfigSchema = {
  "name": "StrategyConfig",
  "type": "object",
  "properties": {
    "config_key": {
      "type": "string"
    },
    "config_value": {
      "type": "string"
    },
    "config_group": {
      "type": "string",
      "enum": [
        "general",
        "risk",
        "symbols",
        "zones",
        "execution",
        "mt5"
      ]
    },
    "display_label": {
      "type": "string"
    },
    "description": {
      "type": "string"
    },
    "value_type": {
      "type": "string",
      "enum": [
        "string",
        "number",
        "boolean",
        "json",
        "secret"
      ],
      "default": "string"
    },
    "is_secret": {
      "type": "boolean",
      "default": false
    },
    "requires_restart": {
      "type": "boolean",
      "default": false
    },
    "last_modified_by": {
      "type": "string"
    }
  },
  "required": [
    "config_key",
    "config_group"
  ]
};