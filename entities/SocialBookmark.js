export const SocialBookmarkSchema = {
  "name": "SocialBookmark",
  "type": "object",
  "properties": {
    "user_email": {
      "type": "string",
      "description": "User who bookmarked"
    },
    "post_id": {
      "type": "string",
      "description": "Bookmarked post ID"
    }
  },
  "required": [
    "user_email",
    "post_id"
  ]
};