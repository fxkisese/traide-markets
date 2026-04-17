export const AccountSchema = {
  "name": "Account",
  "type": "object",
  "properties": {
    "name": {
      "type": "string",
      "description": "Account name"
    },
    "type": {
      "type": "string",
      "enum": [
        "Demo",
        "Live",
        "Paper"
      ],
      "default": "Demo",
      "description": "Account type"
    },
    "size": {
      "type": "number",
      "description": "Initial account balance"
    },
    "demo_type": {
      "type": "string",
      "enum": [
        "standard",
        "prop",
        "2phase"
      ],
      "description": "Type of demo account"
    },
    "current_phase": {
      "type": "string",
      "enum": [
        "1",
        "2",
        "funded"
      ],
      "default": "1",
      "description": "Current phase for prop challenges"
    },
    "is_funded": {
      "type": "boolean",
      "default": false,
      "description": "Whether account is funded"
    },
    "profit_target_phase1": {
      "type": "number",
      "description": "Phase 1 profit target percentage"
    },
    "profit_target_phase2": {
      "type": "number",
      "description": "Phase 2 profit target percentage"
    },
    "max_drawdown_percent": {
      "type": "number",
      "description": "Maximum drawdown percentage"
    },
    "daily_drawdown_percent": {
      "type": "number",
      "description": "Daily drawdown percentage"
    },
    "trailing_drawdown": {
      "type": "boolean",
      "default": false,
      "description": "Whether drawdown is trailing"
    },
    "status": {
      "type": "string",
      "enum": [
        "Active",
        "Passed",
        "Failed",
        "Funded"
      ],
      "default": "Active",
      "description": "Account status"
    },
    "highest_balance": {
      "type": "number",
      "description": "Highest balance reached (for trailing DD)"
    },
    "manual_breach": {
      "type": "boolean",
      "default": false,
      "description": "Manually mark account as breached"
    },
    "breach_reason": {
      "type": "string",
      "description": "Reason for manual breach"
    }
  },
  "required": [
    "name",
    "type",
    "size"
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