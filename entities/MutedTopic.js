export const MutedTopicSchema = {
  "name": "MutedTopic",
  "type": "object",
  "properties": {
    "user_email": {
      "type": "string",
      "description": "User who muted the topic"
    },
    "topic": {
      "type": "string",
      "description": "Muted topic/keyword"
    }
  },
  "required": [
    "user_email",
    "topic"
  ],
  "rls": {
    "create": {
      "created_by": "{{user.email}}"
    }
  }
};