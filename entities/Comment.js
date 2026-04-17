export const CommentSchema = {
  "name": "Comment",
  "type": "object",
  "properties": {
    "user_email": {
      "type": "string",
      "description": "Email of user who commented"
    },
    "post_id": {
      "type": "string",
      "description": "ID of the post being commented on"
    },
    "content": {
      "type": "string",
      "description": "Comment text"
    }
  },
  "required": [
    "user_email",
    "post_id",
    "content"
  ]
};