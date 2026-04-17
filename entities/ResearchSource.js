export const ResearchSourceSchema = {
  "name": "ResearchSource",
  "type": "object",
  "properties": {
    "title": {
      "type": "string",
      "description": "Title of the research source"
    },
    "url": {
      "type": "string",
      "description": "URL of the research source"
    },
    "type": {
      "type": "string",
      "enum": ["article", "video", "book", "report", "other"],
      "description": "Type of research source"
    },
    "author": {
      "type": "string",
      "description": "Author of the research source"
    },
    "published_date": {
      "type": "string",
      "format": "date",
      "description": "Publication date"
    },
    "tags": {
      "type": "array",
      "items": {
        "type": "string"
      },
      "description": "Tags for categorization"
    }
  },
  "required": [
    "title",
    "url",
    "type"
  ]
};