export const LikeSchema = {
  "name": "Like",
  "type": "object",
  "properties": {
    "user_email": {
      "type": "string",
      "description": "Email of user who liked"
    },
    "post_id": {
      "type": "string",
      "description": "ID of the liked post"
    }
  },
  "required": [
    "user_email",
    "post_id"
  ]
};