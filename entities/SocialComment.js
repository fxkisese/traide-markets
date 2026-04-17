export const SocialCommentSchema = {
  "name": "SocialComment",
  "type": "object",
  "properties": {
    "post_id": {
      "type": "string",
      "description": "Post being commented on"
    },
    "user_email": {
      "type": "string",
      "description": "Commenter email"
    },
    "content": {
      "type": "string",
      "description": "Comment text"
    },
    "parent_comment_id": {
      "type": "string",
      "description": "Parent comment for threading"
    },
    "likes_count": {
      "type": "number",
      "default": 0
    },
    "is_pinned": {
      "type": "boolean",
      "default": false
    }
  },
  "required": [
    "post_id",
    "user_email",
    "content"
  ]
};