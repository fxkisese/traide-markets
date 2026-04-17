export const SignalRatingSchema = {
  "name": "SignalRating",
  "type": "object",
  "properties": {
    "post_id": {
      "type": "string",
      "description": "ID of the signal post being rated"
    },
    "user_email": {
      "type": "string",
      "description": "Email of user who rated"
    },
    "rating_type": {
      "type": "string",
      "enum": [
        "accurate",
        "helpful",
        "insightful"
      ],
      "description": "Type of rating given"
    }
  },
  "required": [
    "post_id",
    "user_email",
    "rating_type"
  ]
};