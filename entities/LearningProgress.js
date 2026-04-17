export const LearningProgressSchema = {
  "name": "LearningProgress",
  "type": "object",
  "properties": {
    "track_id": {
      "type": "string",
      "description": "Learning track identifier (e.g., forex_basics, supply_demand_advanced)"
    },
    "lesson_id": {
      "type": "string",
      "description": "Specific lesson identifier within track"
    },
    "status": {
      "type": "string",
      "enum": [
        "not_started",
        "in_progress",
        "completed"
      ],
      "default": "not_started",
      "description": "Lesson completion status"
    },
    "score": {
      "type": "number",
      "description": "Quiz/practice score (0-100)"
    },
    "time_spent_minutes": {
      "type": "number",
      "default": 0,
      "description": "Time spent on this lesson"
    },
    "completed_date": {
      "type": "string",
      "format": "date-time",
      "description": "When lesson was completed"
    },
    "notes": {
      "type": "string",
      "description": "User notes on this lesson"
    },
    "bookmarked": {
      "type": "boolean",
      "default": false,
      "description": "User bookmarked for review"
    }
  },
  "required": [
    "track_id",
    "lesson_id"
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