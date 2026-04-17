export const SocialPostSchema = {
  "name": "SocialPost",
  "type": "object",
  "properties": {
    "user_email": {
      "type": "string",
      "description": "Author email"
    },
    "content": {
      "type": "string",
      "description": "Post text content (max 500 chars)"
    },
    "type": {
      "type": "string",
      "enum": [
        "normal",
        "trade_idea",
        "trade_execution",
        "trade_review"
      ],
      "default": "normal",
      "description": "Post type"
    },
    "trade_id": {
      "type": "string",
      "description": "Linked trade ID if applicable"
    },
    "images": {
      "type": "array",
      "items": {
        "type": "string"
      },
      "description": "Image URLs"
    },
    "trade_data": {
      "type": "object",
      "description": "Trade-specific data (pair, bias, entry, sl, tp, etc)"
    },
    "hashtags": {
      "type": "array",
      "items": {
        "type": "string"
      },
      "description": "Hashtags used"
    },
    "likes_count": {
      "type": "number",
      "default": 0
    },
    "reposts_count": {
      "type": "number",
      "default": 0
    },
    "comments_count": {
      "type": "number",
      "default": 0
    },
    "bookmarks_count": {
      "type": "number",
      "default": 0
    },
    "views_count": {
      "type": "number",
      "default": 0
    },
    "ai_labels": {
      "type": "array",
      "items": {
        "type": "string"
      },
      "description": "AI-generated labels (High Risk, Rule-Based, Emotional)"
    },
    "is_repost": {
      "type": "boolean",
      "default": false
    },
    "original_post_id": {
      "type": "string",
      "description": "Original post ID if repost"
    },
    "repost_comment": {
      "type": "string",
      "description": "Quote repost text"
    }
  },
  "required": [
    "user_email"
  ]
};