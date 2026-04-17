export const NoteSchema = {
  "name": "Note",
  "type": "object",
  "properties": {
    "title": {
      "type": "string",
      "description": "Title of the note"
    },
    "content": {
      "type": "string",
      "description": "Text content of the note"
    },
    "tags": {
      "type": "array",
      "items": {
        "type": "string"
      },
      "description": "Tags for categorizing the note"
    },
    "type": {
      "type": "string",
      "enum": [
        "text",
        "pdf",
        "image"
      ],
      "default": "text",
      "description": "Type of note"
    },
    "file_url": {
      "type": "string",
      "description": "URL of uploaded file (for PDF/image types)"
    },
    "rating": {
      "type": "number",
      "default": 0,
      "description": "Average user rating (0-5)"
    },
    "rating_count": {
      "type": "number",
      "default": 0,
      "description": "Number of ratings"
    },
    "reference_count": {
      "type": "number",
      "default": 0,
      "description": "How many times this note has been referenced"
    },
    "linked_trades": {
      "type": "array",
      "items": {
        "type": "string"
      },
      "description": "Trade IDs that reference this note"
    },
    "keywords": {
      "type": "array",
      "items": {
        "type": "string"
      },
      "description": "Extracted keywords for linking"
    }
  },
  "required": [
    "title",
    "type"
  ],
  "rls": {
    "create": {
      "created_by": "{{user.email}}"
    },
    "read": {
      "created_by": "{{user.email}}"
    },
    "update": {
      "created_by": "{{user.email}}"
    },
    "delete": {
      "created_by": "{{user.email}}"
    }
  }
};