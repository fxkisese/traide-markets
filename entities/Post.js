export const PostSchema = {
  "name": "Post",
  "type": "object",
  "properties": {
    "user_email": {
      "type": "string",
      "description": "Email of the user who created the post"
    },
    "content": {
      "type": "string",
      "description": "Post text content"
    },
    "images": {
      "type": "array",
      "items": {
        "type": "string"
      },
      "description": "Array of image URLs"
    },
    "trade_id": {
      "type": "string",
      "description": "Associated trade ID if sharing a trade"
    },
    "likes_count": {
      "type": "number",
      "default": 0,
      "description": "Number of likes"
    },
    "comments_count": {
      "type": "number",
      "default": 0,
      "description": "Number of comments"
    },
    "reposts_count": {
      "type": "number",
      "default": 0,
      "description": "Number of reposts"
    },
    "views_count": {
      "type": "number",
      "default": 0,
      "description": "Number of views"
    },
    "repost_of": {
      "type": "string",
      "description": "Original post ID if this is a repost"
    },
    "is_reported": {
      "type": "boolean",
      "default": false,
      "description": "Whether post has been reported"
    },
    "is_hidden": {
      "type": "boolean",
      "default": false,
      "description": "Whether post is hidden by moderators"
    }
  },
  "required": [
    "user_email"
  ]
};