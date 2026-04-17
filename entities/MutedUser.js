export const MutedUserSchema = {
  "name": "MutedUser",
  "type": "object",
  "properties": {
    "user_email": {
      "type": "string",
      "description": "User who muted"
    },
    "muted_user_email": {
      "type": "string",
      "description": "User who is muted"
    }
  },
  "required": [
    "user_email",
    "muted_user_email"
  ],
  "rls": {
    "create": {
      "created_by": "{{user.email}}"
    }
  }
};