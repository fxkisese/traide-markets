export const ChecklistItemSchema = {
  "name": "ChecklistItem",
  "type": "object",
  "properties": {
    "label": {
      "type": "string",
      "description": "Checklist item label"
    },
    "category": {
      "type": "string",
      "enum": [
        "supply_demand",
        "risk_management",
        "psychology",
        "timing",
        "general"
      ],
      "default": "general",
      "description": "Category of checklist item"
    },
    "order": {
      "type": "number",
      "description": "Display order"
    },
    "is_active": {
      "type": "boolean",
      "default": true,
      "description": "Whether this item is active"
    }
  },
  "required": [
    "label"
  ],
  "rls": {
    "create": {
      "created_by": "{{user.email}}"
    }
  }
};