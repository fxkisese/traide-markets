export const SocialNotificationSchema = {
  "name": "SocialNotification",
  "type": "object",
  "properties": {
    "user_email": {
      "type": "string",
      "description": "Recipient email"
    },
    "type": {
      "type": "string",
      "enum": [
        "like",
        "comment",
        "repost",
        "mention",
        "follow",
        "ai_insight"
      ],
      "description": "Notification type"
    },
    "actor_email": {
      "type": "string",
      "description": "Who triggered the notification"
    },
    "post_id": {
      "type": "string",
      "description": "Related post ID"
    },
    "content": {
      "type": "string",
      "description": "Notification message"
    },
    "read": {
      "type": "boolean",
      "default": false
    }
  },
  "required": [
    "user_email",
    "type",
    "content"
  ]
};