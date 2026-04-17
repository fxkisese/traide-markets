export const SocialLikeSchema = {
  "name": "SocialLike",
  "type": "object",
  "properties": {
    "user_email": {
      "type": "string",
      "description": "User who liked"
    },
    "post_id": {
      "type": "string",
      "description": "Post ID (if post like)"
    },
    "comment_id": {
      "type": "string",
      "description": "Comment ID (if comment like)"
    }
  },
  "required": [
    "user_email"
  ]
};