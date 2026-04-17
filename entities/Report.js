export const ReportSchema = {
  "name": "Report",
  "type": "object",
  "properties": {
    "reporter_email": {
      "type": "string",
      "description": "Email of user who reported"
    },
    "post_id": {
      "type": "string",
      "description": "ID of reported post"
    },
    "reason": {
      "type": "string",
      "enum": [
        "spam",
        "harassment",
        "inappropriate",
        "misleading",
        "other"
      ],
      "description": "Reason for report"
    },
    "details": {
      "type": "string",
      "description": "Additional details about the report"
    },
    "status": {
      "type": "string",
      "enum": [
        "pending",
        "reviewed",
        "resolved"
      ],
      "default": "pending",
      "description": "Report status"
    }
  },
  "required": [
    "reporter_email",
    "post_id",
    "reason"
  ]
};