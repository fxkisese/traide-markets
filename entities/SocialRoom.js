export const SocialRoomSchema = {
  "name": "SocialRoom",
  "type": "object",
  "properties": {
    "name": {
      "type": "string",
      "description": "Room name"
    },
    "description": {
      "type": "string",
      "description": "Room description"
    },
    "type": {
      "type": "string",
      "enum": [
        "strategy",
        "psychology",
        "review",
        "general"
      ],
      "default": "general"
    },
    "creator_email": {
      "type": "string",
      "description": "Room creator"
    },
    "members_count": {
      "type": "number",
      "default": 0
    }
  },
  "required": [
    "name",
    "creator_email"
  ]
};