export const LearningProfileSchema = {
  "name": "LearningProfile",
  "type": "object",
  "properties": {
    "user_email": {
      "type": "string",
      "description": "User email (one profile per user)"
    },
    "experience_level": {
      "type": "string",
      "enum": [
        "beginner",
        "intermediate",
        "advanced",
        "expert"
      ],
      "default": "beginner",
      "description": "Self-assessed experience level"
    },
    "selected_markets": {
      "type": "array",
      "items": {
        "type": "string"
      },
      "description": "Markets user wants to learn (forex, stocks, options, crypto, etc.)"
    },
    "learning_goals": {
      "type": "array",
      "items": {
        "type": "string"
      },
      "description": "User learning objectives"
    },
    "current_track": {
      "type": "string",
      "description": "Active learning track ID"
    },
    "weak_areas": {
      "type": "array",
      "items": {
        "type": "string"
      },
      "description": "Identified weak areas from trading performance"
    },
    "recommended_next": {
      "type": "array",
      "items": {
        "type": "string"
      },
      "description": "AI-recommended next lessons"
    },
    "total_time_minutes": {
      "type": "number",
      "default": 0,
      "description": "Total learning time"
    },
    "lessons_completed": {
      "type": "number",
      "default": 0,
      "description": "Total lessons completed"
    },
    "avg_quiz_score": {
      "type": "number",
      "description": "Average quiz score"
    }
  },
  "required": [
    "user_email"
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