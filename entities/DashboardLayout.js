export const DashboardLayoutSchema = {
  "name": "DashboardLayout",
  "type": "object",
  "properties": {
    "user_email": {
      "type": "string",
      "description": "Owner email (scoping key)"
    },
    "name": {
      "type": "string",
      "description": "Layout name"
    },
    "is_default": {
      "type": "boolean",
      "default": false
    },
    "panels": {
      "type": "array",
      "description": "Array of panel instance configs",
      "items": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string"
          },
          "type": {
            "type": "string"
          },
          "col": {
            "type": "number"
          },
          "row": {
            "type": "number"
          },
          "w": {
            "type": "number"
          },
          "h": {
            "type": "number"
          },
          "is_locked": {
            "type": "boolean"
          },
          "settings": {
            "type": "object"
          }
        }
      }
    }
  },
  "required": [
    "user_email",
    "name"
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