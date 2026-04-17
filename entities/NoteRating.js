export const NoteRatingSchema = {
  "name": "NoteRating",
  "type": "object",
  "properties": {
    "note_id": {
      "type": "string",
      "description": "ID of the rated note"
    },
    "user_email": {
      "type": "string",
      "description": "User who rated"
    },
    "rating": {
      "type": "number",
      "minimum": 1,
      "maximum": 5,
      "description": "Rating value (1-5 stars)"
    }
  },
  "required": [
    "note_id",
    "user_email",
    "rating"
  ]
};